import { describe, it, expect } from "vitest";
import { computeValuation } from "../core";
import { axisAround } from "../sensitivity";
import { PERSISTENCE } from "../models/residualIncome";
import { getMacroRates, DEBT_SPREAD } from "../rates";
import type { ValuationInputs } from "../types";

const us = getMacroRates("US", "USD");
const india = getMacroRates("India", "INR");
const usDebt = us.bondYield + DEBT_SPREAD;

const tsla: ValuationInputs = {
  ticker: "TSLA", country: "US", currency: "USD", price: 150.26, sharesOutstanding: 3180, marketCap: 477826,
  fcf: 5252, revenue: 96773, revenueGrowth: 0.15, ebitda: 13500, netIncome: 14997, totalDebt: 9556, totalCash: 29094,
  beta: 2.3, sector: "Consumer Cyclical", industry: "Auto Manufacturers", userGrowthRate: 16, userTgr: 2.5, userWacc: 14.1,
};

const bank: ValuationInputs = {
  ticker: "BANK.NS", country: "India", currency: "INR", financialCurrency: "INR", price: 1000, sharesOutstanding: 1000,
  marketCap: 1_000_000, fcf: -50000, revenue: 250000, revenueGrowth: 0.1, ebitda: 0, netIncome: 60000, totalDebt: 0, totalCash: 0,
  beta: 1.0, sector: "Financial Services", industry: "Banks - Regional", bookValuePerShare: 500, returnOnEquity: 0.16, payoutRatio: 0.25, eps: 80,
};

const reit: ValuationInputs = {
  ...tsla, ticker: "REIT", sector: "Real Estate", industry: "REIT - Retail", price: 60, dividendYield: 0.05, payoutRatio: 2,
  eps: 1.2, beta: 0.8, revenueGrowth: 0.05, userGrowthRate: undefined, userTgr: undefined, userWacc: undefined,
};

describe("FCFF model", () => {
  const r = computeValuation(tsla);

  it("matches the value worked out from its own schedule and bridge", () => {
    const ev = r.schedule.reduce((a, y) => a + y.pv, 0) + r.terminal.pv;
    expect(r.perShare).toBeCloseTo((ev - 9556 + 29094) / 3180, 8);
  });

  it("adds after-tax interest back before subtracting debt", () => {
    const interest = 9556 * usDebt * (1 - 0.21);
    expect(r.inputs.interestAddBack).toBeCloseTo(interest, 6);
    expect(r.inputs.fcf0).toBeCloseTo(5252 + interest, 6);
  });

  it("gives debt-free and debt-funded versions of one business the same enterprise value", () => {
    const debt = 100000;
    const a = computeValuation({ ...tsla, totalDebt: 0, fcf: 20000 });
    const b = computeValuation({ ...tsla, totalDebt: debt, fcf: 20000 - debt * usDebt * 0.79 });
    expect(b.enterpriseValue).toBeCloseTo(a.enterpriseValue, 4);
  });

  it("holds growth for five years, then fades it to the perpetual rate", () => {
    expect(r.schedule[4].growth).toBeCloseTo(0.16, 10);
    expect(r.schedule[5].growth).toBeLessThan(0.16);
    expect(r.schedule[9].growth).toBeCloseTo(0.025, 10);
  });

  it("reports the assumptions it used", () => {
    expect(r.inputs).toMatchObject({ rf: us.rf, erp: us.erp, taxRate: 0.21, wacc: 0.141 });
  });

  it("compares the terminal value with today's EV/EBITDA", () => {
    expect(r.exitMultipleCrossCheck.currentMultiple).toBeCloseTo((477826 + 9556 - 29094) / 13500, 1);
    expect(r.exitMultipleCrossCheck.impliedMultiple).toBeGreaterThan(0);
  });

  it("limits the starting growth rate when one quarter was unusually strong", () => {
    const x = computeValuation({ ...tsla, userGrowthRate: undefined, revenueGrowth: 0.298 });
    expect(x.inputs.g1).toBe(0.15);
    expect(x.dataQuality.warnings.join()).toContain("29.8%");
  });
});

describe("Residual income model for banks", () => {
  const r = computeValuation(bank);

  it("is chosen for lenders and uses the reported ROE", () => {
    expect(r.method).toBe("RIM");
    expect(r.inputs.roe).toBe(0.16);
  });

  it("matches a hand calculation", () => {
    const ke = india.rf + india.erp + india.crp;
    const g = 0.16 * 0.75;
    let book = 500, pv = 0, ri = 0;
    for (let t = 1; t <= 10; t++) {
      ri = (0.16 - ke) * book;
      pv += ri / (1 + ke) ** t;
      book *= 1 + g;
    }
    const tv = (ri * PERSISTENCE) / (1 + ke - PERSISTENCE) / (1 + ke) ** 10;
    expect(r.perShare).toBeCloseTo(500 + pv + tv, 8);
  });

  it("is worth exactly book value when ROE equals the cost of equity", () => {
    expect(computeValuation({ ...bank, returnOnEquity: india.rf + india.erp + india.crp }).perShare).toBeCloseTo(500, 8);
  });

  it("is worth less than book value when ROE is below the cost of equity", () => {
    expect(computeValuation({ ...bank, returnOnEquity: 0.08 }).perShare).toBeLessThan(500);
  });

  it("responds to the user's cost of equity", () => {
    expect(computeValuation({ ...bank, userWacc: 11 }).perShare).toBeGreaterThan(r.perShare);
  });

  it("refuses to guess when book value is missing", () => {
    const x = computeValuation({ ...bank, bookValuePerShare: 0 });
    expect(x.unavailable).toMatch(/Book value/);
    expect(x.perShare).toBe(0);
  });
});

describe("Other routes", () => {
  it("values REITs on the dividend paid", () => {
    const r = computeValuation(reit);
    expect(r.method).toBe("DDM_SUSTAINABLE");
    expect(r.inputs.fcf0).toBeCloseTo(3, 10);
    expect(r.perShare).toBeGreaterThan(0);
  });

  it("does not invent revenue when it is missing", () => {
    const r = computeValuation({ ...tsla, fcf: -100, netIncome: -50, revenue: 0 });
    expect(r.method).toBe("REV_FCF");
    expect(r.unavailable).toMatch(/Revenue/);
  });

  it("uses dollar rates for an Indian company priced in dollars", () => {
    const r = computeValuation({ ...tsla, country: "India" });
    expect(r.currency).toBe("USD");
    expect(r.inputs.rf).toBe(us.rf);
  });

  it("stops when price and accounts are in different currencies", () => {
    expect(computeValuation({ ...bank, currency: "USD" }).unavailable).toMatch(/INR/);
  });
});

describe("Sensitivity grid", () => {
  it("has the headline value where the user's inputs meet", () => {
    for (const input of [tsla, bank, reit]) {
      const r = computeValuation(input);
      const { rows, cols } = r.sensitivityAxes!;
      const rate = input === tsla ? r.inputs.wacc : r.inputs.ke;
      const col = input === bank ? r.inputs.roe : r.inputs.gTerm;
      const i = rows.findIndex((x) => Math.abs(x - rate) < 1e-9);
      const j = cols.findIndex((x) => Math.abs(x - col) < 1e-9);
      expect(r.sensitivity[i][j]!).toBeCloseTo(r.perShare, 6);
    }
  });

  it("never repeats a column at the growth cap", () => {
    const r = computeValuation({ ...tsla, userTgr: 3.5 });
    expect(new Set(r.sensitivity[2]).size).toBe(5);
    expect(Math.max(...r.sensitivityAxes!.cols)).toBeCloseTo(0.035, 10);
  });

  it("falls as the discount rate rises", () => {
    for (const input of [tsla, reit]) {
      const col = computeValuation(input).sensitivity.map((row) => row[2]!);
      for (let i = 1; i < 5; i++) expect(col[i]).toBeLessThan(col[i - 1]);
    }
  });

  it("spaces its axis evenly", () => {
    expect(axisAround(0.025, 0.005, 0.035).map((x) => +x.toFixed(4))).toEqual([0.015, 0.02, 0.025, 0.03, 0.035]);
  });
});

describe("Reverse DCF", () => {
  it("returns today's price when its answer is fed back in", () => {
    const r = computeValuation(tsla);
    const back = computeValuation({ ...tsla, userGrowthRate: r.reverseDCF.implied! * 100 });
    expect(back.perShare).toBeCloseTo(tsla.price, 2);
  });

  it("solves for return on equity for banks", () => {
    const r = computeValuation({ ...bank, price: 520, marketCap: 520000 });
    expect(r.reverseDCF.metric).toBe("roe");
    expect(r.reverseDCF.implied!).toBeGreaterThan(india.rf + india.erp + india.crp);
  });

  it("describes the price without recommending anything", () => {
    expect(computeValuation(tsla).reverseDCF.note).not.toMatch(/buy|sell|rich|discount|fair|undervalued|overvalued/i);
  });
});

describe("Rates", () => {
  it("counts country risk once", () => {
    // Someone who earns the bond yield is already paid for default risk, so it comes out first.
    for (const r of [us, india]) expect(r.rf).toBeCloseTo(r.bondYield - r.defaultSpread, 12);
  });

  it("keeps perpetual growth below the risk-free rate", () => {
    for (const r of [us, india]) expect(r.gdpCap).toBeLessThan(r.rf);
  });
});

describe("Beta", () => {
  it("moves a reported beta a third of the way towards 1", () => {
    const r = computeValuation({ ...tsla, beta: 0.15 });
    expect(r.inputs.reportedBeta).toBe(0.15);
    expect(r.inputs.beta).toBeCloseTo(0.4333, 4);
    expect(r.dataQuality.warnings.join()).toContain("0.15");
  });

  it("leaves a beta of 1 alone and uses the sector figure when none is reported", () => {
    expect(computeValuation({ ...tsla, beta: 1 }).inputs.beta).toBeCloseTo(1, 12);
    const x = computeValuation({ ...tsla, beta: 0 });
    expect(x.inputs.reportedBeta).toBeNull();
    expect(x.inputs.beta).toBe(1.3);
  });
});
