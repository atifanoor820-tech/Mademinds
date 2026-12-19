import { NextResponse } from "next/server";
import { countryFromRequest, quoteForCountry } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Plan prices for the visitor's market. ?tz= is the browser time zone, used only when the host sends no country.
export async function GET(request) {
  const params = new URL(request.url).searchParams;
  // Local preview of another market: /pricing?country=SA. Ignored in production.
  const preview = process.env.NODE_ENV !== "production" ? params.get("country") : "";
  const country = preview || countryFromRequest(request.headers, params.get("tz"));
  return NextResponse.json(quoteForCountry(country), {
    // The answer depends on who asks, so no shared cache may keep it.
    headers: { "cache-control": "private, no-store" },
  });
}
