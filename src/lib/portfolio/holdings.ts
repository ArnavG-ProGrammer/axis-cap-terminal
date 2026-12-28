import type { SupabaseClient } from "@supabase/supabase-js";

export type Category = "Equities" | "Cryptocurrencies" | "Market Indices" | "Forex" | "Commodities";

/**
 * Category from Yahoo's own type, with the ticker's ending as a fallback.
 * Never look for words inside a ticker: OIL.NS is Oil India and SOLARINDS.NS is
 * Solar Industries, so both are shares.
 */
export function categoryOf(symbol: string, quoteType?: string): Category {
  switch ((quoteType || "").toUpperCase()) {
    case "CRYPTOCURRENCY": case "CRYPTO": return "Cryptocurrencies";
    case "CURRENCY": case "FOREX": return "Forex";
    case "ETF": case "MUTUALFUND": case "INDEX": return "Market Indices";
    case "COMMODITY": case "FUTURE": return "Commodities";
    case "EQUITY": return "Equities";
  }
  const s = symbol.toUpperCase();
  if (/=X$/.test(s)) return "Forex";
  if (/=F$/.test(s)) return "Commodities";
  if (/^\^/.test(s) || ["SPY", "QQQ", "DIA", "VTI", "VOO", "IVV", "IWM"].includes(s)) return "Market Indices";
  if (/^[A-Z0-9]+-USD$/.test(s)) return "Cryptocurrencies";
  return "Equities";
}

export interface NewHolding { symbol: string; name: string; qty: number; price: number; quoteType?: string }

const SYMBOL = /^[A-Za-z0-9^=.\-&]{1,20}$/;

/** Reads Symbol,Name,Qty,Price rows. Names may contain commas when they are in quotes. */
export function parseHoldingsCsv(text: string): { rows: NewHolding[]; skipped: number } {
  const rows = new Map<string, NewHolding>();
  let skipped = 0;
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).slice(1).filter((l) => l.trim());
  for (const line of lines) {
    const cols = [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1]?.replace(/""/g, '"') ?? m[2] ?? "").trim());
    const symbol = (cols[0] ?? "").toUpperCase();
    const [qty, price] = [Number(cols[2]), Number(cols[3])];
    if (!SYMBOL.test(symbol) || !cols[2] || !cols[3] || !(qty > 0) || !(price > 0)) { skipped++; continue; }
    const same = rows.get(symbol);
    if (same) {
      same.price = (same.qty * same.price + qty * price) / (same.qty + qty);
      same.qty += qty;
    } else rows.set(symbol, { symbol, name: cols[1] || symbol, qty, price });
  }
  return { rows: [...rows.values()], skipped };
}

/**
 * Adds to a holding, or creates it, and writes the matching line in the transaction list.
 * Supabase reports problems in `error` instead of throwing, so every call is checked.
 */
export async function saveHolding(db: SupabaseClient, userId: string, h: NewHolding, transaction: { type: string; status: string }) {
  if (!(h.qty > 0) || !Number.isFinite(h.qty)) throw new Error("Enter a quantity above zero.");
  if (!(h.price > 0)) throw new Error(`No price is available for ${h.symbol} right now. Please try again in a minute.`);

  const table = db.from("user_portfolios");
  const { data: existing, error: readError } = await table.select("*").eq("user_id", userId).eq("symbol", h.symbol).limit(1).maybeSingle();
  if (readError) throw new Error("Your portfolio could not be read, so nothing was saved.");

  if (existing) {
    const qty = Number(existing.qty) + h.qty;
    const price = (Number(existing.qty) * Number(existing.price) + h.qty * h.price) / qty;
    const { error } = await db.from("user_portfolios").update({ qty, price }).eq("id", existing.id);
    if (error) throw new Error("The holding could not be saved. Please try again.");
  } else {
    const { error } = await db.from("user_portfolios").insert([{ user_id: userId, symbol: h.symbol, name: h.name, type: categoryOf(h.symbol, h.quoteType), qty: h.qty, price: h.price }]);
    if (error) throw new Error("The holding could not be saved. Please try again.");
  }

  const { error: logError } = await db.from("user_transactions").insert([{
    user_id: userId, symbol: h.symbol, asset_name: h.name, qty: h.qty, execution_price: h.price, total_value: h.qty * h.price, ...transaction,
  }]);
  if (logError) throw new Error("The holding was saved, but it is missing from your transaction list.");
}

/** Sells part or all of a holding. Selling does not change what the remaining shares cost. */
export async function sellHolding(db: SupabaseClient, userId: string, h: NewHolding) {
  if (!(h.qty > 0) || !(h.price > 0)) throw new Error("Enter a quantity above zero, and try again when a price is showing.");
  const { data: existing, error: readError } = await db.from("user_portfolios").select("*").eq("user_id", userId).eq("symbol", h.symbol).limit(1).maybeSingle();
  if (readError) throw new Error("Your portfolio could not be read, so nothing was saved.");
  if (!existing) throw new Error(`You do not hold ${h.symbol}.`);
  const left = Number(existing.qty) - h.qty;
  if (left < -1e-9) throw new Error(`You only hold ${existing.qty}.`);

  const { error } = left <= 1e-9
    ? await db.from("user_portfolios").delete().eq("id", existing.id)
    : await db.from("user_portfolios").update({ qty: left }).eq("id", existing.id);
  if (error) throw new Error("The sale could not be saved. Please try again.");

  const { error: logError } = await db.from("user_transactions").insert([{
    user_id: userId, symbol: h.symbol, asset_name: h.name, qty: h.qty, execution_price: h.price, total_value: h.qty * h.price, type: "SELL", status: "LIVE",
  }]);
  if (logError) throw new Error("The holding was updated, but the sale is missing from your transaction list.");
}
