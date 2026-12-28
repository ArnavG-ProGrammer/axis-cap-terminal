export interface RateConfig {
  rf: number;
  erp: number;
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
 */
export const RATES_AS_OF = "mid-2026";

const US: RateConfig = {
  rf: 0.042, // 10-year Treasury
  erp: 0.05,
  crp: 0,
  taxRate: 0.21,
  gdpCap: 0.035,
  gTermDefault: 0.025,
  currency: "USD",
};

const IN: RateConfig = {
  rf: 0.07, // 10-year government bond
  erp: 0.05,
  crp: 0.03,
  taxRate: 0.2517,
  gdpCap: 0.055,
  gTermDefault: 0.045,
  currency: "INR",
};

/** Spread over the risk-free rate used as the pre-tax cost of debt. */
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
