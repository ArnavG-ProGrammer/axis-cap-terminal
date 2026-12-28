import type { ValuationInputs } from "./types";

/** The parts of the /api/quote response that a valuation needs. */
export interface QuoteData {
  price?: number;
  marketCap?: number;
  name?: string;
  currency?: string;
  financialCurrency?: string;
  quoteType?: string;
  sector?: string;
  industry?: string;
  country?: string;
  sharesOutstanding?: number;
  trailingEps?: number;
  bookValue?: number;
  returnOnEquity?: number;
  freeCashflow?: number;
  revenue?: number;
  revenueGrowth?: number;
  profitMargins?: number;
  ebitda?: number;
  netIncome?: number;
  dividendYield?: number;
  payoutRatio?: number;
  beta?: number;
  totalDebt?: number;
  totalCash?: number;
  asOf?: string | null;
}

export function toValuationInputs(ticker: string, q: QuoteData | undefined | null): ValuationInputs {
  const revenue = q?.revenue || 0;
  return {
    ticker,
    price: q?.price || 0,
    marketCap: q?.marketCap || 0,
    totalDebt: q?.totalDebt || 0,
    totalCash: q?.totalCash || 0,
    sharesOutstanding: q?.sharesOutstanding || 0,
    fcf: q?.freeCashflow || 0,
    revenue,
    revenueGrowth: q?.revenueGrowth || 0,
    ebitda: q?.ebitda || 0,
    netIncome: q?.netIncome || revenue * (q?.profitMargins || 0),
    beta: q?.beta || 0,
    sector: q?.sector || "",
    industry: q?.industry || "",
    country: q?.country || "",
    currency: q?.currency,
    financialCurrency: q?.financialCurrency || q?.currency,
    dividendYield: q?.dividendYield || 0,
    payoutRatio: q?.payoutRatio || 0,
    eps: q?.trailingEps || 0,
    bookValuePerShare: q?.bookValue || 0,
    returnOnEquity: q?.returnOnEquity || 0,
  };
}
