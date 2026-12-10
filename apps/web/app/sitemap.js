import { headers } from "next/headers";
import { PUBLIC_PAGES } from "../lib/siteInfo";

// Platform sitemap.xml for Google Search Console (merchant domains get their own, see middleware.js).
export default async function sitemap() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") || "https").split(",")[0].trim();
  const base = `${proto}://${host}`;
  return PUBLIC_PAGES.map((path) => ({
    url: `${base}${path === "/" ? "" : path}`,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
