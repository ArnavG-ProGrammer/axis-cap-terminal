import { Bar } from "./types";

const cache = new Map<string, Bar[]>();

type HistoryRow = { date: string; open: number; high: number; low: number; price: number; adj?: number; volume: number };

/** Scales every price by the same factor, so dividends count as reinvested. */
export function toBars(rows: HistoryRow[]): Bar[] {
  return rows
    .map((h) => {
      const k = h.adj && h.adj > 0 ? h.adj : 1;
      return { date: h.date, open: h.open * k, high: h.high * k, low: h.low * k, close: h.price * k, volume: h.volume };
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/**
 * Loads history for exactly this ticker. It never tries a similar name on another
 * exchange: a short US history must not turn into a test of a different Indian company.
 */
export async function fetchBacktestData(ticker: string, requiredBars: number, startYear: number): Promise<{ status: "OK" | "INSUFFICIENT_DATA"; bars: Bar[] }> {
  const key = `${ticker}-${startYear}`;
  let bars = cache.get(key) ?? [];
  if (bars.length === 0) {
    try {
      const res = await fetch(`/api/quote?q=${encodeURIComponent(ticker)}&startYear=${startYear}`);
      if (res.ok) bars = toBars((await res.json()).historicalPrices ?? []);
    } catch (e) {
      console.warn(`Failed to fetch ${ticker} for the backtest:`, e);
    }
    // A failed request is not remembered, so the next attempt can succeed.
    if (bars.length > 0) cache.set(key, bars);
  }
  return { status: bars.length >= requiredBars ? "OK" : "INSUFFICIENT_DATA", bars };
}
