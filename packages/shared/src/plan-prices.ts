/*
 * MadeMinds plan prices per market. This is the only place amounts are written: the public pricing page
 * (apps/web/lib/pricing.js) and the dashboard's billing (API) both read them from here.
 *
 * To change a price, edit PLAN_REGIONS. Every amount is in whole units of the market's currency.
 *   setup  = one-time setup fee      monthly = fee per month
 *   annual = setup + 12 months, sold for the price of 10 months' fees
 */
export const PLAN_IDS = ["launch", "growth", "scale"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export const DEFAULT_PLAN_REGION = "US";

export interface PlanAmounts {
  setup: number;
  monthly: number;
  annual: number;
}
export interface PlanRegion {
  currency: string;
  symbol: string;
  locale: string;
  plans: Record<PlanId, PlanAmounts>;
}

const plan = (setup: number, monthly: number, annual: number): PlanAmounts => ({ setup, monthly, annual });
const GULF_PLANS = { launch: plan(499, 59, 1089), growth: plan(999, 109, 2089), scale: plan(1999, 224, 4239) };

export const PLAN_REGIONS: Record<string, PlanRegion> = {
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

const EUROPE = new Set(
  "AD AL AT BA BE BG CH CY CZ DE DK EE ES EU FI FO FR GR HR HU IE IS IT LI LT LU LV MC ME MK MT NL NO PL PT RO RS SE SI SK SM VA XK".split(" "),
);
/** Gulf countries without their own price list see the UAE one. */
const GULF = new Set(["KW", "QA", "BH", "OM"]);
const UK = new Set(["GG", "JE", "IM", "GI"]);

export function cleanPlanCountry(raw?: string | null): string {
  const code = String(raw || "").trim().toUpperCase();
  // XX and T1 are Cloudflare's "unknown" and "Tor".
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : "";
}

export function planRegionForCountry(country?: string | null): string {
  const code = cleanPlanCountry(country);
  if (Object.prototype.hasOwnProperty.call(PLAN_REGIONS, code)) return code;
  if (GULF.has(code)) return "AE";
  if (UK.has(code)) return "GB";
  if (EUROPE.has(code)) return "EU";
  return DEFAULT_PLAN_REGION;
}

export interface PlanInvoiceQuote {
  region: string;
  currencyCode: string;
  /** One-time setup part, in minor units (already-paid setup is taken off). */
  setupMinor: number;
  /** Fee for the month or the year, in minor units. */
  recurringMinor: number;
  amountMinor: number;
}

/**
 * What a workspace pays when it takes or renews a plan. The setup fee is charged once; moving to a
 * bigger plan only adds the difference between the two setup fees.
 */
export function quotePlanInvoice(params: {
  planCode: PlanId;
  cycle: "monthly" | "yearly";
  region: string;
  setupPaidPlan?: string | null;
}): PlanInvoiceQuote {
  const key = Object.prototype.hasOwnProperty.call(PLAN_REGIONS, params.region) ? params.region : DEFAULT_PLAN_REGION;
  const region = PLAN_REGIONS[key];
  const amounts = region.plans[params.planCode];
  const paid = params.setupPaidPlan && (PLAN_IDS as readonly string[]).includes(params.setupPaidPlan) ? region.plans[params.setupPaidPlan as PlanId].setup : 0;
  const setup = Math.max(0, amounts.setup - paid);
  const recurring = params.cycle === "yearly" ? amounts.annual - amounts.setup : amounts.monthly;
  return {
    region: key,
    currencyCode: region.currency,
    setupMinor: setup * 100,
    recurringMinor: recurring * 100,
    amountMinor: (setup + recurring) * 100,
  };
}
