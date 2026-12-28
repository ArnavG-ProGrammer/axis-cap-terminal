import type { ValuationInputs, ValuationMethod, ValuationResult } from "./types";
import { getMacroRates, calculateWACC, calculateCostOfEquity, DEBT_SPREAD } from "./rates";
import { adjustBeta, getSectorDefaultBeta } from "./beta";
import { validateInputs, validateOutputs, defaultGrowth, lowerConfidence } from "./validate";
import { selectModel } from "./router";
import { MIN_SPREAD } from "./terminal";
import { ModelContext, emptyResult, unavailable } from "./models/context";
import { runFCFF } from "./models/fcff";
import { runResidualIncome } from "./models/residualIncome";
import { runDDMSustainable } from "./models/ddmSustainable";
import { runRevenueToFcf } from "./models/revenueToFcf";
import { runReverseDcf } from "./reverseDcf";
import { generateSensitivityGrid } from "./sensitivity";

const MODELS: Record<ValuationMethod, (m: ModelContext) => ValuationResult> = {
  FCFF: runFCFF,
  RIM: runResidualIncome,
  DDM_SUSTAINABLE: runDDMSustainable,
  REV_FCF: runRevenueToFcf,
};

/** The single entry point for every valuation. */
export function computeValuation(rawInputs: ValuationInputs): ValuationResult {
  const result = runModel(rawInputs);
  if (!result.unavailable && rawInputs.price > 0) {
    const equityModel = result.method === "RIM" || result.method === "DDM_SUSTAINABLE";
    const rate = equityModel ? result.inputs.ke : result.inputs.wacc;
    const { gdpCap } = getMacroRates(rawInputs.country, rawInputs.currency);
    result.reverseDCF = runReverseDcf(runModel, rawInputs, result);
    const { grid, axes } = generateSensitivityGrid(runModel, rawInputs, result, rate, gdpCap);
    result.sensitivity = grid;
    result.sensitivityAxes = axes;
  }
  return validateOutputs(result);
}

function runModel(rawInputs: ValuationInputs): ValuationResult {
  const macro = getMacroRates(rawInputs.country, rawInputs.currency);
  const { cleanInputs: inputs, ctx } = validateInputs(rawInputs, macro);
  const method = selectModel(inputs);

  const reportedBeta = inputs.beta > 0 ? inputs.beta : null;
  let beta: number;
  if (reportedBeta === null) {
    beta = getSectorDefaultBeta(inputs.sector, inputs.industry);
    ctx.dataQuality.warnings.push(`Beta was missing, so a sector figure of ${beta} was used.`);
    lowerConfidence(ctx, "medium");
  } else {
    beta = adjustBeta(reportedBeta);
    if (reportedBeta < 0.3) {
      ctx.dataQuality.warnings.push(`The reported beta of ${reportedBeta.toFixed(2)} is unusually low. Even after adjustment to ${beta.toFixed(2)}, it pulls the discount rate down and the estimate up.`);
      lowerConfidence(ctx, "medium");
    }
  }

  const equityModel = method === "RIM" || method === "DDM_SUSTAINABLE";
  let ke = calculateCostOfEquity(macro.rf, beta, macro.erp, macro.crp);
  const kd = macro.bondYield + DEBT_SPREAD;
  let wacc = calculateWACC(inputs.marketCap || 0, inputs.totalDebt || 0, ke, kd, macro.taxRate);
  if (inputs.userWacc !== undefined) {
    if (equityModel) ke = inputs.userWacc / 100;
    else wacc = inputs.userWacc / 100;
  }
  const rate = equityModel ? ke : wacc;

  // Growth: dividends grow slowly, young companies are allowed more room.
  const cap = method === "DDM_SUSTAINABLE" ? 0.06 : method === "REV_FCF" ? 0.4 : undefined;
  const g1 = inputs.userGrowthRate !== undefined
    ? inputs.userGrowthRate / 100
    : method === "RIM" ? 0 : defaultGrowth(inputs, ctx, cap);
  const gTerm = inputs.userTgr !== undefined ? inputs.userTgr / 100 : Math.min(macro.gTermDefault, Math.max(g1, 0));

  const m: ModelContext = { inputs, ctx, macro, rate, ke, kd, wacc, beta, reportedBeta, g1, gTerm };
  const blank = () => emptyResult(m, method);

  if (!(inputs.sharesOutstanding > 0)) return unavailable(blank(), "Shares outstanding are missing.");
  if (inputs.currency && inputs.financialCurrency && inputs.currency !== inputs.financialCurrency) {
    return unavailable(blank(), `The share price is in ${inputs.currency} but the accounts are in ${inputs.financialCurrency}. Use the home-market listing instead.`);
  }
  if (method !== "RIM" && rate - gTerm < MIN_SPREAD) {
    return unavailable(blank(), "The discount rate must be at least one point above perpetual growth.");
  }
  return MODELS[method](m);
}
