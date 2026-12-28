import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage, Section } from "@/components/PublicPage";

export const metadata: Metadata = { title: "About | AxisCap", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <PublicPage title="About AxisCap">
      <p>
        AxisCap is a free research tool built by Arnav Goyal, a student in New Delhi. It values Indian and US companies, tests simple trading rules and keeps a record of a portfolio.
      </p>
      <Section title="How it values a company">
        <p>Most companies get a ten-year discounted cash flow. Banks and insurers get a residual income model, which starts from book value. Property trusts and high-payout utilities are valued on dividends. Companies without steady cash flow are valued from revenue, which is the least reliable of the four.</p>
        <p>Each page lists the inputs, the assumptions and the warnings. <Link href="/demo" className="underline hover:text-white">The demo</Link> shows a complete example.</p>
      </Section>
      <Section title="What it cannot do">
        <p>Company figures come from Yahoo Finance, can be late or wrong, and are not checked against filings. Interest rates and risk premiums are fixed assumptions that are updated by hand. AxisCap does not connect to brokers, place trades or give advice.</p>
      </Section>
    </PublicPage>
  );
}
