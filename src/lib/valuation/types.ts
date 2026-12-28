export type ValuationMethod = "FCFF" | "RIM" | "DDM_SUSTAINABLE" | "REV_FCF";

export interface ValuationInputs {
  ticker: string;
  price: number;
  marketCap: number;
  totalDebt: number;
  totalCash: number;
  sharesOutstanding: number;
  /** Trailing free cash flow after interest (this is what Yahoo Finance reports). */
  fcf: number;
  revenue: number;
  /** Latest-quarter year-on-year revenue growth, as a decimal. */
  revenueGrowth: number;
  ebitda: number;
  netIncome: number;
  beta: number;
  sector: string;
  industry: string;
  country: string;
  /** Currency the share price is quoted in. */
  currency?: string;
  /** Currency the company reports its accounts in. */
  financialCurrency?: string;
  dividendYield?: number;
  payoutRatio?: number;
  eps?: number;
  bookValuePerShare?: number;
  returnOnEquity?: number;
  minorityInterest?: number;
  preferredStock?: number;
  nonOpAssets?: number;

  // User overrides, all in percent
  userGrowthRate?: number;
  userTgr?: number;
  /** Discount rate: WACC for firm-value models, cost of equity for equity models. */
  userWacc?: number;
  /** Return on equity, used by the residual income model only. */
  userRoe?: number;
}

export interface ScheduleRow {
  year: number;
  growth: number;
  /** Free cash flow, dividend per share or residual income per share, by model. */
  fcf: number;
  discountFactor: number;
  pv: number;
}

export interface SensitivityAxes {
  rowLabel: string;
  rows: number[];
  colLabel: string;
  cols: number[];
}

export interface ValuationResult {
  ticker: string;
  currency: "USD" | "INR";
  asOf: string;
  method: ValuationMethod;
  /** Set when the data cannot support a valuation. perShare is 0 in that case. */
  unavailable: string | null;

  inputs: {
    fcf0: number;
    interestAddBack: number;
    wacc: number;
    ke: number;
    kd: number;
    taxRate: number;
    bondYield: number;
    defaultSpread: number;
    rf: number;
    erp: number;
    crp: number;
    ratesAsOf: string;
    /** Beta used, after adjustment towards 1. */
    beta: number;
    /** Beta as the data source reports it, or null when it is missing. */
    reportedBeta: number | null;
    g1: number;
    gTerm: number;
    roe: number;
    fadeStart: number;
    years: number;
    netDebt: number;
    sharesDiluted: number;
    midYear: boolean;
  };

  schedule: ScheduleRow[];

  terminal: {
    method: "gordon" | "exitMultiple" | "persistence";
    value: number;
    pv: number;
    /** Share of enterprise value (or equity value, for equity models). */
    pctOfEV: number;
  };

  /** Firm-value models only: what the terminal value means as an EV/EBITDA multiple. */
  exitMultipleCrossCheck: {
    impliedMultiple: number | null;
    currentMultiple: number | null;
    perShareAtCurrentMultiple: number | null;
  };

  enterpriseValue: number;

  equityBridge: {
    ev: number;
    totalDebt: number;
    cash: number;
    minority: number;
    preferred: number;
    nonOpAssets: number;
    equityValue: number;
  };

  perShare: number;
  currentPrice: number;
  upsideDownsidePct: number;

  reverseDCF: {
    metric: "growth" | "roe" | null;
    /** The growth rate (or ROE) at which the model returns today's price. */
    implied: number | null;
    /** The company's latest reported figure for the same metric. */
    reported: number | null;
    note: string;
  };

  sensitivity: (number | null)[][];
  sensitivityAxes: SensitivityAxes | null;

  flags: string[];

  dataQuality: {
    source: string;
    confidence: "high" | "medium" | "low";
    fcfMethod?: string;
    warnings: string[];
  };
}
