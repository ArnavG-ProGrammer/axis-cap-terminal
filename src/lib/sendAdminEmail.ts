import { Resend } from 'resend';

/** Returns false when the message was not handed to the email service. */
export async function sendAdminEmail(subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) {
    console.warn("RESEND_API_KEY not configured. Skipping admin email:", subject);
    return false;
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  try {
    // Resend reports problems in `error` instead of throwing.
    const { error } = await resend.emails.send({
      from: 'AXIS CAP Terminal <onboarding@resend.dev>',
      to: process.env.ADMIN_EMAIL || 'admin@axiscap.com',
      subject: `[AXIS CAP SYSTEM] ${subject}`,
      text,
      replyTo,
    });
    if (error) console.error("Failed to send admin email:", error);
    return !error;
  } catch (error) {
    console.error("Failed to send admin email:", error);
    return false;
  }
}
