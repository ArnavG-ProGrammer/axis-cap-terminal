import type { ValuationResult, ScheduleRow } from "../types";
import { growthInYear, gordonTerminal } from "../terminal";
import { ModelContext, YEARS, FADE_START, emptyResult, applyBridge, afterTaxInterest, unavailable } from "./context";

/** Free cash flow margin a young company is assumed to reach by year ten. */
export const TARGET_MARGIN = 0.2;

/** Revenue-led model for companies that do not yet produce steady cash. */
export function runRevenueToFcf(m: ModelContext): ValuationResult {
  const { inputs, ctx, rate, g1, gTerm } = m;
  const result = emptyResult(m, "REV_FCF");
  if (!(inputs.revenue > 0)) return unavailable(result, "Revenue is missing, and this model starts from revenue.");

  const interest = afterTaxInterest(m);
  const fcf0 = (inputs.fcf || 0) + interest;
  const startMargin = fcf0 / inputs.revenue;
  ctx.dataQuality.warnings.push(`This model assumes the company reaches a ${TARGET_MARGIN * 100}% cash margin in ten years. It starts from ${(startMargin * 100).toFixed(1)}%.`);

  const schedule: ScheduleRow[] = [];
  let revenue = inputs.revenue;
  let pvSum = 0;
  for (let t = 1; t <= YEARS; t++) {
    const growth = growthInYear(t, g1, gTerm, FADE_START, YEARS);
    revenue *= 1 + growth;
    const fcf = revenue * (startMargin + (TARGET_MARGIN - startMargin) * (t / YEARS));
    const discountFactor = Math.pow(1 + rate, t - 0.5);
    const pv = fcf / discountFactor;
    pvSum += pv;
    schedule.push({ year: t, growth, fcf, discountFactor, pv });
  }
  const terminal = gordonTerminal(schedule[YEARS - 1].fcf, rate, gTerm, YEARS, true);
  const ev = pvSum + terminal.pv;
  terminal.pctOfEV = ev > 0 ? terminal.pv / ev : 0;

  Object.assign(result, { schedule, terminal });
  Object.assign(result.inputs, { fcf0, interestAddBack: interest, midYear: true });
  applyBridge(result, inputs, ev);
  return result;
}
