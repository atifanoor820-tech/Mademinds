import { NextResponse } from "next/server";
import { cleanCountry, countryFromRequest, quoteForCountry } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Plan prices for one market. ?country= is the visitor's own pick and wins; without it we go by their location.
// ?tz= is the browser time zone, used only when the host sends no country.
export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const country = cleanCountry(params.get("country")) || countryFromRequest(request.headers, params.get("tz"));
  return NextResponse.json(quoteForCountry(country), {
    // The answer depends on who asks, so no shared cache may keep it.
    headers: { "cache-control": "private, no-store" },
  });
}
