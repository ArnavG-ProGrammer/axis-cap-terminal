"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import * as d3 from "d3-hierarchy";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { INDIAN_STOCKS, sectorOf } from "@/lib/heatmap/indianStocks";

interface StockData {
  symbol: string;
  name: string;
  price: number;
  change: number;
  value: number;
  sector: string;
}

interface HierarchyNode {
  name: string;
  type: "root" | "sector" | "stock";
  children?: HierarchyNode[];
  stock?: StockData;
  value?: number;
}

export default function BespokeIndianHeatmap({ exchange }: { exchange: 'NSE' | 'BSE' }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<StockData[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoomedSector, setZoomedSector] = useState<string | null>(null);
  const [hoveredStock, setHoveredStock] = useState<StockData | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [containerSize, setContainerSize] = useState({ w: 1000, h: 750 });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Responsive container sizing
  useEffect(() => {
    // The map is not on the page while prices load, so measure again once it is.
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setContainerSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, failed]);

  useEffect(() => {
    let isMounted = true;
    async function fetchData() {
      setLoading(true);
      setFailed(false);
      try {
        const suffix = exchange === 'NSE' ? '.NS' : '.BO';
        const symbols = INDIAN_STOCKS.map(s => encodeURIComponent(s + suffix)).join(',');
        const res = await fetch(`/api/heatmap-data?symbols=${symbols}`);
        if (!res.ok) throw new Error(`Heatmap request failed: ${res.status}`);
        const json = await res.json();
        if (!json.data?.length) throw new Error('Heatmap request returned no quotes');
        if (isMounted) setData(json.data.map((d: StockData) => ({ ...d, sector: sectorOf(d.symbol) })));
      } catch (error) {
        console.error(error);
        // Show that prices are missing. Old or sample prices would look like live ones.
        if (isMounted) { setData([]); setFailed(true); }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchData();
    return () => { isMounted = false; };
  }, [exchange, attempt]);

  const rootNode = useMemo(() => {
    if (!data.length) return null;
    const activeData = zoomedSector ? data.filter(d => (d.sector || 'Other') === zoomedSector) : data;

    const sectors: Record<string, HierarchyNode[]> = {};
    activeData.forEach(stock => {
      const s = stock.sector || 'Other';
      if (!sectors[s]) sectors[s] = [];
      sectors[s].push({ name: stock.symbol, type: "stock", stock, value: Math.max(stock.value || 1, 1) });
    });

    const children: HierarchyNode[] = Object.entries(sectors).map(([name, nodes]) => {
      if (zoomedSector) return nodes;
      return { name, type: "sector", children: nodes } as HierarchyNode;
    }).flat();

    return d3.hierarchy<HierarchyNode>({ name: "Market", type: "root", children })
      .sum(d => d.value || 0)
      .sort((a, b) => (b.value || 0) - (a.value || 0));
  }, [data, zoomedSector]);

  const isMobile = containerSize.w < 640;

  const leaves = useMemo(() => {
    if (!rootNode) return [];
    const laidOut = d3.treemap<HierarchyNode>()
      .size([containerSize.w, containerSize.h])
      .paddingInner(isMobile ? 1 : 1.5)
      .paddingOuter(zoomedSector ? 0 : (isMobile ? 1 : 3))
      .paddingTop(zoomedSector ? 0 : (isMobile ? 14 : 20))
      .round(true)(rootNode);
    return laidOut.leaves();
  }, [rootNode, zoomedSector, containerSize, isMobile]);

  const groups = useMemo(() => {
    if (!rootNode || zoomedSector) return [];
    // The treemap above writes positions onto these same nodes.
    return (rootNode.children || []) as d3.HierarchyRectangularNode<HierarchyNode>[];
  }, [rootNode, zoomedSector]);

  if (loading) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#050505] gap-4">
        <div className="w-12 h-12 border-4 border-[#089981]/20 border-t-[#089981] rounded-full animate-spin" />
        <p className="text-gray-400 font-bold text-xs tracking-widest uppercase animate-pulse">Loading {exchange} Market Data...</p>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#050505] gap-4 px-6 text-center">
        <p className="text-gray-300 text-sm">Today&apos;s {exchange} prices could not be loaded.</p>
        <button onClick={() => setAttempt(n => n + 1)} className="text-sm text-white border border-[#333] rounded-lg px-4 py-2 hover:border-gray-500">Try again</button>
      </div>
    );
  }

  const getTvColor = (c: number) => {
    if (c > 3) return '#089981';
    if (c > 1.5) return 'rgba(8,153,129,0.85)';
    if (c > 0) return 'rgba(8,153,129,0.55)';
    if (c === 0) return '#434651';
    if (c > -1.5) return 'rgba(242,54,69,0.55)';
    if (c > -3) return 'rgba(242,54,69,0.85)';
    return '#f23645';
  };

  return (
    <div className="h-full w-full bg-[#050505] flex flex-col font-sans select-none relative overflow-hidden"
         onMouseMove={e => setMousePos({ x: e.clientX, y: e.clientY })}>

      {/* Top Bar */}
      <div className="bg-[#131722] border-b border-[#2b3139] px-3 py-1.5 flex items-center justify-between shrink-0 z-20">
        {zoomedSector ? (
          <button onClick={() => setZoomedSector(null)} className="flex items-center gap-1.5 text-gray-400 hover:text-white text-xs font-bold uppercase tracking-wider">
            <ArrowLeft size={14} /> All Sectors <span className="text-gray-600 mx-1">/</span> <span className="text-white">{zoomedSector}</span>
          </button>
        ) : (
          <div className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">{exchange} Market Heatmap</div>
        )}
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-gray-500 font-mono">{data.length} stocks</span>
          <button onClick={() => setAttempt(n => n + 1)} aria-label="Refresh prices" className="text-gray-500 hover:text-white"><RefreshCw size={12} /></button>
        </div>
      </div>

      {/* Treemap */}
      <div ref={containerRef} className="relative flex-1 w-full overflow-hidden">
        {/* Sector boxes */}
        {!zoomedSector && groups.map((g, i) => {
          const left = g.x0!; const top = g.y0!; const w = g.x1! - g.x0!; const h = g.y1! - g.y0!;
          if (w < 2 || h < 2) return null;
          return (
            <div key={`s-${i}`} className="absolute border border-[#1e222d] cursor-pointer hover:border-[#3b82f6]/60 transition-colors z-0"
              style={{ left, top, width: w, height: h }} onClick={() => setZoomedSector(g.data.name)}>
              {w > 50 && h > 20 && (
                <div className="absolute top-0 left-0 px-1.5 py-[1px] bg-[#131722] text-[8px] md:text-[10px] font-bold text-gray-500 uppercase tracking-wider truncate max-w-full rounded-br z-20">
                  {g.data.name}
                </div>
              )}
            </div>
          );
        })}

        {/* Stock tiles */}
        {leaves.map((leaf, i) => {
          const left = leaf.x0!; const top = leaf.y0!; const w = leaf.x1! - leaf.x0!; const h = leaf.y1! - leaf.y0!;
          const stock = leaf.data.stock;
          if (!stock || w < 1 || h < 1) return null;
          const sym = stock.symbol.split('.')[0];
          const chg = stock.change > 0 ? `+${stock.change.toFixed(1)}%` : `${stock.change.toFixed(1)}%`;
          const showSym = w > 22 && h > 16;
          const showChg = w > 30 && h > 28;
          const fontSize = Math.max(Math.min(w / (sym.length * 0.75), h * 0.35, isMobile ? 11 : 14), 6);
          const chgSize = Math.max(fontSize * 0.75, 5);

          return (
            <div key={`l-${i}`}
              className="absolute flex flex-col items-center justify-center text-white overflow-hidden cursor-pointer hover:brightness-125 active:brightness-150 transition-all z-10"
              style={{ left, top, width: w, height: h, backgroundColor: getTvColor(stock.change), borderRight: '1px solid #050505', borderBottom: '1px solid #050505' }}
              onMouseEnter={() => setHoveredStock(stock)}
              onMouseLeave={() => setHoveredStock(null)}
              onClick={e => { e.stopPropagation(); router.push(`/stock/${encodeURIComponent(stock.symbol)}`); }}
            >
              {showSym && <div className="font-bold text-center truncate w-full px-0.5 leading-tight" style={{ fontSize }}>{sym}</div>}
              {showChg && <div className="opacity-80 text-center truncate w-full leading-tight" style={{ fontSize: chgSize }}>{chg}</div>}
            </div>
          );
        })}
      </div>

      {/* Tooltip (desktop only) */}
      {hoveredStock && !isMobile && (
        <div className="fixed z-50 pointer-events-none bg-[#1e222d] border border-[#2b3139] shadow-2xl rounded-lg p-3 w-56 -translate-x-1/2 -translate-y-[120%]"
          style={{ left: mousePos.x, top: mousePos.y }}>
          <div className="flex justify-between items-start mb-2 border-b border-[#2b3139] pb-2">
            <div>
              <div className="font-bold text-white text-sm">{hoveredStock.symbol.split('.')[0]}</div>
              <div className="text-[10px] text-gray-400 truncate max-w-[130px]">{hoveredStock.name}</div>
            </div>
            <div className={`text-sm font-bold ${hoveredStock.change > 0 ? 'text-[#089981]' : 'text-[#f23645]'}`}>
              {hoveredStock.change > 0 ? '+' : ''}{hoveredStock.change.toFixed(2)}%
            </div>
          </div>
          <div className="space-y-1 text-[10px]">
            <div className="flex justify-between"><span className="text-gray-500">Price</span><span className="text-white font-mono">₹{hoveredStock.price.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Sector</span><span className="text-white">{hoveredStock.sector}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
