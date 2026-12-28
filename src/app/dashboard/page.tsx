"use client";

import React, { useEffect, useState } from "react";
import Head from "next/head";
import { TrendingUp, TrendingDown, PieChart, ShieldAlert, Sparkles } from "lucide-react";
import Link from "next/link";
import { useCurrency } from "@/components/CurrencyContext";
import { supabase } from "@/lib/supabase";
import dynamic from "next/dynamic";
import NewsFeed from "@/components/NewsFeed";

const TickerTape = dynamic(
  () => import("react-ts-tradingview-widgets").then((mod) => mod.TickerTape),
  { ssr: false }
);

const INDICES = [
  { symbol: "^GSPC", title: "S&P 500" },
  { symbol: "^IXIC", title: "NASDAQ" },
  { symbol: "^NSEI", title: "NIFTY 50" },
  { symbol: "^VIX", title: "VIX" },
];

export default function Home() {
  const { currencySymbol, getConvertedPrice, getNativeCurrencySymbol, ratesOk } = useCurrency();
  const [indices, setIndices] = useState<Record<string, { price: number; change: number }> | null>(null);

  useEffect(() => {
    fetch(`/api/batch-quotes?symbols=${encodeURIComponent(INDICES.map((i) => i.symbol).join(","))}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => setIndices(Object.fromEntries((data.quotes ?? []).map((q: any) => [q.symbol, q]))))
      .catch(() => setIndices({}));
  }, []);

  const [portfolioData, setPortfolioData] = useState<any[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [liveChanges, setLiveChanges] = useState<Record<string, number>>({});
  const [unpriced, setUnpriced] = useState<string[]>([]);

  useEffect(() => {
    const handleCurrencySwapped = () => { window.location.reload(); };
    window.addEventListener("currencyChange", handleCurrencySwapped);
    return () => window.removeEventListener("currencyChange", handleCurrencySwapped);
  }, []);

  useEffect(() => {
    const fetchDashboardState = async () => {
      // Fetch Supabase Data
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
         const { data, error } = await supabase
           .from('user_portfolios')
           .select('*')
           .eq('user_id', session.user.id);
           
         if (data && !error) {
           setPortfolioData(data);
           if (data.length === 0) {
              setShowOnboarding(true);
           } else {
              // Fetch live prices for all holdings
              const uniqueSymbols = Array.from(new Set(data.map(item => item.symbol)));
              const priceMap: Record<string, number> = {};
              const changeMap: Record<string, number> = {};
              
              await Promise.all(uniqueSymbols.map(async (sym) => {
                 try {
                    const res = await fetch(`/api/quote?q=${encodeURIComponent(String(sym))}&history=0`);
                    if (res.ok) {
                       const qData = await res.json();
                       priceMap[sym as string] = qData.price || 0;
                       changeMap[sym as string] = qData.changePercent || 0;
                    }
                 } catch (e) {
                    console.error("Failed to fetch live price for", sym);
                 }
              }));
              
              setLivePrices(priceMap);
              setUnpriced((uniqueSymbols as string[]).filter((sym) => !priceMap[sym]));
              setLiveChanges(changeMap);
           }
         }
      }
    };
    fetchDashboardState();
  }, []);

  const holdings = portfolioData.map((h) => ({
    symbol: h.symbol as string,
    changePct: liveChanges[h.symbol] || 0,
    value: h.qty * getConvertedPrice(livePrices[h.symbol] || h.price, h.symbol),
  }));
  const totalValue = holdings.reduce((sum, h) => sum + h.value, 0);

  // Today's move, worked out from each holding's own percentage change.
  const dayChange = holdings.reduce((sum, h) => sum + h.value - h.value / (1 + h.changePct / 100), 0);
  const dayChangePct = totalValue - dayChange > 0 ? (dayChange / (totalValue - dayChange)) * 100 : 0;
  const largest = holdings.reduce<typeof holdings[number] | null>((top, h) => (!top || h.value > top.value ? h : top), null);
  const largestShare = largest && totalValue > 0 ? largest.value / totalValue : 0;
  const mover = holdings.reduce<typeof holdings[number] | null>((top, h) => (!top || Math.abs(h.changePct) > Math.abs(top.changePct) ? h : top), null);

  const captureAndShare = async () => {
    const el = document.getElementById("stats-snapshot-area");
    if (!el) return;
    try {
       const htmlToImage = await import('html-to-image');
       const imageURL = await htmlToImage.toPng(el, { backgroundColor: '#000000', pixelRatio: 2 });
       const link = document.createElement("a");
       link.href = imageURL;
       link.download = "AxisCap_portfolio.png";
       link.click();
    } catch (e) {
       console.error("Failed to capture snapshot", e);
    }
  };

  return (
    <>
      <Head>
        <title>AxisCap | Dashboard</title>
      </Head>

      {/* INITIAL ONBOARDING WIZARD */}
      {showOnboarding && (
         <div className="fixed inset-0 bg-[#000]/95 backdrop-blur-xl flex items-center justify-center z-[200] p-4">
            <div className="bg-[#0a0a0a] border border-[#34d74a]/30 rounded-2xl w-full max-w-3xl overflow-hidden shadow-[0_0_80px_rgba(52,215,74,0.15)] relative animate-fade-in">
               <div className="p-8 md:p-10">
                  <div className="w-12 h-12 bg-[#34d74a]/20 rounded-full flex items-center justify-center mb-6">
                     <Sparkles className="text-[#34d74a]" size={24} />
                  </div>
                  <h1 className="text-3xl md:text-4xl font-black text-white mb-3 uppercase tracking-wide">Welcome to AxisCap</h1>
                  <p className="text-gray-400 mb-8 max-w-xl leading-relaxed text-sm md:text-base">Your portfolio is completely empty. Use the <strong>Surf Market</strong> or <strong>Explorer</strong> modules to search for assets, then add them to your portfolio manually.</p>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                     <Link href="/explorer" onClick={() => setShowOnboarding(false)} className="w-full sm:flex-1 bg-[#34d74a] text-black font-black uppercase py-4 rounded-xl hover:bg-[#2bc43f] transition-all shadow-[0_0_20px_rgba(52,215,74,0.3)] flex justify-center items-center gap-2 text-center">
                        EXPLORE MARKET →
                     </Link>
                     <button onClick={() => setShowOnboarding(false)} className="w-full sm:w-auto px-8 py-4 bg-[#111] text-gray-400 font-bold uppercase rounded-xl hover:bg-[#1a1a1a] hover:text-white transition-all border border-[#262626]">Proceed Manually</button>
                  </div>
               </div>
            </div>
         </div>
      )}

      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* LIVE TICKER TAPE */}
        <div className="bg-[#0a0a0a] border border-[#262626] rounded-xl overflow-hidden shadow-lg mb-6">
          <TickerTape colorTheme="dark" displayMode="compact" />
        </div>

        {unpriced.length > 0 && <p role="status" className="text-xs text-yellow-500">No live price for {unpriced.join(", ")}, so the price you paid is used and today&apos;s change leaves it out.</p>}
        {!ratesOk && portfolioData.length > 0 && <p role="status" className="text-xs text-yellow-500">Live exchange rates could not be loaded, so converted totals use rough rates.</p>}

        {/* MARKET OVERVIEW */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold tracking-tight">Market Overview</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {INDICES.map(({ symbol, title }) => {
              const q = indices?.[symbol];
              const isUp = (q?.change ?? 0) >= 0;
              return (
                <div key={symbol} className="bg-[#0a0a0a] border border-[#262626] rounded-xl p-4 md:p-5">
                  <p className="text-gray-400 text-sm font-medium">{title}</p>
                  <p className="mt-2 text-xl md:text-2xl font-semibold text-white tabular-nums">
                    {q ? q.price.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : indices ? 'Unavailable' : '...'}
                  </p>
                  {q && (
                    <p className={`mt-2 flex items-center gap-1 text-sm ${isUp ? "text-[#34d74a]" : "text-[#d73434]"}`}>
                      {isUp ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                      {isUp ? '+' : ''}{q.change.toFixed(2)}%
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* PORTFOLIO TRACKER (Left Side - 2 Columns) */}
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-[#0a0a0a] border border-[#262626] rounded-xl p-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-lg font-semibold text-gray-400">Total Portfolio Value</h2>
                  <div className="text-4xl font-black mt-2 tracking-tight text-white">{currencySymbol}{totalValue.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                  {portfolioData.length > 0 && (
                    <div className={`mt-2 flex items-center gap-1 font-medium ${dayChange >= 0 ? "text-[#34d74a]" : "text-[#d73434]"}`}>
                      {dayChange >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                      {dayChange >= 0 ? '+' : '-'}{currencySymbol}{Math.abs(dayChange).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ({dayChangePct.toFixed(2)}%) <span className="text-gray-500 text-sm ml-2">Today</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Top Holdings Dynamic */}
              <div className="mt-8">
                <h3 className="text-sm font-semibold text-gray-400 mb-4 flex items-center gap-2"><PieChart size={16}/> Top Holdings</h3>
                <div className="space-y-3 mt-4">
                  {portfolioData.length > 0 ? portfolioData.slice(0,4).map((stock, i) => {
                    const currentPrice = livePrices[stock.symbol] || stock.price;
                    const changePct = liveChanges[stock.symbol] || 0;
                    const isUp = changePct >= 0;
                    
                    return (
                    <Link href={`/stock/${stock.symbol}`} key={i}>
                      <div className="flex items-center justify-between p-3 bg-[#111111] rounded-lg border border-[#262626] hover:border-gray-500 cursor-pointer transition mb-3">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-[#1a1a1a] flex items-center justify-center font-bold text-sm text-white">
                            {stock.symbol.charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-white">{stock.symbol}</div>
                            <div className="text-xs text-gray-400">{stock.qty} units</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium text-white">{getNativeCurrencySymbol(stock.symbol)}{currentPrice.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                          <div className={`text-xs flex items-center justify-end ${isUp ? 'text-[#34d74a]' : 'text-[#d73434]'}`}>
                            {isUp ? '+' : ''}{changePct.toFixed(2)}%
                          </div>
                        </div>
                        <div className="text-right hidden sm:block">
                          <div className="font-medium text-white">{getNativeCurrencySymbol(stock.symbol)}{(stock.qty * currentPrice).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                          <div className="text-xs text-gray-400">Total Value</div>
                        </div>
                      </div>
                    </Link>
                  )}) : (
                    <div className="text-gray-500 border border-[#262626] p-4 rounded text-sm text-center">No holdings yet. Add one by hand or import a CSV file in Portfolio.</div>
                  )}
                </div>
              </div>
            </section>
            
            {/* Facts worked out from the holdings above */}
            <div id="stats-snapshot-area" className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-20 pt-4 px-2">
              <div className="md:col-span-2 flex justify-end">
                 <button onClick={captureAndShare} className="bg-[#111] border border-[#262626] text-xs font-bold uppercase tracking-widest px-4 py-2 rounded-lg hover:border-[#34d74a] hover:text-[#34d74a] transition-colors">
                    Share Snapshot
                 </button>
              </div>
              <div className="bg-[#0a0a0a] border border-[#262626] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
                  <PieChart size={16}/> Your holdings today
                </h3>
                <p className="text-sm text-gray-300 leading-relaxed">
                  {mover
                    ? `You hold ${holdings.length} ${holdings.length === 1 ? 'asset' : 'assets'}. The biggest move today is ${mover.symbol}, ${mover.changePct >= 0 ? 'up' : 'down'} ${Math.abs(mover.changePct).toFixed(2)}%.`
                    : 'Add holdings in Portfolio to see a summary here.'}
                </p>
              </div>

              <div className="bg-[#0a0a0a] border border-[#262626] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
                  <ShieldAlert size={16}/> Concentration
                </h3>
                {largest ? (
                  <>
                    <p className="text-sm text-gray-300 leading-relaxed">{largest.symbol} is your largest holding, at {(largestShare * 100).toFixed(1)}% of the total.</p>
                    <div className="w-full bg-[#1a1a1a] rounded-full h-2 mt-3 overflow-hidden border border-[#262626]">
                      <div className="bg-[#34d74a] h-2 rounded-full" style={{ width: `${largestShare * 100}%` }}></div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-gray-500">Nothing to measure yet.</p>
                )}
              </div>
            </div>

          </div>

          {/* News */}
          <div className="space-y-6">
            
            <NewsFeed />

          </div>

        </div>
      </div>
    </>
  );
}
