import { ema, rsi } from "@/lib/backtest/strategies/indicators";

export interface PriceRow { date: string; open?: number; high?: number; low?: number; price: number; volume?: number }
export interface PriceFeeds { data?: PriceRow[]; intraday?: PriceRow[]; mediumTerm?: PriceRow[] }
export type TimeRange = "1H" | "6H" | "1D" | "5D" | "1M" | "6M" | "1Y" | "5Y";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const time = (r: PriceRow) => new Date(r.date).getTime();

/** Five-minute prices for short ranges, hourly for months, daily for the rest. */
function feedFor(range: TimeRange, f: PriceFeeds): PriceRow[] {
  if (["1H", "6H", "1D", "5D"].includes(range) && f.intraday?.length) return f.intraday;
  if (["1M", "6M"].includes(range) && f.mediumTerm?.length) return f.mediumTerm;
  return f.data ?? [];
}

/**
 * Index of the first bar in the range. A trading day is found by looking for the
 * overnight gap, not by calendar date: seen from India, one New York session runs past midnight.
 */
function startIndex(range: TimeRange, rows: PriceRow[]): number {
  const last = rows.length - 1;
  if (last < 0) return 0;
  const end = time(rows[last]);
  const since = (from: number) => Math.max(0, rows.findIndex((r) => time(r) >= from));
  switch (range) {
    case "1H": return since(end - HOUR);
    case "6H": return since(end - 6 * HOUR);
    case "1D": {
      let i = last;
      while (i > 0 && time(rows[i]) - time(rows[i - 1]) < 3 * HOUR && end - time(rows[i - 1]) <= DAY) i--;
      return i;
    }
    case "1M": return since(end - 31 * DAY);
    case "6M": return since(end - 183 * DAY);
    case "1Y": return since(end - 365 * DAY);
    default: return 0;
  }
}

export interface ChartPoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** Null until enough earlier bars exist to work the indicator out. */
  ema50: number | null;
  vwap: number;
  rsi: number | null;
  macd: number | null;
  signal: number | null;
  hist: number | null;
}

const orNull = (x: number | undefined) => (x === undefined || Number.isNaN(x) ? null : x);

/**
 * Prices and indicators for one range. Indicators are worked out over the whole feed
 * and then cut to the range, so each value belongs to the bar it is drawn on.
 */
export function buildChart(range: TimeRange, feeds: PriceFeeds): ChartPoint[] {
  const rows = feedFor(range, feeds).filter((r) => r.price > 0);
  const start = startIndex(range, rows);
  const close = rows.map((r) => r.price);

  const ema50 = ema(close, 50);
  const rsi14 = rsi(close, 14);
  const fast = ema(close, 12);
  const slow = ema(close, 26);
  const macd = close.map((_, i) => fast[i] - slow[i]);
  const signal = new Array<number>(close.length).fill(NaN);
  if (close.length > 25) ema(macd.slice(25), 9).forEach((v, i) => { signal[i + 25] = v; });

  let value = 0;
  let volume = 0;
  return rows.slice(start).map((r, k) => {
    const i = start + k;
    const [open, high, low] = [r.open || r.price, r.high || r.price, r.low || r.price];
    // Volume-weighted average price since the start of the range.
    const v = r.volume || 0;
    value += ((high + low + r.price) / 3) * v;
    volume += v;
    return {
      time: time(r), open, high, low, close: r.price, volume: v,
      ema50: orNull(ema50[i]), vwap: volume > 0 ? value / volume : r.price, rsi: orNull(rsi14[i]),
      macd: orNull(macd[i]), signal: orNull(signal[i]), hist: orNull(macd[i] - signal[i]),
    };
  });
}

/** Percent change of another share since the range began, at each of `times`. */
export function compareSeries(range: TimeRange, feeds: PriceFeeds, times: number[]): (number | null)[] {
  const points = buildChart(range, feeds);
  if (!points.length || !times.length) return times.map(() => null);
  let j = -1;
  let base: number | null = null;
  return times.map((t) => {
    while (j + 1 < points.length && points[j + 1].time <= t) j++;
    if (j < 0) return null; // this share had not traded yet
    base ??= points[j].close;
    return (points[j].close / base - 1) * 100;
  });
}
