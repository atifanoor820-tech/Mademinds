import { headers } from "next/headers";

// Platform robots.txt (merchant domains get their own, see middleware.js). Marketing pages are open;
// the dashboard and checkout screens stay out of search results.
export default async function robots() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") || "https").split(",")[0].trim();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/workspace", "/workspaces", "/dashboard", "/admin", "/platform", "/login", "/signup", "/invite", "/pay/", "/payment/"],
    },
    sitemap: host ? `${proto}://${host}/sitemap.xml` : undefined,
  };
}
