import { NextResponse } from "next/server";

const RESERVED_PREFIXES = [
  "/api",
  "/_next",
  "/favicon",
  "/brand-mark",
  "/login",
  "/signup",
  "/workspace",
  "/admin",
  "/dashboard",
  "/orders",
  "/products",
  "/categories",
  "/inventory",
  "/customers",
  "/finances",
  "/shipping",
  "/couriers",
  "/courier-ops",
  "/analytics",
  "/events",
  "/plugins",
  "/settings",
  "/platform",
  "/calculator",
  "/pay",
  "/track",
  "/returns",
  "/invite",
  "/collections",
  "/reviews",
  "/gift-cards",
  "/abandoned-carts",
  "/email-campaigns",
  "/wishlists",
  "/wholesale",
  "/markets",
  "/report-exports",
  "/metafields",
  "/discounts",
  "/online-store",
  "/sales-channels",
  "/email-templates",
  "/docs",
  "/developer-docs",
];

// ---------------------------------------------------------------------------
// Custom domains & store subdomains
//   shop.brand.com/            -> /store/shop.brand.com        (verified custom domain)
//   shop.brand.com/products/x  -> /store/shop.brand.com/products/x
//   nikey.<ROOT_DOMAIN>/       -> /store/nikey                  (free store subdomain)
// The platform's own hosts (dashboard, marketing site) are never rewritten.
// ---------------------------------------------------------------------------
const hostList = (raw) =>
  String(raw || "")
    .split(",")
    .map((h) => h.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:].*$/, ""))
    .filter(Boolean);

const PLATFORM_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
  ...hostList(process.env.NEXT_PUBLIC_APP_URL),
  ...hostList(process.env.PLATFORM_HOSTS),
]);
// Store subdomains: <slug>.<root>. "localhost" lets you test with nikey.localhost:3000.
// Falls back to the platform's own domain so mademinds.site / www.mademinds.site never get
// treated as a merchant's custom domain when the env var is missing on the deployment.
const ROOT_DOMAINS = ["localhost", ...hostList(process.env.STORE_ROOT_DOMAIN || "mademinds.site")];
const RESERVED_SUBDOMAINS = new Set(["www", "app", "admin", "api", "dashboard"]);
// Paths that stay global on every host (tracking, returns, payment links, assets).
const PASS_THROUGH = [/^\/api\//, /^\/_next\//, /^\/store\//, /^\/theme-runtime\//, /^\/store-code\//, /^\/(track|returns|pay|payment)(\/|$)/, /\.[a-z0-9]{2,5}$/i];

function requestHost(request) {
  const raw = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  return raw.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

function storeKeyForHost(host) {
  if (!host || PLATFORM_HOSTS.has(host) || host.endsWith(".vercel.app")) return null;
  for (const root of ROOT_DOMAINS) {
    if (host === root || host === `www.${root}`) return null;
    if (host.endsWith(`.${root}`)) {
      const sub = host.slice(0, -(root.length + 1));
      if (!sub || sub.includes(".") || RESERVED_SUBDOMAINS.has(sub)) return null;
      return sub;
    }
  }
  return host; // a merchant's own domain
}

export async function middleware(request) {
  const storeKey = storeKeyForHost(requestHost(request));
  if (!storeKey) return NextResponse.next();

  const { pathname } = request.nextUrl;
  // Each store has its own robots.txt and sitemap.xml; every other file is shared.
  const storeFile = pathname === "/robots.txt" || pathname === "/sitemap.xml";
  if (!storeFile && PASS_THROUGH.some((rx) => rx.test(pathname))) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/store/${encodeURIComponent(storeKey)}${pathname === "/" ? "" : pathname}`;
  // Storefront links drop the /store/<key> prefix on its own domain.
  const headers = new Headers(request.headers);
  headers.set("x-store-base", "");
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  // Vercel services don't support the Edge runtime, so run middleware on Node.js (stable in Next 15.5).
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
