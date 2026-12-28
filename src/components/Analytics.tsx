"use client";

import { Analytics as VercelAnalytics } from "@vercel/analytics/next";

/** Cookie-free page-view counts. Switch them on in Vercel: Project > Analytics. */
export default function Analytics() {
  return <VercelAnalytics />;
}
