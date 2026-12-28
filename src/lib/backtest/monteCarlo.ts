// Resamples the strategy's own trades to show how much of the result was luck.

import { Trade } from "./types";

export function runMonteCarlo(trades: Trade[], initialCapital: number, numPaths = 1000) {
  if (trades.length < 5) {
    return {
      cagrP5: 0,
      cagrP50: 0,
      cagrP95: 0,
      maxDdP95: 0
    };
  }

  const returns = trades.map(t => t.returnPct);
  const pathCagrs: number[] = [];
  const pathMaxDds: number[] = [];

  const daysInMarket = trades.reduce((sum, t) => sum + t.holdingDays, 0) || 252;
  const years = daysInMarket / 252;

  for (let i = 0; i < numPaths; i++) {
    let equity = initialCapital;
    let peak = initialCapital;
    let maxDd = 0;

    for (let j = 0; j < returns.length; j++) {
      // Sample with replacement
      const randomIdx = Math.floor(Math.random() * returns.length);
      const ret = returns[randomIdx];
      
      equity *= (1 + ret);
      
      if (equity > peak) {
        peak = equity;
      }
      const dd = (equity - peak) / peak;
      if (dd < maxDd) {
        maxDd = dd;
      }
    }

    const cagr = Math.pow(equity / initialCapital, 1 / (years || 1)) - 1;
    pathCagrs.push(cagr);
    pathMaxDds.push(maxDd);
  }

  pathCagrs.sort((a, b) => a - b);
  pathMaxDds.sort((a, b) => a - b); // these are negative, so smallest (most negative) is first

  return {
    cagrP5: pathCagrs[Math.floor(numPaths * 0.05)],
    cagrP50: pathCagrs[Math.floor(numPaths * 0.50)],
    cagrP95: pathCagrs[Math.floor(numPaths * 0.95)],
    maxDdP95: pathMaxDds[Math.floor(numPaths * 0.05)] // 5th percentile of negative numbers is the 95th percentile worst drawdown
  };
}
