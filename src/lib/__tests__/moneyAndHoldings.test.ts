import { describe, expect, it } from "vitest";
import { mainUnit, nativeCurrency } from "../money";
import { categoryOf, parseHoldingsCsv, saveHolding, sellHolding } from "../portfolio/holdings";
import { INDIAN_STOCKS, sectorOf } from "../heatmap/indianStocks";

describe("Currencies", () => {
  it("reads the currency from the ticker", () => {
    const cases = { "TCS.NS": "INR", "VOD.L": "GBP", "SAP.DE": "EUR", "0700.HK": "HKD", "EURUSD=X": "USD", "USDINR=X": "INR", "INR=X": "INR", AAPL: "USD", "BTC-USD": "USD", "BRK-B": "USD" };
    for (const [symbol, currency] of Object.entries(cases)) expect(nativeCurrency(symbol), symbol).toBe(currency);
  });

  it("turns pence and cents into pounds and dollars", () => {
    expect(mainUnit("GBp")).toEqual({ currency: "GBP", factor: 0.01 });
    expect(mainUnit("USX")).toEqual({ currency: "USD", factor: 0.01 });
    expect(mainUnit("INR")).toEqual({ currency: "INR", factor: 1 });
  });
});

describe("Holdings", () => {
  it("does not mistake Indian shares for crypto or commodities", () => {
    for (const s of ["OIL.NS", "SOLARINDS.NS", "ETHOSLTD.NS", "GLD.NS"]) expect(categoryOf(s, "EQUITY"), s).toBe("Equities");
    for (const s of ["OIL.NS", "SOLARINDS.NS"]) expect(categoryOf(s), s).toBe("Equities");
    expect(categoryOf("ETH-USD")).toBe("Cryptocurrencies");
    expect(categoryOf("GC=F")).toBe("Commodities");
  });

  it("reads quoted names, merges repeats and counts bad rows", () => {
    const { rows, skipped } = parseHoldingsCsv('Symbol,Name,Qty,Price\r\nAAPL,"Apple, Inc.",10,100\nAAPL,"Apple, Inc.",30,200\nTCS.NS,TCS,-5,10\nM&M.NS,Mahindra,1,3000\n,,1,1\n');
    expect(rows).toEqual([{ symbol: "AAPL", name: "Apple, Inc.", qty: 40, price: 175 }, { symbol: "M&M.NS", name: "Mahindra", qty: 1, price: 3000 }]);
    expect(skipped).toBe(2);
  });

  it("refuses to save a holding without a price", async () => {
    await expect(saveHolding({} as never, "u", { symbol: "AAPL", name: "Apple", qty: 1, price: 0 }, { type: "BUY", status: "LIVE" })).rejects.toThrow(/No price/);
  });
});

/** A tiny stand-in for the two Supabase tables. */
function fakeDb(rows: Record<string, unknown>[], fail?: string) {
  const log: [string, string, unknown][] = [];
  const from = (table: string) => {
    const done = (op: string, value?: unknown) => { log.push([table, op, value]); return { error: fail === `${table}.${op}` ? { message: "no" } : null }; };
    const read = { eq: () => read, limit: () => read, maybeSingle: async () => ({ data: rows[0] ?? null, error: null }) };
    return { select: () => read, insert: async (v: unknown[]) => done("insert", v[0]), update: (v: unknown) => ({ eq: async () => done("update", v) }), delete: () => ({ eq: async () => done("delete") }) };
  };
  return { db: { from } as never, log };
}

describe("Saving and selling", () => {
  const buy = { symbol: "TCS.NS", name: "TCS", qty: 10, price: 200 };

  it("averages the cost when more is bought", async () => {
    const { db, log } = fakeDb([{ id: 1, qty: 30, price: 100 }]);
    await saveHolding(db, "u", buy, { type: "BUY", status: "LIVE" });
    expect(log[0]).toEqual(["user_portfolios", "update", { qty: 40, price: 125 }]);
    expect(log[1][2]).toMatchObject({ type: "BUY", qty: 10, total_value: 2000 });
  });

  it("says so when the database refuses, and records no transaction", async () => {
    const { db, log } = fakeDb([], "user_portfolios.insert");
    await expect(saveHolding(db, "u", buy, { type: "BUY", status: "LIVE" })).rejects.toThrow(/could not be saved/);
    expect(log).toHaveLength(1);
  });

  it("keeps the cost of what is left, and removes a holding sold in full", async () => {
    const part = fakeDb([{ id: 1, qty: 30, price: 100 }]);
    await sellHolding(part.db, "u", buy);
    expect(part.log[0]).toEqual(["user_portfolios", "update", { qty: 20 }]);
    const all = fakeDb([{ id: 1, qty: 10, price: 100 }]);
    await sellHolding(all.db, "u", buy);
    expect(all.log[0][1]).toBe("delete");
    await expect(sellHolding(fakeDb([{ id: 1, qty: 5, price: 1 }]).db, "u", buy)).rejects.toThrow(/only hold 5/);
  });
});

describe("Heatmap list", () => {
  it("has a sector for every company and no repeats", () => {
    expect(new Set(INDIAN_STOCKS).size).toBe(INDIAN_STOCKS.length);
    expect(sectorOf("RELIANCE.NS")).toBe("Oil, Gas & Power");
    expect(sectorOf("M&M.NS")).toBe("Other");
  });
});
