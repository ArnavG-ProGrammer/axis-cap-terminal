export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", INR: "₹", EUR: "€", GBP: "£", JPY: "¥", CAD: "C$", AUD: "A$", CHF: "CHF ", CNY: "CN¥", SGD: "S$", HKD: "HK$",
};

const SUFFIX_CURRENCY: Record<string, string> = {
  NS: "INR", BO: "INR", L: "GBP", T: "JPY", TO: "CAD", V: "CAD", AX: "AUD", SW: "CHF", SI: "SGD", HK: "HKD", SS: "CNY", SZ: "CNY",
  DE: "EUR", F: "EUR", PA: "EUR", AS: "EUR", MI: "EUR", MC: "EUR", BR: "EUR", VI: "EUR", HE: "EUR", IR: "EUR", LS: "EUR",
};

/** Currency a Yahoo symbol is priced in, worked out from its ending. */
export function nativeCurrency(symbol: string): string {
  const s = symbol.toUpperCase();
  const pair = s.match(/^(?:[A-Z]{3})?([A-Z]{3})=X$/); // EURUSD=X and INR=X are priced in the last currency
  if (pair) return CURRENCY_SYMBOLS[pair[1]] ? pair[1] : "USD";
  return SUFFIX_CURRENCY[s.match(/\.([A-Z]+)$/)?.[1] ?? ""] ?? "USD";
}

/**
 * Yahoo quotes London shares in pence and grain, cattle and cotton futures in US cents.
 * Returns the main currency and what to multiply a price by to reach it.
 */
export function mainUnit(currency: string | undefined | null): { currency: string; factor: number } {
  switch (currency) {
    case "GBp": case "GBX": return { currency: "GBP", factor: 0.01 };
    case "USX": return { currency: "USD", factor: 0.01 };
    case "ZAc": return { currency: "ZAR", factor: 0.01 };
    case "ILA": return { currency: "ILS", factor: 0.01 };
    default: return { currency: currency || "USD", factor: 1 };
  }
}
