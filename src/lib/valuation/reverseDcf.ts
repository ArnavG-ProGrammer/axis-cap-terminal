import type { ValuationInputs, ValuationResult } from "./types";

const LO = -0.3;
const HI = 0.6;
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

/**
 * Runs the model backwards: which growth rate (or, for lenders, which return on equity)
 * makes the estimate equal today's price? It describes the price and does not judge it.
 */
export function runReverseDcf(
  compute: (inputs: ValuationInputs) => ValuationResult,
  inputs: ValuationInputs,
  base: ValuationResult
): ValuationResult["reverseDCF"] {
  const isRim = base.method === "RIM";
  const metric = isRim ? "roe" : "growth";
  const name = isRim ? "return on equity" : base.method === "DDM_SUSTAINABLE" ? "dividend growth" : "yearly growth for five years";
  const reported = isRim ? inputs.returnOnEquity || null : inputs.revenueGrowth || null;

  const priceAt = (x: number) =>
    compute({
      ...inputs,
      userWacc: (isRim || base.method === "DDM_SUSTAINABLE" ? base.inputs.ke : base.inputs.wacc) * 100,
      ...(isRim ? { userRoe: x * 100, userGrowthRate: base.inputs.g1 * 100 } : { userGrowthRate: x * 100, userTgr: base.inputs.gTerm * 100 }),
    }).perShare;

  let lo = LO;
  let hi = HI;
  if (priceAt(lo) > inputs.price || priceAt(hi) < inputs.price) {
    return { metric, implied: null, reported, note: `No ${name} between ${pct(LO)} and ${pct(HI)} gives today's price in this model.` };
  }
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (priceAt(mid) < inputs.price) lo = mid;
    else hi = mid;
  }
  const implied = (lo + hi) / 2;
  const compare = reported === null ? "" : isRim ? ` The latest reported figure is ${pct(reported)}.` : ` Revenue grew ${pct(reported)} in the latest quarter.`;
  return { metric, implied, reported, note: `Today's price matches this model at ${pct(implied)} ${name}.${compare}` };
}
