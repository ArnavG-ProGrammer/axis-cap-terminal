import type { ValuationResult } from "../types";
import { projectCashFlows, gordonTerminal } from "../terminal";
import { ModelContext, YEARS, FADE_START, emptyResult, applyEquityValue, unavailable } from "./context";

/** Dividend discount model for REITs and high-payout utilities. */
export function runDDMSustainable(m: ModelContext): ValuationResult {
  const { inputs, rate, g1, gTerm } = m;
  const result = emptyResult(m, "DDM_SUSTAINABLE");
  const fromYield = (inputs.dividendYield || 0) * inputs.price;
  const fromPayout = (inputs.eps || 0) * (inputs.payoutRatio || 0);
  const dividend = fromYield > 0 ? fromYield : fromPayout;
  if (!(dividend > 0)) return unavailable(result, "No dividend was reported, and this model values dividends.");

  const { schedule, pvSum } = projectCashFlows(dividend, g1, gTerm, rate, YEARS, FADE_START, false);
  const terminal = gordonTerminal(schedule[YEARS - 1].fcf, rate, gTerm, YEARS, false);
  const perShare = pvSum + terminal.pv;
  terminal.pctOfEV = terminal.pv / perShare;

  Object.assign(result, { schedule, terminal });
  Object.assign(result.inputs, { fcf0: dividend });
  applyEquityValue(result, inputs, perShare);
  return result;
}
