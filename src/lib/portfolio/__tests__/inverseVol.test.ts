import { describe, it, expect } from "vitest";
import { alignedReturns, covariance, inverseVolatilityWeights, portfolioVolatility } from "../inverseVol";

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const series = (symbol: string, swing: number, skip = -1) => {
  const closes: Record<string, number> = {};
  let p = 100;
  for (let i = 0; i < 100; i++) {
    p *= 1 + (i % 2 ? swing : -swing / 2);
    if (i !== skip) closes[day(i)] = p;
  }
  return { symbol, closes };
};

describe("inverse-volatility weights", () => {
  it("gives a holding that swings twice as much half the weight", () => {
    const w = inverseVolatilityWeights(covariance(alignedReturns([series("A", 0.01), series("B", 0.02)])));
    expect(w[0]).toBeCloseTo(2 / 3, 6);
    expect(w[0] + w[1]).toBeCloseTo(1, 12);
  });

  it("only uses days that every holding traded", () => {
    const r = alignedReturns([series("A", 0.01), series("B", 0.02, 50)]);
    expect(r[0]).toHaveLength(98);
    expect(r[1]).toHaveLength(98);
  });

  it("matches the single-asset volatility when one holding has all the weight", () => {
    const cov = covariance(alignedReturns([series("A", 0.01), series("B", 0.02)]));
    expect(portfolioVolatility([1, 0], cov)).toBeCloseTo(Math.sqrt(cov[0][0]), 12);
  });
});
