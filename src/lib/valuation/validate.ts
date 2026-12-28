import { ValuationInputs, ValuationResult } from "./types";
import { RateConfig, hasOwnRates } from "./rates";

export interface ValidationContext {
  flags: string[];
  dataQuality: ValuationResult["dataQuality"];
}

/** Longest stretch of growth we assume by default, whatever last quarter showed. */
export const DEFAULT_GROWTH_CAP = 0.15;
export const FALLBACK_GROWTH = 0.08;

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function lowerConfidence(ctx: ValidationContext, level: "medium" | "low") {
  if (level === "low" || ctx.dataQuality.confidence === "high") ctx.dataQuality.confidence = level;
}

export function validateInputs(
  inputs: ValuationInputs,
  macro: RateConfig
): { cleanInputs: ValuationInputs; ctx: ValidationContext } {
  const warnings: string[] = [];
  const ctx: ValidationContext = {
    flags: [],
    dataQuality: { source: "Yahoo Finance", confidence: "high", warnings },
  };
  const clean = { ...inputs };

  if (clean.price > 0 && clean.sharesOutstanding > 0 && clean.marketCap > 0) {
    const impliedCap = clean.price * clean.sharesOutstanding;
    if (Math.abs(clean.marketCap - impliedCap) / clean.marketCap > 0.05) {
      warnings.push("Reported market cap did not match price × shares, so price × shares was used.");
      lowerConfidence(ctx, "medium");
      clean.marketCap = impliedCap;
    }
  }

  if (!hasOwnRates(clean.currency)) {
    warnings.push(`No interest-rate assumptions exist for ${clean.currency}. US dollar rates were used, so read the result with care.`);
    lowerConfidence(ctx, "low");
  }

  if (!clean.fcf && clean.netIncome > 0) {
    clean.fcf = clean.netIncome * 0.8;
    ctx.dataQuality.fcfMethod = "Estimated as 80% of net income";
    warnings.push("Free cash flow was missing. It was estimated as 80% of net income.");
    lowerConfidence(ctx, "low");
  } else if (clean.fcf && clean.netIncome > 0 && clean.fcf / clean.netIncome > 2.5) {
    ctx.flags.push("FCF_ANOMALY: free cash flow is more than 2.5× net income, which rarely lasts");
    lowerConfidence(ctx, "medium");
  }

  if (clean.userTgr !== undefined && clean.userTgr > macro.gdpCap * 100 + 1e-9) {
    warnings.push(`Perpetual growth was limited to ${pct(macro.gdpCap)}, the long-run growth cap.`);
    clean.userTgr = macro.gdpCap * 100;
  }

  return { cleanInputs: clean, ctx };
}

/** Growth used when the user has not set one. */
export function defaultGrowth(inputs: ValuationInputs, ctx: ValidationContext, cap = DEFAULT_GROWTH_CAP): number {
  const g = inputs.revenueGrowth;
  if (!g) {
    ctx.dataQuality.warnings.push(`No revenue growth was reported, so ${pct(FALLBACK_GROWTH)} was assumed.`);
    lowerConfidence(ctx, "medium");
    return FALLBACK_GROWTH;
  }
  if (g > cap) {
    ctx.dataQuality.warnings.push(`Latest-quarter revenue growth was ${pct(g)}. The starting assumption was limited to ${pct(cap)}, because one quarter rarely holds for five years.`);
    return cap;
  }
  return Math.max(g, -0.1);
}

export function validateOutputs(result: ValuationResult): ValuationResult {
  if (result.unavailable) return result;
  if (result.terminal.pctOfEV > 0.85) {
    result.flags.push("TERMINAL_HEAVY: more than 85% of the value comes from cash flows after year 10");
  }
  if (Math.abs(result.upsideDownsidePct) > 60) {
    result.flags.push("LARGE_DIVERGENCE: the estimate is more than 60% away from the market price, so an input or the model choice is probably wrong for this company");
  }
  return result;
}
