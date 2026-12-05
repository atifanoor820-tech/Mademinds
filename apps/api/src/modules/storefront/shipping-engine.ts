/**
 * Phase 14 — shipping zones & rates engine (pure, no DB).
 *
 * A store may define zones. Each zone targets countries and/or cities and holds
 * rates. For a destination the most specific active zone wins:
 *   city match (2) > country match (1) > "rest of world" (0), then lowest position.
 * If a store has no active zones it falls back to its flat delivery fee.
 */
import type { ShippingRate } from "../../db/schema/storefront-accounts";

export interface ZoneLike {
  id: string;
  name: string;
  countries: string[];
  cities: string[];
  rates: ShippingRate[];
  isActive: boolean;
  position: number;
}

export interface ShippingContext {
  countryCode?: string | null;
  city?: string | null;
  subtotalMinor: number;
  weightGrams?: number;
}

export interface ShippingOption {
  id: string;
  name: string;
  priceMinor: number;
  etaLabel: string;
  codAvailable: boolean;
  isFree: boolean;
}

export type ShippingQuote =
  | { configured: false }
  | { configured: true; zone: { id: string; name: string } | null; options: ShippingOption[] };

export function normalizeCity(raw?: string | null): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function normalizeCountry(raw?: string | null): string {
  return String(raw || "").trim().toUpperCase();
}

function zoneSpecificity(zone: ZoneLike, country: string, city: string): number {
  const countries = (zone.countries || []).map(normalizeCountry).filter(Boolean);
  const cities = (zone.cities || []).map(normalizeCity).filter(Boolean);
  if (countries.length && (!country || !countries.includes(country))) return -1;
  if (cities.length) return city && cities.includes(city) ? 2 : -1;
  return countries.length ? 1 : 0;
}

function rateApplies(rate: ShippingRate, ctx: ShippingContext): boolean {
  if (rate.type === "flat") return true;
  const value = rate.type === "weight" ? Math.max(0, Number(ctx.weightGrams || 0)) : Math.max(0, Number(ctx.subtotalMinor || 0));
  const min = rate.minValue == null ? 0 : Number(rate.minValue);
  const max = rate.maxValue == null ? Infinity : Number(rate.maxValue);
  return value >= min && value <= max;
}

/** Shipping options for one destination, cheapest first. */
export function quoteShipping(zones: ZoneLike[], ctx: ShippingContext): ShippingQuote {
  const active = zones.filter((z) => z.isActive);
  if (!active.length) return { configured: false };

  const country = normalizeCountry(ctx.countryCode);
  const city = normalizeCity(ctx.city);
  let best: ZoneLike | null = null;
  let bestScore = -1;
  for (const zone of [...active].sort((a, b) => a.position - b.position)) {
    const score = zoneSpecificity(zone, country, city);
    if (score > bestScore) {
      best = zone;
      bestScore = score;
    }
  }
  if (!best || bestScore < 0) return { configured: true, zone: null, options: [] };

  const subtotal = Math.max(0, Math.floor(Number(ctx.subtotalMinor || 0)));
  const options = (best.rates || [])
    .filter((r) => r && r.name && rateApplies(r, ctx))
    .map((r) => {
      const free = r.freeAboveMinor != null && Number(r.freeAboveMinor) > 0 && subtotal >= Number(r.freeAboveMinor);
      const priceMinor = free ? 0 : Math.max(0, Math.round(Number(r.priceMinor || 0)));
      return {
        id: r.id,
        name: r.name,
        priceMinor,
        etaLabel: r.etaLabel || "",
        codAvailable: r.codAvailable !== false,
        isFree: priceMinor === 0,
      };
    })
    .sort((a, b) => a.priceMinor - b.priceMinor);

  return { configured: true, zone: { id: best.id, name: best.name }, options };
}

/**
 * Picks the rate for checkout. Returns null when the store has no zones (caller
 * uses the flat fee). Throws a customer-facing message when nothing ships there.
 */
export function pickShippingOption(quote: ShippingQuote, rateId?: string | null): ShippingOption | null {
  if (!quote.configured) return null;
  if (!quote.zone || !quote.options.length) {
    throw new Error("Sorry, we don't deliver to this address yet. Please check the city and country.");
  }
  if (rateId) {
    const chosen = quote.options.find((o) => o.id === rateId);
    if (!chosen) throw new Error("The selected shipping option is not available for this address.");
    return chosen;
  }
  return quote.options[0];
}
