"use client";

import React, { useMemo, useState } from "react";
import { computeValuation } from "@/lib/valuation/core";
import { toValuationInputs, type QuoteData } from "@/lib/valuation/fromQuote";
import type { ValuationMethod, ValuationResult } from "@/lib/valuation/types";

const METHOD: Record<ValuationMethod, { name: string; why: string; flow: string }> = {
  FCFF: {
    name: "Discounted cash flow",
    why: "The company earns steady cash, so the model adds up ten years of forecast cash flow and what comes after, each reduced to today's money.",
    flow: "Free cash flow",
  },
  RIM: {
    name: "Residual income",
    why: "Banks and insurers borrow and lend as their business, so free cash flow says little. The model starts from book value and adds the profit earned above what shareholders require.",
    flow: "Extra profit / share",
  },
  DDM_SUSTAINABLE: {
    name: "Dividend discount",
    why: "Property trusts and utilities pay out most of what they earn, so the model values the dividends.",
    flow: "Dividend / share",
  },
  REV_FCF: {
    name: "Revenue to cash flow",
    why: "Cash flow is negative or still thin, so the model grows revenue and assumes margins improve over ten years. This is the least certain of the four.",
    flow: "Free cash flow",
  },
};

const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;

/** ₹1.05 trn style for large sums, two decimals for per-share amounts. */
export function money(x: number, symbol: string): string {
  const a = Math.abs(x);
  const sign = x < 0 ? "-" : "";
  const units: [number, string][] = [[1e12, " trn"], [1e9, " bn"], [1e6, " m"]];
  for (const [size, unit] of units) if (a >= size) return `${sign}${symbol}${(a / size).toFixed(a / size >= 100 ? 0 : 2)}${unit}`;
  return `${sign}${symbol}${a.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Whole numbers once decimals stop mattering, so five columns fit. */
const gridMoney = (x: number, symbol: string) => (Math.abs(x) >= 100 && Math.abs(x) < 1e6 ? `${x < 0 ? "-" : ""}${symbol}${Math.round(Math.abs(x)).toLocaleString("en-US")}` : money(x, symbol));

function nearest(values: number[], x: number) {
  return values.reduce((best, v, i) => (Math.abs(v - x) < Math.abs(values[best] - x) ? i : best), 0);
}

function Slider(props: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const { label, value, min, max, step, onChange } = props;
  const shown = Number(value.toFixed(2));
  return (
    <label className="block">
      <span className="flex justify-between items-baseline mb-2 gap-4">
        <span className="text-sm font-medium text-gray-300">{label}</span>
        <span className="flex items-center gap-1 shrink-0">
          <input
            type="number" step={step} value={shown} aria-label={`${label}, percent`}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-20 bg-[#111] border border-[#262626] rounded px-2 py-1 text-white font-bold text-sm text-right focus:border-[#34d74a] outline-none"
          />
          <span className="text-gray-500 text-sm">%</span>
        </span>
      </span>
      <input
        type="range" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#34d74a] bg-[#1a1a1a] rounded-lg appearance-none h-2"
      />
    </label>
  );
}

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="bg-[#111] border border-[#262626] rounded-xl p-5">
    <h3 className="text-sm font-semibold text-white mb-4">{title}</h3>
    {children}
  </section>
);

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex justify-between gap-4 py-1.5 text-sm ${strong ? "border-t border-[#333] mt-1 pt-2.5" : ""}`}>
    <span className={strong ? "text-white font-semibold" : "text-gray-400"}>{label}</span>
    <span className={`font-mono text-right ${strong ? "text-white font-semibold" : "text-gray-200"}`}>{value}</span>
  </div>
);

function assumptionRows(r: ValuationResult, symbol: string): [string, string][] {
  const i = r.inputs;
  const rows: [string, string][] = [
    [`Government bond yield (${i.ratesAsOf})`, pct(i.bondYield, 2)],
    ["Less the default risk in that yield", pct(-i.defaultSpread, 2)],
    ["Risk-free rate", pct(i.rf, 2)],
    ["Equity risk premium, mature market", pct(i.erp, 2)],
    ["Country risk premium", pct(i.crp, 2)],
    i.reportedBeta === null ? ["Beta, sector figure", i.beta.toFixed(2)] : [`Beta (reported ${i.reportedBeta.toFixed(2)}, moved a third towards 1)`, i.beta.toFixed(2)],
  ];
  rows.push(["Cost of equity", pct(i.ke)]);
  if (r.method === "FCFF" || r.method === "REV_FCF") {
    rows.push(["Cost of debt, before tax", pct(i.kd)], ["Tax rate", pct(i.taxRate)], ["WACC", pct(i.wacc)]);
    rows.push(["Reported free cash flow", money(i.fcf0 - i.interestAddBack, symbol)], ["Plus estimated interest after tax", money(i.interestAddBack, symbol)]);
  }
  if (r.method === "RIM") rows.push(["Return on equity", pct(i.roe)], ["Book value growth", pct(i.g1)]);
  return rows;
}

export default function ValuationPanel({ ticker, data, symbol }: { ticker: string; data: QuoteData; symbol: string }) {
  const [growth, setGrowth] = useState<number>();
  const [long, setLong] = useState<number>();
  const [rate, setRate] = useState<number>();

  const r = useMemo(() => {
    const inputs = toValuationInputs(ticker, data);
    const isRim = computeValuation(inputs).method === "RIM";
    return computeValuation({
      ...inputs,
      userGrowthRate: growth,
      userWacc: rate,
      ...(isRim ? { userRoe: long } : { userTgr: long }),
    });
  }, [ticker, data, growth, long, rate]);

  const method = METHOD[r.method];
  const isRim = r.method === "RIM";
  const equityModel = isRim || r.method === "DDM_SUSTAINABLE";
  const gap = r.upsideDownsidePct;
  const changed = growth !== undefined || long !== undefined || rate !== undefined;
  const reset = () => { setGrowth(undefined); setLong(undefined); setRate(undefined); };
  const baseRate = equityModel ? r.inputs.ke : r.inputs.wacc;
  const axes = r.sensitivityAxes;
  const notes = [...r.dataQuality.warnings, ...r.flags.map((f) => { const t = f.split(": ").slice(1).join(": "); return t.charAt(0).toUpperCase() + t.slice(1) + "."; })];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <div className="space-y-6 min-w-0">
        <section className="bg-[#111] border border-[#262626] rounded-xl p-5" aria-live="polite">
          <p className="text-sm text-gray-400">{method.name} model</p>
          {r.unavailable ? (
            <>
              <p className="text-2xl font-bold text-white mt-1">No estimate for {ticker}</p>
              <p className="text-sm text-gray-300 mt-2">{r.unavailable}</p>
            </>
          ) : (
            <>
              <p className="text-4xl font-bold text-white mt-1 tabular-nums">{money(r.perShare, symbol)} <span className="text-base font-normal text-gray-400">per share</span></p>
              <p className="text-sm text-gray-300 mt-2">
                {Math.abs(gap) < 0.05 ? "The same as" : `${Math.abs(gap).toFixed(1)}% ${gap > 0 ? "above" : "below"}`} the market price of {money(r.currentPrice, symbol)}.
              </p>
            </>
          )}
          <p className="text-sm text-gray-400 mt-3 leading-relaxed">{method.why}</p>
          <p className="text-xs text-gray-400 mt-3">This is the output of a formula and the assumptions below. It is not a price target or advice.</p>
        </section>

        <Card title="Change the assumptions">
          <div className="space-y-6">
            <Slider label={isRim ? "Book value growth, years 1 to 10" : equityModel ? "Dividend growth, years 1 to 5" : r.method === "REV_FCF" ? "Revenue growth, years 1 to 5" : "Cash flow growth, years 1 to 5"} value={r.inputs.g1 * 100} min={-10} max={40} step={0.5} onChange={setGrowth} />
            {isRim
              ? <Slider label="Return on equity" value={r.inputs.roe * 100} min={0} max={40} step={0.5} onChange={setLong} />
              : <Slider label="Growth after year 10" value={r.inputs.gTerm * 100} min={0} max={r.currency === "INR" ? 5.25 : 3.5} step={0.25} onChange={setLong} />}
            <Slider label={equityModel ? "Cost of equity" : "Discount rate (WACC)"} value={baseRate * 100} min={5} max={25} step={0.25} onChange={setRate} />
          </div>
          <button type="button" onClick={reset} disabled={!changed} className="mt-5 text-sm text-gray-300 border border-[#333] rounded-lg px-4 py-2 hover:text-white hover:border-gray-500 disabled:opacity-40">
            Reset to the starting assumptions
          </button>
        </Card>

        {r.reverseDCF.note && (
          <Card title="What today's price assumes">
            <p className="text-sm text-gray-300 leading-relaxed">{r.reverseDCF.note}</p>
          </Card>
        )}

        {notes.length > 0 && (
          <Card title={`Read this before trusting the number (data confidence: ${r.dataQuality.confidence})`}>
            <ul className="space-y-2 text-sm text-gray-300 list-disc pl-5 marker:text-yellow-500">
              {notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          </Card>
        )}
      </div>

      <div className="space-y-6 min-w-0">
        <Card title="Every number used">
          {assumptionRows(r, symbol).map(([l, v]) => <Row key={l} label={l} value={v} />)}
        </Card>

        {!r.unavailable && (
          <>
            <Card title="Year by year">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-400 text-xs border-b border-[#262626]">
                      <th className="py-2 pr-3 font-medium text-left">Year</th>
                      <th className="py-2 px-3 font-medium text-right">Growth</th>
                      <th className="py-2 px-3 font-medium text-right">{method.flow}</th>
                      <th className="py-2 pl-3 font-medium text-right">Worth today</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.schedule.map((y) => (
                      <tr key={y.year} className="border-b border-[#1d1d1d] last:border-0 font-mono text-gray-200">
                        <td className="py-1.5 pr-3 text-left text-gray-400">{y.year}</td>
                        <td className="py-1.5 px-3 text-right">{pct(y.growth)}</td>
                        <td className="py-1.5 px-3 text-right whitespace-nowrap">{money(y.fcf, symbol)}</td>
                        <td className="py-1.5 pl-3 text-right whitespace-nowrap">{money(y.pv, symbol)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="From cash flows to a share price">
              {isRim && <Row label="Book value per share" value={money(r.perShare - r.schedule.reduce((a, y) => a + y.pv, 0) - r.terminal.pv, symbol)} />}
              <Row label="Ten forecast years, in today's money" value={money(r.schedule.reduce((a, y) => a + y.pv, 0), symbol)} />
              <Row label="Everything after year 10" value={`${money(r.terminal.pv, symbol)} (${pct(r.terminal.pctOfEV, 0)})`} />
              {!equityModel && (
                <>
                  <Row label="Debt" value={money(-r.equityBridge.totalDebt, symbol)} />
                  <Row label="Cash" value={money(r.equityBridge.cash, symbol)} />
                  <Row label="Value of all shares" value={money(r.equityBridge.equityValue, symbol)} strong />
                  <Row label="Shares outstanding" value={money(r.inputs.sharesDiluted, "")} />
                </>
              )}
              <Row label="Estimate per share" value={money(r.perShare, symbol)} strong />
            </Card>

            {axes && (
              <Card title={`If the ${axes.rowLabel === "WACC" ? "WACC" : axes.rowLabel.toLowerCase()} or ${axes.colLabel.toLowerCase()} is wrong`}>
                <p className="text-xs text-gray-400 text-right mb-1">{axes.colLabel} across, {axes.rowLabel === "WACC" ? "WACC" : axes.rowLabel.toLowerCase()} down</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right font-mono">
                    <caption className="sr-only">Estimate per share for different values of {axes.rowLabel} (rows) and {axes.colLabel} (columns)</caption>
                    <thead>
                      <tr className="text-gray-400 text-xs">
                        <th className="py-2 pr-3 font-medium text-left font-sans">{axes.rowLabel}</th>
                        {axes.cols.map((c) => <th key={c} className="py-2 px-2 font-medium">{pct(c)}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {r.sensitivity.map((row, i) => (
                        <tr key={axes.rows[i]} className="border-t border-[#1d1d1d]">
                          <th className="py-2 pr-3 font-medium text-gray-400 text-left">{pct(axes.rows[i])}</th>
                          {row.map((v, j) => {
                            const here = i === nearest(axes.rows, baseRate) && j === nearest(axes.cols, isRim ? r.inputs.roe : r.inputs.gTerm);
                            return <td key={j} className={`py-2 px-2 ${here ? "text-[#34d74a] font-bold bg-[#34d74a]/10 rounded" : "text-gray-300"}`}>{v === null ? "n/a" : gridMoney(v, symbol)}</td>;
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
