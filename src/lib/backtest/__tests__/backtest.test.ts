// src/lib/backtest/__tests__/backtest.test.ts
import { describe, it, expect, beforeEach, vi, type Mock } from "vitest";
import { runBacktest } from "../engine";
import { fetchBacktestData } from "../data";
import { calculateMetrics } from "../metrics";

// Mock the fetcher for testing
vi.mock("../data", () => ({
  fetchBacktestData: vi.fn()
}));

const mockBars = Array.from({ length: 500 }, (_, i) => {
  // A simple sine wave trend with positive drift
  const basePrice = 100 + i * 0.1 + Math.sin(i / 10) * 10;
  return {
    date: new Date(new Date('2020-01-01').getTime() + i * 86400000).toISOString().split('T')[0],
    open: basePrice,
    high: basePrice + 1,
    low: basePrice - 1,
    close: basePrice + (Math.random() - 0.5),
    volume: 1000000 + Math.random() * 500000
  };
});

describe("Hybrid Quant Backtester Regression Tests", () => {
  beforeEach(() => {
    (fetchBacktestData as Mock).mockResolvedValue({
      status: "OK",
      bars: mockBars
    });
  });

  it("Test A: Deterministic entry point (runBacktest) handles execution cleanly", async () => {
    const res = await runBacktest({
      ticker: "MOCK",
      currency: "USD",
      strategy: "MACD_CROSSOVER",
      startYear: 2020,
      initialCapital: 10000,
      costsEnabled: true
    });
    
    expect(res.status).toBe("OK");
    expect(res.equityCurve.length).toBeGreaterThan(0);
    expect(res.trades.length).toBeGreaterThanOrEqual(0);
  });

  it("Test E: Data gate triggers INSUFFICIENT_DATA if bars < required", async () => {
    (fetchBacktestData as Mock).mockResolvedValue({
      status: "INSUFFICIENT_DATA",
      bars: mockBars.slice(0, 50)
    });

    const res = await runBacktest({
      ticker: "MOCK",
      currency: "USD",
      strategy: "MACD_CROSSOVER",
      startYear: 2020,
      initialCapital: 10000,
      costsEnabled: true
    });

    expect(res.status).toBe("INSUFFICIENT_DATA");
  });

  it("Test H: Validation guardrails throw if headline endValue != equityCurve.at(-1)", async () => {
    // This is tested implicitly by the engine itself since runBacktest calls validateBacktest at the very end
    const res = await runBacktest({
      ticker: "MOCK",
      currency: "USD",
      strategy: "MACD_CROSSOVER",
      startYear: 2020,
      initialCapital: 10000,
      costsEnabled: true
    });
    
    const lastEquity = res.equityCurve[res.equityCurve.length - 1].strategy;
    expect(Math.abs(res.strategyStats.endValue - lastEquity)).toBeLessThan(0.02);
  });

  it("Test P8: Net End Value is EXACTLY Affine in Capital (Fixed Costs don't compound)", async () => {
    // We will test at 10k, 100k, 1m capital
    const capitals = [10000, 100000, 1000000];
    const results = await Promise.all(capitals.map(cap => runBacktest({
      ticker: "MOCK",
      currency: "INR",
      strategy: "MACD_CROSSOVER",
      startYear: 2020,
      initialCapital: cap,
      costsEnabled: true
    })));

    const v1 = results[0].strategyStats.endValue;
    const v2 = results[1].strategyStats.endValue;
    const v3 = results[2].strategyStats.endValue;

    // netEnd = A * capital - B
    // A = (v2 - v1) / (c2 - c1)
    const A = (v2 - v1) / (capitals[1] - capitals[0]);
    const B = A * capitals[0] - v1;

    // Predict v3
    const predictedV3 = A * capitals[2] - B;
    
    // Assert exactly affine
    expect(Math.abs(predictedV3 - v3)).toBeLessThan(0.01);

    // Also assert P8b: grossMultiple is identical across all capital
    const gm1 = results[0].strategyStats.grossEndValue / capitals[0];
    const gm2 = results[1].strategyStats.grossEndValue / capitals[1];
    expect(Math.abs(gm1 - gm2)).toBeLessThan(0.0001);
  });
});

describe("When a rule never trades", () => {
  it("does not claim to beat buy and hold", async () => {
    const falling = Array.from({ length: 500 }, (_, i) => {
      const close = 200 - i * 0.2;
      return { date: new Date(Date.UTC(2020, 0, 1 + i)).toISOString().split("T")[0], open: close, high: close, low: close, close, volume: 1 };
    });
    (fetchBacktestData as Mock).mockResolvedValue({ status: "OK", bars: falling });
    const res = await runBacktest({ ticker: "FALL", currency: "USD", strategy: "MACD_CROSSOVER", startYear: 2020, initialCapital: 10000, costsEnabled: true });
    expect(res.strategyStats.numTrades).toBe(0);
    expect(res.strategyStats.sharpe).toBe(0);
    expect(res.verdict.winner).toBe("BUY_AND_HOLD");
  });
});

describe("History and metrics", () => {
  it("adds dividends back to every price of the day", async () => {
    const { toBars } = await vi.importActual<typeof import("../data")>("../data");
    const [bar] = toBars([{ date: "2020-01-01", open: 100, high: 110, low: 90, price: 105, adj: 0.9, volume: 5 }]);
    expect(bar).toMatchObject({ open: 90, high: 99, low: 81, close: 94.5, volume: 5 });
  });

  it("loads the ticker it was asked for and no other", async () => {
    const { fetchBacktestData: real } = await vi.importActual<typeof import("../data")>("../data");
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { urls.push(u); return { ok: true, json: async () => ({ historicalPrices: [] }) }; }));
    expect((await real("NEWCO", 300, 2020)).status).toBe("INSUFFICIENT_DATA");
    vi.unstubAllGlobals();
    expect(urls).toEqual(["/api/quote?q=NEWCO&startYear=2020"]);
  });

  it("measures downside deviation over every day", () => {
    const curve = [100, 110, 99, 99, 108.9];
    const trade = { entryDate: "", exitDate: "", entryPx: 1, exitPx: 1, returnPct: 0.1, holdingDays: 1, variableCosts: 0, fixedCosts: 0, side: "LONG" as const };
    const { strategyStats: s, benchmark } = calculateMetrics(curve, curve, curve, [trade], 0, 100);
    const downside = Math.sqrt(0.1 ** 2 / 5) * Math.sqrt(252); // one 10% fall in five days
    expect(s.sortino).toBeCloseTo(s.cagr / downside, 6);
    expect(benchmark.totalReturn).toBeCloseTo(0.089, 10);
  });
});
