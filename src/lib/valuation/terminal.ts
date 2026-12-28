import type { ScheduleRow, ValuationResult } from "./types";

/** Smallest gap allowed between discount rate and perpetual growth. */
export const MIN_SPREAD = 0.01;

/** Growth held at g1 until fadeStart, then moved in a straight line to gTerm. */
export function growthInYear(t: number, g1: number, gTerm: number, fadeStart: number, years: number): number {
  if (t <= fadeStart) return g1;
  return g1 - ((g1 - gTerm) * (t - fadeStart)) / (years - fadeStart);
}

/** Projects a cash flow forward along the growth path and discounts each year. */
export function projectCashFlows(
  cash0: number,
  g1: number,
  gTerm: number,
  rate: number,
  years: number,
  fadeStart: number,
  midYear: boolean
): { schedule: ScheduleRow[]; pvSum: number } {
  const schedule: ScheduleRow[] = [];
  let cash = cash0;
  let pvSum = 0;
  for (let t = 1; t <= years; t++) {
    const growth = growthInYear(t, g1, gTerm, fadeStart, years);
    cash *= 1 + growth;
    const discountFactor = Math.pow(1 + rate, midYear ? t - 0.5 : t);
    const pv = cash / discountFactor;
    pvSum += pv;
    schedule.push({ year: t, growth, fcf: cash, discountFactor, pv });
  }
  return { schedule, pvSum };
}

/** Gordon growth terminal value. With mid-year flows it is discounted at years - 0.5. */
export function gordonTerminal(
  finalCash: number,
  rate: number,
  gTerm: number,
  years: number,
  midYear: boolean
): ValuationResult["terminal"] {
  const value = (finalCash * (1 + gTerm)) / (rate - gTerm);
  const pv = value / Math.pow(1 + rate, midYear ? years - 0.5 : years);
  return { method: "gordon", value, pv, pctOfEV: 0 };
}
