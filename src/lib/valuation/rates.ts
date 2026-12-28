export interface RateConfig {
  /** Yield on the government's own ten-year bond. */
  bondYield: number;
  /** Part of that yield that pays for the chance the government itself defaults. */
  defaultSpread: number;
  /** bondYield - defaultSpread. */
  rf: number;
  /** Equity risk premium for a mature market. */
  erp: number;
  /** Extra premium for the country. */
  crp: number;
  taxRate: number;
  /** Upper limit on perpetual growth: no company outgrows its economy for ever. */
  gdpCap: number;
  /** Perpetual growth used when the user has not chosen one. */
  gTermDefault: number;
  currency: "USD" | "INR";
}

/**
 * These are fixed assumptions, not live rates. Update them by hand each quarter
 * and change RATES_AS_OF at the same time: the date is shown next to every valuation.
 *
 * Bond yields: closing yields on 24 December 2026.
 * Mature-market premium (4.20%) and US spread (0.22%): Aswath Damodaran, NYU Stern, July 2026.
 * India's default spread (1.87%) and country premium (2.85%): the same author, January 2026.
 *
 * India's bond yield already contains its default spread. The spread is taken out
 * before the country premium goes in, otherwise country risk is counted twice.
 */
export const RATES_AS_OF = "24 December 2026";

const withRiskFree = (c: Omit<RateConfig, "rf">): RateConfig => ({ ...c, rf: c.bondYield - c.defaultSpread });

const US = withRiskFree({
  bondYield: 0.0503,
  defaultSpread: 0.0022,
  erp: 0.042,
  crp: 0.0022,
  taxRate: 0.21,
  gdpCap: 0.035,
  gTermDefault: 0.025,
  currency: "USD",
});

const IN = withRiskFree({
  bondYield: 0.0727,
  defaultSpread: 0.0187,
  erp: 0.042,
  crp: 0.0285,
  taxRate: 0.2517,
  gdpCap: 0.0525, // kept below the risk-free rate
  gTermDefault: 0.045,
  currency: "INR",
});

/** Spread over the government bond yield used as the pre-tax cost of debt. */
export const DEBT_SPREAD = 0.015;

/**
 * Rates must match the currency of the cash flows, so currency decides first and
 * country is only a fallback. Infosys shares in New York are priced in dollars and
 * need dollar rates even though the company is Indian.
 */
export function getMacroRates(country: string, currency?: string): RateConfig {
  if (currency) return currency.toUpperCase() === "INR" ? IN : US;
  const code = (country || "").toUpperCase();
  return code === "INDIA" || code === "IN" ? IN : US;
}

/** True when the rates above were built for this currency. */
export function hasOwnRates(currency?: string): boolean {
  return !currency || ["USD", "INR"].includes(currency.toUpperCase());
}

export function calculateCostOfEquity(rf: number, betaLevered: number, erp: number, crp: number, sizePremium = 0): number {
  return rf + betaLevered * erp + crp + sizePremium;
}

export function calculateWACC(equityValue: number, debtValue: number, ke: number, kd: number, taxRate: number): number {
  const v = equityValue + debtValue;
  if (v <= 0) return ke;
  return (equityValue / v) * ke + (debtValue / v) * kd * (1 - taxRate);
}
