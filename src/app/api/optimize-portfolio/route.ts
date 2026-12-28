import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';

import { cachedYahooFetch } from '@/lib/yahoo/cache';
import { CACHE_CONFIG } from '@/lib/yahoo/config';
import { alignedReturns, covariance, inverseVolatilityWeights, portfolioVolatility, MIN_DAYS, type PriceSeries } from '@/lib/portfolio/inverseVol';

export const dynamic = 'force-dynamic';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });
const MAX_ASSETS = 20;

/** Body: { assets: [{ symbol, weight }] }, where weight is the current share of the portfolio. */
export async function POST(req: Request) {
  try {
    const { assets } = await req.json();
    if (!Array.isArray(assets) || assets.length < 2) {
      return NextResponse.json({ error: 'Add at least two holdings first.' }, { status: 400 });
    }
    if (assets.length > MAX_ASSETS) {
      return NextResponse.json({ error: `This works for up to ${MAX_ASSETS} holdings at a time.` }, { status: 400 });
    }
    if (!assets.every((a) => typeof a?.symbol === 'string' && /^[A-Za-z0-9=.\-^]{1,20}$/.test(a.symbol) && Number.isFinite(a.weight))) {
      return NextResponse.json({ error: 'Invalid holdings.' }, { status: 400 });
    }

    const from = new Date();
    from.setFullYear(from.getFullYear() - 1);
    const series: PriceSeries[] = await Promise.all(
      assets.map(async ({ symbol }: { symbol: string }) => {
        const rows = await cachedYahooFetch(
          `closes1y:${symbol}`,
          () => yahooFinance.historical(symbol, { period1: from, period2: new Date(), interval: '1d' }),
          CACHE_CONFIG.TTL_PROFILE
        ).catch(() => []);
        const closes: Record<string, number> = {};
        for (const row of rows ?? []) {
          if (row.date && row.close > 0) closes[new Date(row.date).toISOString().slice(0, 10)] = row.adjClose || row.close;
        }
        return { symbol, closes };
      })
    );

    const missing = series.filter((s) => Object.keys(s.closes).length < MIN_DAYS).map((s) => s.symbol);
    if (missing.length) {
      return NextResponse.json({ error: `Not enough price history for ${missing.join(', ')}.` }, { status: 422 });
    }

    const returns = alignedReturns(series);
    if (returns[0].length < MIN_DAYS) {
      return NextResponse.json({ error: 'These holdings share too few trading days to compare.' }, { status: 422 });
    }
    const cov = covariance(returns);
    const target = inverseVolatilityWeights(cov);
    const total = assets.reduce((sum: number, a: { weight: number }) => sum + a.weight, 0) || 1;
    const current = assets.map((a: { weight: number }) => a.weight / total);

    return NextResponse.json({
      days: returns[0].length,
      currentVolatility: portfolioVolatility(current, cov),
      targetVolatility: portfolioVolatility(target, cov),
      allocations: series.map((s, i) => ({ symbol: s.symbol, volatility: Math.sqrt(cov[i][i]), currentWeight: current[i], targetWeight: target[i] })),
    });
  } catch (error) {
    console.error('Optimiser error:', error);
    return NextResponse.json({ error: 'The comparison could not be run. Please try again.' }, { status: 500 });
  }
}
