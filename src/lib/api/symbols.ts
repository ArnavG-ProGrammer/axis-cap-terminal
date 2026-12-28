/** Letters, digits and the marks Yahoo uses: ^NSEI, EURUSD=X, BRK-B, M&M.NS. */
const SYMBOL = /^[A-Za-z0-9^=.\-&]{1,20}$/;

/** The symbol if it is well formed, otherwise null. Checked before it reaches Yahoo or a cache key. */
export function cleanSymbol(value: unknown): string | null {
  const s = typeof value === "string" ? value.trim().toUpperCase() : "";
  return SYMBOL.test(s) ? s : null;
}

export const MAX_SYMBOLS = 200;

/** Reads "AAPL,TCS.NS". Drops malformed entries and repeats, and stops at the limit. */
export function cleanSymbolList(value: string | null): string[] {
  const list = (value ?? "").split(",").map(cleanSymbol).filter((s): s is string => s !== null);
  return [...new Set(list)].slice(0, MAX_SYMBOLS);
}
