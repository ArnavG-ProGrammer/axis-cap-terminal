import type { Metadata } from "next";
import Demo from "./Demo";

export const metadata: Metadata = {
  title: "Demo: one full company valuation | AxisCap",
  description: "Open a complete valuation of Reliance Industries, see every number behind it and change the assumptions. No account needed.",
  alternates: { canonical: "/demo" },
};

export default function DemoPage() {
  return <Demo />;
}
