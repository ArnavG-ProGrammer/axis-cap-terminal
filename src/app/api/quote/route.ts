import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';

import { cachedYahooFetch } from '@/lib/yahoo/cache';
import { CACHE_CONFIG } from '@/lib/yahoo/config';
import { mainUnit } from '@/lib/money';
import { cleanSymbol } from '@/lib/api/symbols';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = cleanSymbol(url.searchParams.get('q') || url.searchParams.get('symbol'));

    if (!q) {
      return NextResponse.json({ error: 'A valid symbol is needed' }, { status: 400 });
    }

    try {
      // 1. Fetch live quote
      const quote = await cachedYahooFetch(`quote:${q}`, () => yahooFinance.quote(q), CACHE_CONFIG.TTL_QUOTE).catch(() => null);
      
      if (!quote) {
        return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
      }
      // Prices in pence or cents become pounds or dollars before they leave this route.
      const { currency, factor } = mainUnit(quote.currency);

      // 2. Fetch full SEC fundamentals & detailed pricing using quoteSummary
      const summary = await cachedYahooFetch(`summary:${q}`, () => yahooFinance.quoteSummary(q, {
        modules: ['price', 'defaultKeyStatistics', 'financialData', 'insiderTransactions', 'netSharePurchaseActivity', 'assetProfile', 'summaryDetail']
      }), CACHE_CONFIG.TTL_PROFILE).catch(() => null);

      // The public demo only needs fundamentals, so it can skip three history requests.
      const wantsHistory = url.searchParams.get('history') !== '0';

      // 3. Fetch historical prices for backtester / extended charting
      const startYear = Number(url.searchParams.get('startYear'));
      const hasStartYear = Number.isInteger(startYear) && startYear >= 1980 && startYear <= new Date().getFullYear();
      const period1Date = new Date();
      
      if (hasStartYear) {
         period1Date.setFullYear(startYear - 1);
         period1Date.setMonth(0, 1);
      } else {
         period1Date.setFullYear(period1Date.getFullYear() - 15); // Fallback robust maximum range
      }
      
      const cacheKeyRange = hasStartYear ? `historical:v2:${q}:${startYear}` : `historical:${q}:max`;

      const historyDaily = !wantsHistory ? [] : await cachedYahooFetch(cacheKeyRange, () => yahooFinance.historical(q, {
        period1: period1Date,
        period2: new Date(),
        interval: '1d'
      }), CACHE_CONFIG.TTL_PROFILE).catch((e) => {
        console.error("Daily History fetch error: ", e);
        return [];
      });
      
      const historicalPrices = historyDaily.map((h: any) => ({
         date: h.date ? new Date(h.date).toISOString() : new Date().toISOString(),
         open: (h.open || h.close) * factor,
         high: (h.high || h.close) * factor,
         low: (h.low || h.close) * factor,
         price: h.close * factor,
         // Multiply a price by this to add back dividends paid since that day.
         adj: h.adjClose > 0 && h.close > 0 ? h.adjClose / h.close : 1,
         volume: h.volume || 0
      })).filter((c: any) => c.price > 0);

      const fiveDaysAgo = new Date();
      fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);
      const chartData = !wantsHistory ? null : await cachedYahooFetch(`chart:${q}`, () => yahooFinance.chart(q, {
        period1: fiveDaysAgo,
        interval: '5m'
      }), CACHE_CONFIG.TTL_QUOTE).catch((e) => {
        console.error("Intraday Chart fetch error: ", e);
        return null;
      });
      
      const historyIntraday = chartData?.quotes || [];
      const intradayPrices = historyIntraday.map((h: any) => ({
         date: h.date ? new Date(h.date).toISOString() : new Date().toISOString(),
         open: (h.open || h.close) * factor,
         high: (h.high || h.close) * factor,
         low: (h.low || h.close) * factor,
         price: h.close * factor,
         volume: h.volume || 0
      })).filter((c: any) => c.price > 0);

      // 5. Fetch 6-month medium term prices (60-minute interval) for 1M/6M granular views
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      const mediumTermData = !wantsHistory ? null : await cachedYahooFetch(`mediumTerm:${q}`, () => yahooFinance.chart(q, {
        period1: sixMonthsAgo,
        interval: '60m'
      }), CACHE_CONFIG.TTL_PROFILE).catch((e) => {
        console.error("Medium Term Chart fetch error: ", e);
        return null;
      });

      const historyMediumTerm = mediumTermData?.quotes || [];
      const mediumTermPrices = historyMediumTerm.map((h: any) => ({
         date: h.date ? new Date(h.date).toISOString() : new Date().toISOString(),
         open: (h.open || h.close) * factor,
         high: (h.high || h.close) * factor,
         low: (h.low || h.close) * factor,
         price: h.close * factor,
         volume: h.volume || 0
      })).filter((c: any) => c.price > 0);


      // Merge data intelligently
      const price = (quote.regularMarketPrice || summary?.price?.regularMarketPrice || 0) * factor;
      const prevClose = (quote.regularMarketPreviousClose || summary?.price?.regularMarketPreviousClose || 0) * factor || price;
      const change = quote.regularMarketChange ? quote.regularMarketChange * factor : price - prevClose;
      const changePercent = quote.regularMarketChangePercent 
        ? quote.regularMarketChangePercent 
        : (prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0);

      return NextResponse.json({
         price,
         change,
         changePercent,
         volume: quote.regularMarketVolume || summary?.price?.regularMarketVolume || 0,
         marketCap: quote.marketCap || summary?.price?.marketCap || 0,
         name: quote.shortName || quote.longName || q,
         currency,
         financialCurrency: summary?.financialData?.financialCurrency || quote.financialCurrency || currency,
         open: (quote.regularMarketOpen || 0) * factor,
         dayHigh: (quote.regularMarketDayHigh || 0) * factor,
         dayLow: (quote.regularMarketDayLow || 0) * factor,
         previousClose: (quote.regularMarketPreviousClose || 0) * factor,
         asOf: quote.regularMarketTime ? new Date(quote.regularMarketTime).toISOString() : null,
         enterpriseValue: summary?.defaultKeyStatistics?.enterpriseValue || 0,
         enterpriseToRevenue: summary?.defaultKeyStatistics?.enterpriseToRevenue || 0,
         enterpriseToEbitda: summary?.defaultKeyStatistics?.enterpriseToEbitda || 0,
         exchange: quote.exchange || summary?.price?.exchangeName || 'NMS',
         quoteType: quote.quoteType || 'EQUITY',
         sector: summary?.assetProfile?.sector || 'Unknown',
         industry: summary?.assetProfile?.industry || 'Unknown',
         country: summary?.assetProfile?.country || 'Unknown',
  
         // Fundamentals
         sharesOutstanding: quote.sharesOutstanding || summary?.defaultKeyStatistics?.sharesOutstanding || 0,
         trailingPE: quote.trailingPE || summary?.defaultKeyStatistics?.trailingPE || 0,
         forwardPE: quote.forwardPE || summary?.defaultKeyStatistics?.forwardPE || 0,
         trailingEps: quote.epsTrailingTwelveMonths || summary?.defaultKeyStatistics?.trailingEps || 0,
         forwardEps: quote.epsForward || summary?.defaultKeyStatistics?.forwardEps || 0,
         bookValue: quote.bookValue || summary?.defaultKeyStatistics?.bookValue || 0,
         priceToBook: quote.priceToBook || summary?.defaultKeyStatistics?.priceToBook || 0,
         pegRatio: summary?.defaultKeyStatistics?.pegRatio || 0,
  
         // Crypto / FX specialized metrics
         circulatingSupply: quote.circulatingSupply || summary?.defaultKeyStatistics?.circulatingSupply || 0,
         maxSupply: quote.maxSupply || summary?.defaultKeyStatistics?.maxSupply || 0,
         bid: (quote.bid || 0) * factor,
         ask: (quote.ask || 0) * factor,

         // Cash flow and income
         freeCashflow: summary?.financialData?.freeCashflow || 0,
         operatingCashflow: summary?.financialData?.operatingCashflow || 0,
         revenue: summary?.financialData?.totalRevenue || 0,
         revenueGrowth: summary?.financialData?.revenueGrowth || 0,
         grossMargins: summary?.financialData?.grossMargins || 0,
         operatingMargins: summary?.financialData?.operatingMargins || 0,
         profitMargins: summary?.financialData?.profitMargins || 0,
         returnOnEquity: summary?.financialData?.returnOnEquity || 0,
         ebitda: summary?.financialData?.ebitda || 0,
         netIncome: summary?.financialData?.netIncomeToCommon || summary?.financialData?.netIncome || 0,
         dividendYield: quote.trailingAnnualDividendYield || summary?.summaryDetail?.dividendYield || 0,
         payoutRatio: summary?.summaryDetail?.payoutRatio || 0,
  
         // Risk bounds
         beta: summary?.defaultKeyStatistics?.beta || summary?.summaryDetail?.beta || 0,
         debtToEquity: summary?.financialData?.debtToEquity || 0,
         totalDebt: summary?.financialData?.totalDebt || 0,
         totalCash: summary?.financialData?.totalCash || 0,
  
         fiftyTwoWeekHigh: (quote.fiftyTwoWeekHigh || 0) * factor,
         fiftyTwoWeekLow: (quote.fiftyTwoWeekLow || 0) * factor,
         fiftyDayAverage: (quote.fiftyDayAverage || 0) * factor,
         twoHundredDayAverage: (quote.twoHundredDayAverage || 0) * factor,
         
         // Institutional Form 4 Data
         insiderTransactions: summary?.insiderTransactions?.transactions || [],
         netSharePurchaseActivity: summary?.netSharePurchaseActivity || null,
         
         historicalPrices,
         intradayPrices,
         mediumTermPrices
      });

    } catch (apiError: any) {
      console.error("Yahoo API Query Error:", apiError);
      return NextResponse.json({ error: 'Asset metrics temporarily unavailable' }, { status: 500 });
    }

  } catch (error: any) {
    console.error("Quote Route Fatal Error:", error);
    return NextResponse.json({ error: 'Internal Route Execution Error' }, { status: 500 });
  }
}
