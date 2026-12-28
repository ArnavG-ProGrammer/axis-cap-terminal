/** Levered beta by sector, used only when the data source has none. */
export function getSectorDefaultBeta(sector: string, industry: string): number {
  const s = (sector || "").toLowerCase();
  const i = (industry || "").toLowerCase();
  if (s.includes("technology") || s.includes("software") || s.includes("internet")) return 1.15;
  if (s.includes("consumer defensive") || s.includes("staples")) return 0.6;
  if (s.includes("utilities")) return 0.5;
  if (s.includes("energy") || s.includes("materials") || s.includes("mining")) return 1.05;
  if (s.includes("real estate") || s.includes("reit")) return 0.8;
  if (s.includes("healthcare") || s.includes("pharma")) return 1.0;
  if (s.includes("financial") || i.includes("bank") || i.includes("insurance")) return 1.0;
  if (i.includes("auto")) return 1.3;
  return 1.0;
}
