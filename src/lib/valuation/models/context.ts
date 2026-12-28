import type { ValuationInputs, ValuationResult, ValuationMethod } from "../types";
import type { ValidationContext } from "../validate";
import type { RateConfig } from "../rates";
import { RATES_AS_OF } from "../rates";

/** Everything a model needs, worked out once in core.ts. */
export interface ModelContext {
  inputs: ValuationInputs;
  ctx: ValidationContext;
  macro: RateConfig;
  /** Discount rate for this model: WACC or cost of equity. */
  rate: number;
  ke: number;
  kd: number;
  wacc: number;
  beta: number;
  reportedBeta: number | null;
  g1: number;
  gTerm: number;
}

export const YEARS = 10;
export const FADE_START = 5;

/** A result with every field at a neutral value, for models to fill in. */
export function emptyResult(m: ModelContext, method: ValuationMethod): ValuationResult {
  const { inputs, macro, ctx } = m;
  return {
    ticker: inputs.ticker,
    currency: macro.currency,
    asOf: new Date().toISOString().split("T")[0],
    method,
    unavailable: null,
    inputs: {
      fcf0: 0,
      interestAddBack: 0,
      wacc: m.wacc,
      ke: m.ke,
      kd: m.kd,
      taxRate: macro.taxRate,
      bondYield: macro.bondYield,
      defaultSpread: macro.defaultSpread,
      rf: macro.rf,
      erp: macro.erp,
      crp: macro.crp,
      ratesAsOf: RATES_AS_OF,
      beta: m.beta,
      reportedBeta: m.reportedBeta,
      g1: m.g1,
      gTerm: m.gTerm,
      roe: 0,
      fadeStart: FADE_START,
      years: YEARS,
      netDebt: 0,
      sharesDiluted: inputs.sharesOutstanding,
      midYear: false,
    },
    schedule: [],
    terminal: { method: "gordon", value: 0, pv: 0, pctOfEV: 0 },
    exitMultipleCrossCheck: { impliedMultiple: null, currentMultiple: null, perShareAtCurrentMultiple: null },
    enterpriseValue: 0,
    equityBridge: { ev: 0, totalDebt: 0, cash: 0, minority: 0, preferred: 0, nonOpAssets: 0, equityValue: 0 },
    perShare: 0,
    currentPrice: inputs.price,
    upsideDownsidePct: 0,
    reverseDCF: { metric: null, implied: null, reported: null, note: "" },
    sensitivity: [],
    sensitivityAxes: null,
    flags: ctx.flags,
    dataQuality: ctx.dataQuality,
  };
}

export function unavailable(result: ValuationResult, reason: string): ValuationResult {
  result.unavailable = reason;
  result.dataQuality.confidence = "low";
  return result;
}

/** Turns an enterprise value into a value per share. */
export function applyBridge(result: ValuationResult, inputs: ValuationInputs, ev: number): void {
  const totalDebt = inputs.totalDebt || 0;
  const cash = inputs.totalCash || 0;
  const minority = inputs.minorityInterest || 0;
  const preferred = inputs.preferredStock || 0;
  const nonOpAssets = inputs.nonOpAssets || 0;
  const equityValue = ev - totalDebt - minority - preferred + cash + nonOpAssets;
  result.enterpriseValue = ev;
  result.equityBridge = { ev, totalDebt, cash, minority, preferred, nonOpAssets, equityValue };
  result.inputs.netDebt = totalDebt - cash;
  setPerShare(result, inputs, equityValue / inputs.sharesOutstanding);
}

/** For models that value the equity directly. */
export function applyEquityValue(result: ValuationResult, inputs: ValuationInputs, perShare: number): void {
  const equityValue = perShare * inputs.sharesOutstanding;
  result.enterpriseValue = equityValue;
  result.equityBridge = { ...result.equityBridge, ev: equityValue, equityValue };
  setPerShare(result, inputs, perShare);
}

function setPerShare(result: ValuationResult, inputs: ValuationInputs, perShare: number) {
  result.perShare = perShare;
  result.upsideDownsidePct = inputs.price > 0 ? ((perShare - inputs.price) / inputs.price) * 100 : 0;
}

/**
 * Yahoo's free cash flow is after interest. Firm-value models subtract debt at the end,
 * so interest has to go back in first or lenders are paid twice. Interest is estimated
 * as debt × cost of debt, net of the tax it saves.
 */
export function afterTaxInterest(m: ModelContext): number {
  return (m.inputs.totalDebt || 0) * m.kd * (1 - m.macro.taxRate);
}
