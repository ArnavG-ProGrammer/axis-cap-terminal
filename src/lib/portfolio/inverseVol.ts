export interface PriceSeries {
  symbol: string;
  /** Daily closes, oldest first, keyed by yyyy-mm-dd. */
  closes: Record<string, number>;
}

const TRADING_DAYS = 252;
export const MIN_DAYS = 60;

/** Daily returns on the dates every series has in common, so markets line up. */
export function alignedReturns(series: PriceSeries[]): number[][] {
  const dates = Object.keys(series[0]?.closes ?? {})
    .filter((d) => series.every((s) => s.closes[d] > 0))
    .sort();
  return series.map((s) => dates.slice(1).map((d, i) => s.closes[d] / s.closes[dates[i]] - 1));
}

export function covariance(returns: number[][]): number[][] {
  const n = returns[0].length;
  const means = returns.map((r) => r.reduce((a, b) => a + b, 0) / n);
  return returns.map((a, i) =>
    returns.map((b, j) => (a.reduce((sum, x, t) => sum + (x - means[i]) * (b[t] - means[j]), 0) / (n - 1)) * TRADING_DAYS)
  );
}

/** Yearly volatility of a portfolio, including how its holdings move together. */
export function portfolioVolatility(weights: number[], cov: number[][]): number {
  let variance = 0;
  for (let i = 0; i < weights.length; i++) for (let j = 0; j < weights.length; j++) variance += weights[i] * weights[j] * cov[i][j];
  return Math.sqrt(Math.max(0, variance));
}

/** Weights each holding by 1 / volatility, so steadier holdings get more. */
export function inverseVolatilityWeights(cov: number[][]): number[] {
  const inverse = cov.map((row, i) => 1 / Math.sqrt(row[i]));
  const total = inverse.reduce((a, b) => a + b, 0);
  return inverse.map((x) => x / total);
}
