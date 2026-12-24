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

/** Cart value from which every option-picking shopper in this zone can get free delivery; 0 = always free, null = never. */
function zoneFreeFrom(zone: ZoneLike): number | null {
  const found = (zone.rates || [])
    // Rates tied to a weight or an upper cart value may not be there for the cart in question.
    .filter((r) => r?.name && r.type !== "weight" && r.maxValue == null)
    .map((r) => {
      const min = r.type === "subtotal" ? Math.max(0, Number(r.minValue || 0)) : 0;
      if (!Number(r.priceMinor || 0)) return min;
      return Number(r.freeAboveMinor || 0) > 0 ? Math.max(min, Number(r.freeAboveMinor)) : null;
    })
    .filter((n): n is number => n !== null);
  return found.length ? Math.min(...found) : null;
}

/**
 * What the store can say about delivery before the address is known: from which cart value it is free in the whole
 * country (0 = nothing to promise), and the cities the merchant typed into the zones.
 */
export function deliveryHints(zones: ZoneLike[], flat: { feeMinor: number; freeFromMinor: number }, countryCode?: string | null) {
  const active = zones.filter((z) => z.isActive).sort((a, b) => a.position - b.position);
  if (!active.length) return { freeFromMinor: flat.feeMinor > 0 ? Math.max(0, flat.freeFromMinor) : 0, areas: [] };
  const country = normalizeCountry(countryCode);
  const base = active.map((zone) => ({ zone, score: zoneSpecificity(zone, country, "") })).filter((x) => x.score >= 0).sort((a, b) => b.score - a.score)[0]?.zone;
  const byCity = active.filter((z) => z.cities?.length && (!z.countries?.length || z.countries.map(normalizeCountry).includes(country)));
  const froms = [...(base ? [base] : []), ...byCity].map(zoneFreeFrom);
  return {
    freeFromMinor: froms.length && froms.every((n) => n !== null) ? Math.max(...(froms as number[])) : 0,
    areas: active.map((z) => ({ countries: (z.countries || []).map(normalizeCountry), cities: (z.cities || []).slice(0, 400) })),
  };
}
