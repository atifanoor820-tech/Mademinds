/*
 * MadeMinds plan prices per market, plus the rules that pick a visitor's market.
 * Used on the server only (app/api/pricing), so each visitor is sent just their own market's prices.
 *
 * To change a price, edit REGIONS. Every amount is in whole units of the market's currency.
 *   setup  = one-time setup fee      monthly = fee per month
 *   annual = setup + 12 months, sold for the price of 10 months' fees
 */
export const PLAN_IDS = ["launch", "growth", "scale"];
export const DEFAULT_REGION = "US";

const plan = (setup, monthly, annual) => ({ setup, monthly, annual });

const GULF_PLANS = { launch: plan(499, 59, 1089), growth: plan(999, 109, 2089), scale: plan(1999, 224, 4239) };

export const REGIONS = {
  PK: { currency: "PKR", symbol: "Rs ", locale: "en-IN", plans: { launch: plan(14990, 2499, 39990), growth: plan(29990, 3499, 64990), scale: plan(49990, 5999, 109990) } },
  IN: { currency: "INR", symbol: "₹", locale: "en-IN", plans: { launch: plan(5499, 899, 14489), growth: plan(10999, 1299, 23989), scale: plan(17999, 1999, 37989) } },
  AE: { currency: "AED", symbol: "AED ", locale: "en-US", plans: GULF_PLANS },
  SA: { currency: "SAR", symbol: "SAR ", locale: "en-US", plans: GULF_PLANS },
  EU: { currency: "EUR", symbol: "€", locale: "en-US", plans: { launch: plan(199, 19, 389), growth: plan(399, 39, 789), scale: plan(749, 74, 1489) } },
  GB: { currency: "GBP", symbol: "£", locale: "en-US", plans: { launch: plan(174, 17, 344), growth: plan(349, 34, 689), scale: plan(649, 64, 1289) } },
  US: { currency: "USD", symbol: "$", locale: "en-US", plans: { launch: plan(249, 24, 489), growth: plan(499, 49, 989), scale: plan(999, 99, 1989) } },
  CA: { currency: "CAD", symbol: "CAD ", locale: "en-US", plans: { launch: plan(324, 29, 614), growth: plan(649, 59, 1239), scale: plan(1249, 119, 2439) } },
  AU: { currency: "AUD", symbol: "AUD ", locale: "en-US", plans: { launch: plan(349, 34, 689), growth: plan(699, 69, 1389), scale: plan(1349, 134, 2689) } },
};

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

// EU and EEA members plus the European countries that are sold to in euros.
const EUROPE = new Set(
  "AD AL AT BA BE BG CH CY CZ DE DK EE ES EU FI FO FR GR HR HU IE IS IT LI LT LU LV MC ME MK MT NL NO PL PT RO RS SE SI SK SM VA XK".split(" "),
);
// Gulf countries without their own price list see the UAE one.
const GULF = new Set(["KW", "QA", "BH", "OM"]);
const UK = new Set(["GG", "JE", "IM", "GI"]);

export function cleanCountry(raw) {
  const code = String(raw || "").trim().toUpperCase();
  // XX and T1 are Cloudflare's "unknown" and "Tor".
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : "";
}

export function regionForCountry(country) {
  const code = cleanCountry(country);
  if (Object.hasOwn(REGIONS, code)) return code;
  if (GULF.has(code)) return "AE";
  if (UK.has(code)) return "GB";
  if (EUROPE.has(code)) return "EU";
  return DEFAULT_REGION;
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
      // 50% of the setup fee to start; the rest plus the first month at launch.
      monthlyStart: money(half(setup)),
      monthlyLaunch: money(setup - half(setup) + monthly),
      annualStart: money(half(annual)),
      annualLaunch: money(annual - half(annual)),
    };
  }
  return {
    country: cleanCountry(country),
    region,
    currency: market.currency,
    localPayments: region === "PK",
    plans,
    addons: ADDONS.map((a) => ({ id: a.id, per: a.per || "", from: Boolean(a.from), price: money(addonAmount(a, region)) })),
  };
}
