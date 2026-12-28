import { NextResponse } from 'next/server';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { cleanSymbol } from '@/lib/api/symbols';

const apiKey = process.env.GEMINI_API_KEY;
// Google retires models often. Set GEMINI_MODEL to switch without a code change.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function POST(req: Request) {
  try {
    if (!apiKey) {
      return NextResponse.json({ error: 'Gemini API not configured' }, { status: 500 });
    }

    const body = await req.json();
    
    // Strict Input Sanitization
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Malformed payload' }, { status: 400 });
    }
    
    const ticker = cleanSymbol(body.ticker);
    if (!ticker) {
      return NextResponse.json({ error: 'Invalid ticker symbol' }, { status: 400 });
    }
    
    // Ensure critical numerical fields are actually numbers and not absurdly large
    const sanitizeNumber = (val: any) => typeof val === 'number' && isFinite(val) && val < 1e15 && val > -1e15 ? val : 0;

    const { 
      price: rawPrice, pe: rawPe, marketCap: rawMarketCap, high52: rawHigh52, low52: rawLow52, 
      revenueGrowth: rawRev, beta: rawBeta, operatingMargins: rawOp, debtToEquity: rawDebt, 
      volume: rawVol, bookValue: rawBook, eps: rawEps, forwardPE: rawFpe, profitMargins: rawProf, 
      pegRatio: rawPeg, freeCashflow: rawFcf, dcfIntrinsic: rawDcf 
    } = body;

    // Both go into the prompt, so only known shapes are let through.
    const currency = /^[A-Z]{3}$/.test(body.currency) ? body.currency : '';
    const quoteType = ['EQUITY', 'ETF', 'MUTUALFUND', 'INDEX', 'FUTURE', 'CRYPTOCURRENCY', 'CURRENCY'].includes(body.quoteType) ? body.quoteType : 'EQUITY';

    const price = sanitizeNumber(rawPrice);
    const pe = sanitizeNumber(rawPe);
    const marketCap = sanitizeNumber(rawMarketCap);
    const high52 = sanitizeNumber(rawHigh52);
    const low52 = sanitizeNumber(rawLow52);
    const revenueGrowth = sanitizeNumber(rawRev);
    const beta = sanitizeNumber(rawBeta);
    const operatingMargins = sanitizeNumber(rawOp);
    const debtToEquity = sanitizeNumber(rawDebt);
    const volume = sanitizeNumber(rawVol);
    const bookValue = sanitizeNumber(rawBook);
    const eps = sanitizeNumber(rawEps);
    const forwardPE = sanitizeNumber(rawFpe);
    const profitMargins = sanitizeNumber(rawProf);
    const pegRatio = sanitizeNumber(rawPeg);
    const freeCashflow = sanitizeNumber(rawFcf);
    const dcfIntrinsic = sanitizeNumber(rawDcf);

    const isCrypto = quoteType === 'CRYPTOCURRENCY';
    const isForex = quoteType === 'CURRENCY';

    // Calculate position within 52W range for context
    const range52 = (high52 && low52 && high52 > low52) ? ((price - low52) / (high52 - low52) * 100) : 50;
    const fcfYield = (freeCashflow && marketCap > 0) ? ((freeCashflow / marketCap) * 100) : null;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: MODEL,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            summary: { type: SchemaType.STRING, description: "4-5 plain sentences describing what the supplied figures show. Must cite specific numbers from the data provided." },
            volatility: { type: SchemaType.STRING, description: "How much the price has moved, judged from beta and the 52-week range. One of: LOW, MEDIUM, HIGH" },
            revenue_trend: { type: SchemaType.STRING, description: "Reported revenue growth only. One of: SHRINKING, FLAT, GROWING, NOT REPORTED" },
            key_metric: { type: SchemaType.STRING, description: "The one supplied figure that says most about the company, and why. Do not compare with sector or peer figures, which are not supplied" },
            check_next: { type: SchemaType.STRING, description: "One sentence naming what the data cannot show and a reader should check next" }
          },
          required: ["summary", "volatility", "revenue_trend", "key_metric", "check_next"]
        }
      }
    });

    // Build comprehensive data context
    let dataBlock = `
    ASSET: ${ticker} (${quoteType})
    PRICE: ${currency} ${price}
    52-WEEK RANGE: ${currency} ${low52} — ${high52} (Currently at ${range52.toFixed(1)}% of range)
    MARKET CAP: ${marketCap ? (marketCap / 1e9).toFixed(2) + 'B ' + currency : 'N/A'}
    DAILY VOLUME: ${volume ? (volume / 1e6).toFixed(2) + 'M' : 'N/A'}
    `;

    if (!isCrypto && !isForex) {
      dataBlock += `
      EPS (TTM): ${eps || 'N/A'}
      P/E (TTM): ${pe ? pe.toFixed(2) + 'x' : 'N/A'}
      FORWARD P/E: ${forwardPE ? forwardPE.toFixed(2) + 'x' : 'N/A'}
      PEG RATIO: ${pegRatio || 'N/A'}
      BOOK VALUE: ${currency} ${bookValue || 'N/A'}
      BETA: ${beta || 'N/A'}
      REVENUE GROWTH: ${(revenueGrowth * 100).toFixed(2)}%
      OPERATING MARGIN: ${(operatingMargins * 100).toFixed(2)}%
      NET MARGIN: ${(profitMargins * 100).toFixed(2)}%
      DEBT/EQUITY: ${debtToEquity || 'N/A'}
      FCF YIELD: ${fcfYield ? fcfYield.toFixed(2) + '%' : 'N/A'}
      DCF INTRINSIC VALUE: ${dcfIntrinsic ? currency + ' ' + dcfIntrinsic.toFixed(2) : 'N/A'}
      `;
    }

    const promptText = `
    You summarise market data for students. Use only the figures below.

    ${dataBlock}

    RULES:
    1. Cite at least 3 specific numbers from the data above, and no number that is not above.
    2. Never recommend buying, selling or holding, and never predict the price.
    3. If a figure is N/A, say it is missing. Do not estimate it.
    4. If the DCF estimate and the price are far apart, say that the model's assumptions may be wrong.
    5. Name one strength and one weakness visible in the data. Write in plain English.
    `;

    const result = await model.generateContent(promptText);
    const textResponse = result.response.text();
    
    const parsed = JSON.parse(textResponse);
    return NextResponse.json(parsed);

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    return NextResponse.json({ error: 'AI temporarily unavailable' }, { status: 500 });
  }
}
