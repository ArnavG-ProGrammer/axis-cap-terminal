import type { Metadata } from "next";
import ContactLink from "@/components/ContactLink";
import { PublicPage, Section } from "@/components/PublicPage";
import { TERMS } from "@/lib/terms";

export const metadata: Metadata = { title: "Terms | AxisCap", alternates: { canonical: "/terms" } };

export default function TermsOfService() {
  return (
    <PublicPage title="Terms" intro="Last updated December 2026">
      {TERMS.map((t) => <Section key={t.title} title={t.title}><p>{t.text}</p></Section>)}
      <p>For questions, <ContactLink />.</p>
    </PublicPage>
  );
}
