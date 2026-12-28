import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Only pages that open without an account belong here.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/demo", "/about", "/privacy", "/terms"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
