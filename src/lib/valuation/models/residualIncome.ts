import type { ValuationResult, ScheduleRow } from "../types";
import { lowerConfidence } from "../validate";
import { ModelContext, YEARS, FADE_START, emptyResult, applyEquityValue, unavailable } from "./context";

/**
 * Share of abnormal profit that survives each year after the forecast.
 * Dechow, Hutton and Sloan (1999) measured about 0.62 for US companies.
 */
export const PERSISTENCE = 0.62;
/** Book value growth is limited to this when it is derived from ROE and payout. */
const MAX_BOOK_GROWTH = 0.15;

/**
 * Residual income model for banks, insurers and other lenders. Free cash flow means
 * little for them, so value is book value plus the profit earned above the cost of equity.
 */
export function runResidualIncome(m: ModelContext): ValuationResult {
  const { inputs, ctx, rate: ke } = m;
  const result = emptyResult(m, "RIM");
  const bvps = inputs.bookValuePerShare || 0;
  if (!(bvps > 0)) return unavailable(result, "Book value per share is missing, and this model cannot run without it.");

  const reportedRoe = inputs.returnOnEquity || (inputs.eps ? inputs.eps / bvps : 0);
  const roe = inputs.userRoe !== undefined ? inputs.userRoe / 100 : reportedRoe;
  if (inputs.userRoe === undefined && !(reportedRoe > 0)) {
    return unavailable(result, "Return on equity is missing or negative.");
  }

  let payout = inputs.payoutRatio || 0;
  if (!(payout > 0 && payout <= 1)) {
    payout = 0.3;
    ctx.dataQuality.warnings.push("Payout ratio was missing, so 30% was assumed.");
    lowerConfidence(ctx, "medium");
  }
  const g = inputs.userGrowthRate !== undefined
    ? inputs.userGrowthRate / 100
    : Math.max(0, Math.min(MAX_BOOK_GROWTH, roe * (1 - payout)));

  const schedule: ScheduleRow[] = [];
  let book = bvps;
  let pvSum = 0;
  for (let t = 1; t <= YEARS; t++) {
    const ri = (roe - ke) * book;
    const discountFactor = Math.pow(1 + ke, t);
    const pv = ri / discountFactor;
    pvSum += pv;
    schedule.push({ year: t, growth: g, fcf: ri, discountFactor, pv });
    book *= 1 + g;
  }

  // Competition wears abnormal profit away, so it decays instead of growing for ever.
  const lastRi = schedule[YEARS - 1].fcf;
  const value = (lastRi * PERSISTENCE) / (1 + ke - PERSISTENCE);
  const pv = value / Math.pow(1 + ke, YEARS);
  const perShare = bvps + pvSum + pv;

  Object.assign(result, {
    schedule,
    terminal: { method: "persistence", value, pv, pctOfEV: perShare > 0 ? Math.max(0, pv / perShare) : 0 },
  });
  Object.assign(result.inputs, { roe, g1: g, gTerm: 0, fadeStart: FADE_START });
  applyEquityValue(result, inputs, perShare);
  return result;
}
