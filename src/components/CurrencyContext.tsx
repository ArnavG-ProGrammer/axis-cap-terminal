"use client";

import React, { createContext, useCallback, useContext, useState, useEffect } from "react";
import { CURRENCY_SYMBOLS, nativeCurrency } from "@/lib/money";

type CurrencyContextType = {
  currency: string;
  setCurrency: (c: string) => void;
  currencySymbol: string;
  multiplier: number;
  liveRates: Record<string, { symbol: string; rate: number }>;
  /** False when live rates failed to load and the rough ones are in use. */
  ratesOk: boolean;
  getNativeCurrency: (symbol: string) => string;
  getNativeCurrencySymbol: (symbol: string) => string;
  getConvertedPrice: (price: number, symbol: string) => number;
};

// Rough rates, used only until the live ones arrive or when they cannot be loaded.
const APPROXIMATE: Record<string, number> = { USD: 1, EUR: 0.94, INR: 93.5, GBP: 0.79, JPY: 151, CAD: 1.36, AUD: 1.52, CHF: 0.9, CNY: 7.2, SGD: 1.35, HKD: 7.84 };

const fxRates: Record<string, { symbol: string; rate: number }> = Object.fromEntries(
  Object.entries(APPROXIMATE).map(([code, rate]) => [code, { symbol: CURRENCY_SYMBOLS[code], rate }])
);

const CurrencyContext = createContext<CurrencyContextType>({
  currency: "USD",
  setCurrency: () => {},
  currencySymbol: "$",
  multiplier: 1,
  liveRates: fxRates,
  ratesOk: true,
  getNativeCurrency: nativeCurrency,
  getNativeCurrencySymbol: () => "$",
  getConvertedPrice: (price: number) => price,
});

export const CurrencyProvider = ({ children }: { children: React.ReactNode }) => {
  const [currency, setCurrencyState] = useState("USD");
  const [liveRates, setLiveRates] = useState(fxRates);
  const [ratesOk, setRatesOk] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("axis_currency");
    if (saved && fxRates[saved]) setCurrencyState(saved);
    
    // Live Dynamic Sync
    const hydrateRates = async () => {
      const symbols = Object.keys(fxRates).filter((key) => key !== 'USD').map((key) => ({ key, sym: `USD${key}=X` }));
      const newRates = { ...fxRates };
      try {
        const res = await fetch(`/api/batch-quotes?symbols=${encodeURIComponent(symbols.map((s) => s.sym).join(','))}`);
        const data = await res.json();
        for (const q of data.quotes ?? []) {
          const match = symbols.find((s) => s.sym === q.symbol);
          if (match && q.price > 0) newRates[match.key] = { ...newRates[match.key], rate: q.price };
        }
      } catch {
        // Keep the built-in rates when the live ones cannot be fetched.
      }
      setLiveRates(newRates);
      setRatesOk(symbols.every(({ key }) => newRates[key] !== fxRates[key]));
    };
    
    hydrateRates();
  }, []);

  const setCurrency = (c: string) => {
    setCurrencyState(c);
    localStorage.setItem("axis_currency", c);
    window.dispatchEvent(new Event("currencyChange")); // simple global event
  };

  const getConvertedPrice = useCallback((price: number, symbol: string) => {
    const from = liveRates[nativeCurrency(symbol)]?.rate || 1;
    return (price / from) * (liveRates[currency]?.rate || 1);
  }, [liveRates, currency]);

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        currencySymbol: liveRates[currency]?.symbol || "$",
        multiplier: liveRates[currency]?.rate || 1,
        liveRates,
        getNativeCurrency: nativeCurrency,
        getNativeCurrencySymbol: (symbol: string) => {
           const nativeCur = nativeCurrency(symbol);
           return liveRates[nativeCur]?.symbol || "$";
        },
        getConvertedPrice,
        ratesOk,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
