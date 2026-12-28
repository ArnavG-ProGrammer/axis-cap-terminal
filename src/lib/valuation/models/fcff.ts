import type { ValuationResult } from "../types";
import { projectCashFlows, gordonTerminal } from "../terminal";
import { ModelContext, YEARS, FADE_START, emptyResult, applyBridge, afterTaxInterest, unavailable } from "./context";

/** Ten-year discounted cash flow to the firm, for established companies with positive cash flow. */
export function runFCFF(m: ModelContext): ValuationResult {
  const { inputs, rate, g1, gTerm } = m;
  const result = emptyResult(m, "FCFF");
  const interest = afterTaxInterest(m);
  const fcf0 = inputs.fcf + interest;
  if (!(fcf0 > 0)) return unavailable(result, "Free cash flow is missing or negative.");

  const { schedule, pvSum } = projectCashFlows(fcf0, g1, gTerm, rate, YEARS, FADE_START, true);
  const terminal = gordonTerminal(schedule[YEARS - 1].fcf, rate, gTerm, YEARS, true);
  const ev = pvSum + terminal.pv;
  terminal.pctOfEV = terminal.pv / ev;

  Object.assign(result, { schedule, terminal });
  Object.assign(result.inputs, { fcf0, interestAddBack: interest, midYear: true });
  applyBridge(result, inputs, ev);
  crossCheck(result, m, pvSum);
  return result;
}

/**
 * Compares the terminal value with the multiple the market pays today. EBITDA grows
 * along the same path as cash flow, so the two sides are on the same footing.
 */
function crossCheck(result: ValuationResult, m: ModelContext, pvSum: number) {
  const { inputs, rate, g1, gTerm } = m;
  if (!(inputs.ebitda > 0) || !(inputs.marketCap > 0)) return;
  const { schedule } = projectCashFlows(inputs.ebitda, g1, gTerm, rate, YEARS, FADE_START, false);
  const ebitdaN = schedule[YEARS - 1].fcf;
  const currentMultiple = (inputs.marketCap + (inputs.totalDebt || 0) - (inputs.totalCash || 0)) / inputs.ebitda;
  const impliedMultiple = result.terminal.value / ebitdaN;
  if (!(currentMultiple > 0)) return;

  const exitPv = (currentMultiple * ebitdaN) / Math.pow(1 + rate, YEARS);
  const { equityValue, ev } = result.equityBridge;
  const otherClaims = ev - equityValue;
  result.exitMultipleCrossCheck = {
    impliedMultiple,
    currentMultiple,
    perShareAtCurrentMultiple: (pvSum + exitPv - otherClaims) / inputs.sharesOutstanding,
  };
  if (Math.abs(impliedMultiple - currentMultiple) / currentMultiple > 0.5) {
    result.flags.push(`EXIT_MULTIPLE_GAP: the terminal value implies ${impliedMultiple.toFixed(1)}× EBITDA against ${currentMultiple.toFixed(1)}× today`);
  }
}
