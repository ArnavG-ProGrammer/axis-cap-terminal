import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Per-address limits for the routes that cost money or send email.
 * The counter lives in memory, so each server instance counts separately. It slows
 * casual abuse down. It is not a substitute for a shared store such as Redis.
 */
const LIMITS: Record<string, { max: number; windowMs: number }> = {
  '/api/ai-analysis': { max: 10, windowMs: 15 * 60 * 1000 },
  '/api/support': { max: 5, windowMs: 60 * 60 * 1000 },
  '/api/optimize-portfolio': { max: 20, windowMs: 15 * 60 * 1000 },
};

const hits = new Map<string, { count: number; start: number }>();

export function proxy(req: NextRequest) {
  const limit = LIMITS[req.nextUrl.pathname];
  if (!limit || req.method !== 'POST') return NextResponse.next();

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const key = `${req.nextUrl.pathname}|${ip}`;
  const now = Date.now();

  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v.start > 60 * 60 * 1000) hits.delete(k);
  }

  const record = hits.get(key);
  if (!record || now - record.start > limit.windowMs) {
    hits.set(key, { count: 1, start: now });
    return NextResponse.next();
  }
  record.count++;
  if (record.count <= limit.max) return NextResponse.next();

  const retry = Math.ceil((record.start + limit.windowMs - now) / 1000);
  return NextResponse.json(
    { error: 'Too many requests. Please try again later.' },
    { status: 429, headers: { 'Retry-After': String(retry) } }
  );
}

export const config = { matcher: ['/api/:path*'] };
