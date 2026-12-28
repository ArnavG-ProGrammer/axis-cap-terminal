import { NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';
import Parser from 'rss-parser';

import { cachedYahooFetch } from '@/lib/yahoo/cache';
import { CACHE_CONFIG } from '@/lib/yahoo/config';
import { cleanSymbol } from '@/lib/api/symbols';

export const dynamic = 'force-dynamic';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
const parser = new Parser<object, { 'media:content'?: { $?: { url?: string } }; 'media:thumbnail'?: { $?: { url?: string } } }>({
  timeout: 4000,
  customFields: { item: ['media:content', 'media:thumbnail'] },
});

const RSS_FEEDS = [
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=^GSPC,^DJI,^IXIC',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL,MSFT,NVDA,GOOGL,AMZN,META',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=JPM,BAC,WFC,GS,MS,C',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=XOM,CVX,SHEL,TTE,BP',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=BTC-USD,ETH-USD,SOL-USD',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F,CL=F,SI=F',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=TSLA,F,GM,TM,HMC',
  'https://feeds.finance.yahoo.com/rss/2.0/headline?s=LLY,JNJ,UNH,MRK,ABBV',
  'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664',
  'https://www.investing.com/rss/news_25.rss',
  'https://www.investing.com/rss/news_287.rss',
];

interface Article {
  title: string;
  publisher: string;
  link: string;
  publishedAt: string;
  thumbnail: string | null;
  relatedTickers: string[];
  type: string;
  description: string;
}

const MAX_ARTICLES = 200;

/** News about one ticker. */
async function tickerNews(symbol: string): Promise<Article[]> {
  const result = await cachedYahooFetch(`news:${symbol}`, () => yahooFinance.search(symbol, { newsCount: 30, quotesCount: 0 }), CACHE_CONFIG.TTL_NEWS);
  return (result.news ?? []).map((a) => ({
    title: a.title ?? '',
    publisher: a.publisher ?? 'Yahoo Finance',
    link: a.link ?? '',
    publishedAt: a.providerPublishTime ? new Date(a.providerPublishTime).toISOString() : '',
    thumbnail: a.thumbnail?.resolutions?.[0]?.url ?? null,
    relatedTickers: a.relatedTickers ?? [symbol],
    type: a.type ?? 'STORY',
    description: '',
  }));
}

/** One general feed, cached so that a busy dashboard does not reload it every minute. */
async function feedNews(url: string): Promise<Article[]> {
  return cachedYahooFetch(`rss:${url}`, async () => {
    const feed = await parser.parseURL(url);
    return feed.items.map((item) => ({
      title: item.title ?? '',
      publisher: feed.title ?? 'Market news',
      link: item.link ?? '',
      publishedAt: item.isoDate ?? '',
      thumbnail: item['media:content']?.$?.url ?? item['media:thumbnail']?.$?.url ?? null,
      relatedTickers: [],
      type: 'STORY',
      description: (item.contentSnippet ?? '').slice(0, 400),
    }));
  }, CACHE_CONFIG.TTL_NEWS);
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get('q');
  const symbol = cleanSymbol(raw);
  if (raw && !symbol) return NextResponse.json({ news: [] });

  // A company page gets news about that company only. Everything else gets the general feeds.
  const loads = await Promise.allSettled(symbol ? [tickerNews(symbol)] : RSS_FEEDS.map(feedNews));
  const unique = new Map<string, Article>();
  for (const load of loads) {
    if (load.status === 'rejected') { console.warn('News source failed:', load.reason?.message ?? load.reason); continue; }
    for (const a of load.value) if (a.title && a.publishedAt && /^https?:\/\//.test(a.link) && !unique.has(a.title)) unique.set(a.title, a);
  }
  const news = [...unique.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, MAX_ARTICLES);
  return NextResponse.json({ news });
}
