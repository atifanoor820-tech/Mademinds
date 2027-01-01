/*
 * MadeMinds plan prices as the pricing page shows them. The amounts, and which country sees which
 * market, are in packages/shared/src/plan-prices.ts, so billing in the dashboard charges the same.
 * Used on the server only (app/api/pricing), so each visitor is sent just their own market's prices.
 */
import { DEFAULT_PLAN_REGION, PLAN_IDS, PLAN_REGIONS, cleanPlanCountry, planRegionForCountry } from "@commerce-os/shared";

export { PLAN_IDS };
export const DEFAULT_REGION = DEFAULT_PLAN_REGION;
export const REGIONS = PLAN_REGIONS;
export const cleanCountry = cleanPlanCountry;
export const regionForCountry = planRegionForCountry;

// per: "mo" = monthly, "hr" = hourly, none = one-time. `from` = starting price.
const ADDONS = [
  { id: "staff", per: "mo", PK: 499, IN: 199, GULF: 14, US: 4 },
  { id: "products", per: "mo", PK: 499, IN: 199, GULF: 14, US: 4 },
  { id: "storage", per: "mo", PK: 499, IN: 199, GULF: 14, US: 4 },
  { id: "location", per: "mo", PK: 999, IN: 349, GULF: 24, US: 9 },
  { id: "upload", PK: 2999, IN: 999, GULF: 59, US: 24 },
  { id: "landing", PK: 4999, IN: 1699, GULF: 119, US: 49 },
  { id: "whatsapp", PK: 4999, IN: 1699, GULF: 119, US: 49 },
  { id: "rtl", PK: 9999, IN: 3499, GULF: 199, US: 99 },
  { id: "language", PK: 4999, IN: 1699, GULF: 119, US: 49 },
  { id: "currency", PK: 4999, IN: 1699, GULF: 94, US: 39 },
  { id: "migration", from: true, PK: 9999, IN: 3499, GULF: 239, US: 99 },
  { id: "developer", per: "hr", PK: 2500, IN: 899, GULF: 89, US: 35 },
];

// Markets without their own add-on list follow the US price at this ratio
// (the offer's example: $49 -> €39, £34, CAD 64, AUD 69).
const ADDON_RATIO_FROM_US = { EU: 39 / 49, GB: 34 / 49, CA: 64 / 49, AU: 69 / 49 };

function addonAmount(addon, region) {
  if (region === "AE" || region === "SA") return addon.GULF;
  return addon[region] ?? Math.round(addon.US * ADDON_RATIO_FROM_US[region]);
}

const ZONE_COUNTRY = {
  "Asia/Karachi": "PK",
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Asia/Kuwait": "KW",
  "Asia/Qatar": "QA",
  "Asia/Bahrain": "BH",
  "Asia/Muscat": "OM",
  "Europe/London": "GB",
  "Europe/Belfast": "GB",
  "Europe/Jersey": "GB",
  "Europe/Guernsey": "GB",
  "Europe/Isle_of_Man": "GB",
  "Asia/Nicosia": "CY",
  "Atlantic/Reykjavik": "IS",
  "Atlantic/Canary": "ES",
  "Atlantic/Madeira": "PT",
};
const ZONES_OUTSIDE_EU_PRICES =
  /^Europe\/(Istanbul|Moscow|Minsk|Kiev|Kyiv|Uzhgorod|Zaporozhye|Simferopol|Chisinau|Tiraspol|Kaliningrad|Samara|Saratov|Ulyanovsk|Volgograd|Astrakhan|Kirov)$/;
const CANADA_ZONES =
  /^(Canada\/.+|America\/(Toronto|Vancouver|Montreal|Edmonton|Calgary|Winnipeg|Halifax|St_Johns|Regina|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Yellowknife|Iqaluit|Thunder_Bay|Nipigon|Rainy_River|Swift_Current|Dawson|Dawson_Creek|Fort_Nelson|Inuvik|Rankin_Inlet|Resolute|Cambridge_Bay|Creston|Atikokan|Blanc-Sablon))$/;

/** Backup for servers that get no country header: a rough country from the browser's time zone. */
export function countryForTimezone(zone) {
  const tz = String(zone || "");
  if (Object.hasOwn(ZONE_COUNTRY, tz)) return ZONE_COUNTRY[tz];
  if (tz.startsWith("Australia/")) return "AU";
  if (CANADA_ZONES.test(tz)) return "CA";
  if (tz.startsWith("Europe/") && !ZONES_OUTSIDE_EU_PRICES.test(tz)) return "EU";
  return "";
}

/**
 * The visitor's country. The hosting edge looks up the IP address and passes only the country code on,
 * so no IP is stored here or sent to another service. Cloudflare comes first: when it sits in front of
 * Vercel, Vercel only sees Cloudflare's address.
 */
export function countryFromRequest(headers, timezone) {
  return cleanCountry(headers.get("cf-ipcountry")) || cleanCountry(headers.get("x-vercel-ip-country")) || countryForTimezone(timezone);
}

/** Every plan starts with this many months (or 30 orders, whichever comes first) without the monthly fee. */
export const FREE_MONTHS = 3;

export function formatMoney(amount, { symbol, locale }) {
  return `${symbol}${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount)}`;
}

/** Everything the pricing UI needs for one country, with amounts already formatted. */
export function quoteForCountry(country) {
  const region = regionForCountry(country);
  const market = REGIONS[region];
  const money = (n) => formatMoney(n, market);
  const plans = {};
  for (const id of PLAN_IDS) {
    const { setup, monthly, annual } = market.plans[id];
    const half = (n) => Math.ceil(n / 2);
    const firstYear = setup + monthly * 12;
    plans[id] = {
      setup: money(setup),
      monthly: money(monthly),
      annual: money(annual),
      saving: money(firstYear - annual),
      firstYear: money(firstYear),
      // The most a client can save in the free launch period.
      freeSaving: money(monthly * FREE_MONTHS),
      // 50% of the setup fee to start, the rest when the store goes live. No monthly fee is due at launch.
      monthlyStart: money(half(setup)),
      monthlyLaunch: money(setup - half(setup)),
      annualStart: money(half(annual)),
      annualLaunch: money(annual - half(annual)),
    };
  }
  return {
    country: cleanCountry(country),
    region,
    currency: market.currency,
    localPayments: region === "PK",
    zero: money(0),
    plans,
    addons: ADDONS.map((a) => ({ id: a.id, per: a.per || "", from: Boolean(a.from), price: money(addonAmount(a, region)) })),
  };
}
