import type { Metadata } from "next";
import ContactLink from "@/components/ContactLink";
import { PublicPage, Section } from "@/components/PublicPage";

export const metadata: Metadata = { title: "Privacy | AxisCap", alternates: { canonical: "/privacy" } };

export default function PrivacyPolicy() {
  return (
    <PublicPage title="Privacy" intro="Last updated December 2026">
      <Section title="What is stored">
        <p>If you make an account, AxisCap stores the name and email address you sign up with, and a profile picture if your sign-in provider shares one. It also stores the holdings and transactions you enter. The demo works without an account and stores nothing about you.</p>
        <p>AxisCap never asks for a broker login, bank details or card details.</p>
      </Section>
      <Section title="Who can see it">
        <p>Database rules stop other users from reading your holdings and transactions. The administrator, Arnav Goyal, can see account details, holdings and transactions in order to run the service. Your data is not sold.</p>
      </Section>
      <Section title="Companies that handle data for AxisCap">
        <ul className="list-disc pl-5 space-y-2">
          <li>Supabase stores accounts, holdings and transactions.</li>
          <li>Vercel hosts the site and counts page views without cookies.</li>
          <li>Google Gemini writes the AI summary on stock pages. It receives the symbol and market figures, not who you are or what you hold.</li>
          <li>Resend delivers messages you send through the Support button.</li>
          <li>TradingView supplies some charts and widgets, which load from its own servers.</li>
        </ul>
      </Section>
      <Section title="Cookies and browser storage">
        <p>AxisCap keeps your sign-in and a few settings, such as your currency, in your browser. It sets no advertising or analytics cookies. TradingView widgets may set their own.</p>
      </Section>
      <Section title="Seeing or deleting your data">
        <p>Settings has a button that deletes your holdings, transactions and chat history. To get a copy of your data or delete your login, <ContactLink />.</p>
      </Section>
    </PublicPage>
  );
}
