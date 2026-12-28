import { NextResponse } from 'next/server';
import { sendAdminEmail } from '@/lib/sendAdminEmail';

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = text(body?.email, 200);
    const subject = text(body?.subject, 150).replace(/[\r\n]+/g, ' ') || 'General inquiry';
    const message = text(body?.message, 5000);

    if (!message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'A valid email address and a message are needed' }, { status: 400 });
    }

    const sent = await sendAdminEmail(`Support: ${subject}`, `From: ${email}\n\n${message}`, email);
    if (!sent) return NextResponse.json({ error: 'The message could not be sent' }, { status: 503 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Support API Error:', error);
    return NextResponse.json({ error: 'The message could not be sent' }, { status: 500 });
  }
}
