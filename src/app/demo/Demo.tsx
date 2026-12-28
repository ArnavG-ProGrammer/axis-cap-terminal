"use client";

import { useState } from "react";
import useSWR from "swr";
import PublicHeader from "@/components/PublicHeader";
import ValuationPanel from "@/components/ValuationPanel";
import type { QuoteData } from "@/lib/valuation/fromQuote";
import { RELIANCE_SNAPSHOT } from "@/lib/valuation/relianceSnapshot";

const COMPANIES = [
  { ticker: "RELIANCE.NS", name: "Reliance" },
  { ticker: "TCS.NS", name: "TCS" },
  { ticker: "HDFCBANK.NS", name: "HDFC Bank" },
  { ticker: "AAPL", name: "Apple" },
];
const SYMBOLS: Record<string, string> = { INR: "₹", USD: "$" };

const fetcher = async (url: string): Promise<QuoteData> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json();
  if (!(data.price > 0) || !(data.sharesOutstanding > 0) || !data.financialCurrency) throw new Error("incomplete");
  return data;
};

export default function Demo() {
  const [ticker, setTicker] = useState(COMPANIES[0].ticker);
  const { data: live, error, isLoading } = useSWR(`/api/quote?q=${ticker}&history=0`, fetcher, { revalidateOnFocus: false, shouldRetryOnError: false });
  const saved = ticker === "RELIANCE.NS" ? RELIANCE_SNAPSHOT : undefined;
  const data = live ?? (isLoading ? undefined : saved);
  const when = data?.asOf ? new Date(data.asOf).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;

  return (
    <div className="min-h-screen bg-black text-white">
      <PublicHeader />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">One full valuation, every number shown</h1>
        <p className="text-gray-300 mt-3 max-w-2xl leading-relaxed">
          Pick a company and change the assumptions. The estimate updates as you move them, and nothing here needs an account.
        </p>

        <div className="flex flex-wrap gap-2 mt-6" role="group" aria-label="Company">
          {COMPANIES.map((c) => (
            <button
              key={c.ticker} type="button" onClick={() => setTicker(c.ticker)} aria-pressed={ticker === c.ticker}
              className={`px-4 py-2 rounded-lg text-sm font-semibold border ${ticker === c.ticker ? "bg-white text-black border-white" : "bg-[#111] text-gray-300 border-[#262626] hover:text-white hover:border-gray-500"}`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <p className="text-sm text-gray-400 mt-4 mb-6 min-h-5">
          {data && `${data.name}, ${ticker}. Yahoo Finance figures from ${when ?? "today"}.`}
          {data && error && " The latest figures could not be loaded, so this uses a saved copy."}
        </p>

        {data ? (
          <ValuationPanel key={ticker + (live ? "live" : "saved")} ticker={ticker} data={data} symbol={SYMBOLS[data.currency ?? ""] ?? `${data.currency} `} />
        ) : isLoading ? (
          <p className="text-gray-400 py-20 text-center">Loading the latest figures...</p>
        ) : (
          <div className="py-20 text-center text-gray-300">
            <p>The figures for this company could not be loaded.</p>
            <button type="button" onClick={() => setTicker("RELIANCE.NS")} className="mt-4 underline hover:text-white">Open the saved Reliance example</button>
          </div>
        )}
      </main>
    </div>
  );
}
