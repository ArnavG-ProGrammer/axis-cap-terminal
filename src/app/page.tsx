"use client";

import Link from "next/link";
import PublicHeader from "@/components/PublicHeader";
import { useAuth } from "@/lib/AuthContext";

const FEATURES = [
  { title: "Valuation that fits the company", text: "Cash flow for most companies, book value and return on equity for banks, dividends for property trusts. You see which model ran and why." },
  { title: "Assumptions you can move", text: "Growth, discount rate and long-run rate all have sliders. A grid shows how far the answer shifts when one of them is wrong." },
  { title: "Backtests with costs", text: "Test a simple trading rule against buying and holding, with Indian and US fees and slippage taken out." },
  { title: "Portfolio record", text: "Type in or import your holdings to see their value, daily move and concentration in one currency." },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="min-h-screen bg-black text-white">
      <PublicHeader />
      <main>
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-14">
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight leading-[1.05] max-w-3xl">See what a share price is assuming.</h1>
          <p className="text-lg text-gray-300 mt-6 max-w-2xl leading-relaxed">
            AxisCap values Indian and US companies and shows every number behind the answer. It is free.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link href="/demo" className="bg-[#34d74a] text-black font-semibold px-6 py-3 rounded-lg hover:bg-[#2bc43f]">Try a valuation, no account</Link>
            <Link href={isAuthenticated ? "/dashboard" : "/login"} className="border border-[#333] text-white font-semibold px-6 py-3 rounded-lg hover:border-gray-500">
              {isAuthenticated ? "Open your dashboard" : "Create a free account"}
            </Link>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <Link href="/demo" className="block rounded-xl border border-[#262626] overflow-hidden hover:border-gray-500">
            {/* A real capture of the demo page. Replace it whenever that page changes. */}
            <img src="/demo-reliance.png" width={1280} height={800} alt="AxisCap valuation of Reliance Industries, with the estimate per share, assumption sliders and the inputs used" className="w-full h-auto" />
          </Link>
        </section>

        <section className="border-t border-[#262626]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid sm:grid-cols-2 gap-x-12 gap-y-10">
            {FEATURES.map((f) => (
              <div key={f.title}>
                <h2 className="text-xl font-semibold">{f.title}</h2>
                <p className="text-gray-300 mt-2 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#262626]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 text-sm text-gray-400 flex flex-wrap gap-x-6 gap-y-2 justify-between">
          <p>Built by Arnav Goyal in New Delhi. For learning, not investment advice.</p>
          <nav className="flex gap-5">
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
