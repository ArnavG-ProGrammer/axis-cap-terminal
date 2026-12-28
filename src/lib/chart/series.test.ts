import { describe, expect, it } from "vitest";
import { ema, rsi } from "@/lib/backtest/strategies/indicators";
import { buildChart, compareSeries, type PriceRow } from "./series";

const daily = (n: number, f: (i: number) => number, from = Date.UTC(2024, 0, 1)): PriceRow[] =>
  Array.from({ length: n }, (_, i) => ({ date: new Date(from + i * 86_400_000).toISOString(), price: f(i), high: f(i) + 1, low: f(i) - 1, volume: 100 }));

/** Two New York sessions of five-minute bars, 14:30 to 21:00 UTC. */
const sessions = [Date.UTC(2026, 11, 24, 14, 30), Date.UTC(2026, 11, 28, 14, 30)].flatMap((open, s) =>
  Array.from({ length: 78 }, (_, i) => ({ date: new Date(open + i * 300_000).toISOString(), price: 100 + s * 10 + i * 0.1, volume: 10 })));

describe("Chart data", () => {
  it("draws every indicator on the bar it belongs to", () => {
    const rows = daily(900, (i) => 100 + i * 0.3 + Math.sin(i / 9) * 8);
    const close = rows.map((r) => r.price);
    const year = buildChart("1Y", { data: rows });
    expect(year.length).toBeLessThan(400);
    const last = year[year.length - 1];
    expect(last.ema50).toBeCloseTo(ema(close, 50)[899], 10);
    expect(last.rsi).toBeCloseTo(rsi(close, 14)[899], 10);
    expect(last.macd).toBeCloseTo(ema(close, 12)[899] - ema(close, 26)[899], 10);
    expect(Math.abs(last.ema50! - last.close)).toBeLessThan(30); // near today's price, not the price of two years ago
  });

  it("shows one full trading day even when it crosses midnight in India", () => {
    const day = buildChart("1D", { intraday: sessions });
    expect(day).toHaveLength(78);
    expect(day[0].close).toBe(110);
  });

  it("starts the volume-weighted price afresh with the range", () => {
    const day = buildChart("1D", { intraday: sessions });
    expect(day[0].vwap).toBeCloseTo(110, 10);
    expect(day[77].vwap).toBeGreaterThan(110);
  });

  it("leaves indicators empty until there is enough history", () => {
    const short = buildChart("5Y", { data: daily(20, (i) => 100 + i) });
    expect(short[19].ema50).toBeNull();
    expect(short[13].rsi).toBeNull();
    expect(short[19].rsi).toBe(100); // rose every day
  });

  it("compares two shares by date", () => {
    const a = daily(800, (i) => 100 + i);
    const b = daily(800, (i) => 50 + i * 0.5);
    const points = buildChart("1Y", { data: a });
    const line = compareSeries("1Y", { data: b }, points.map((p) => p.time));
    expect(line[0]).toBe(0);
    expect(line[line.length - 1]!).toBeCloseTo((points[points.length - 1].close / points[0].close - 1) * 100, 8);
  });
});
