import { PLAN_REGIONS, PlanId } from "./plan-prices";

/** "enterprise" is not sold on the site: the platform team gives it to workspaces with a custom deal. */
export type SaasPlanCode = PlanId | "enterprise";
export type BillingCycle = "monthly" | "yearly";
export type BillingPaymentMethod = "card" | "bank_transfer";

/** Stored and shown as "no limit". Fits a Postgres integer. */
export const UNLIMITED = 1_000_000_000;
export const isUnlimited = (n: number) => Number(n) >= UNLIMITED;

export interface SaasPlanLimits {
  maxStores: number;
  maxMembers: number;
  maxMonthlyOrders: number;
}

/** Everything a plan allows besides stores, team and orders. Numbers are "how many you can have" in the whole workspace. */
export interface PlanEntitlements {
  maxProducts: number;
  maxVariantsPerProduct: number;
  maxCollections: number;
  maxLocations: number;
  maxContacts: number;
  maxPages: number;
  maxActiveCoupons: number;
  maxAutomaticDiscounts: number;
  maxGateways: number;
  maxShippingZones: number;
  maxCouriers: number;
  maxCurrencies: number;
  maxLanguages: number;
  maxPriceLists: number;
  maxCustomerGroups: number;
  /** Workflows on top of one message per order event, which every plan has. */
  maxExtraAutomations: number;
  maxCartReminders: number;
  giftCards: boolean;
  bulkGiftCards: boolean;
  codAdvance: boolean;
  bundles: boolean;
  bundleBuilder: boolean;
  reviewPhotos: boolean;
  productQuestions: boolean;
  geoPricing: boolean;
  rtl: boolean;
  offerTesting: boolean;
  scheduledExports: boolean;
  serverTracking: boolean;
}

export interface SaasPlanDefinition {
  code: SaasPlanCode;
  name: string;
  tagline: string;
  recommended?: boolean;
  limits: SaasPlanLimits;
  entitlements: PlanEntitlements;
  features: string[];
  featureFlags: {
    manufacturingEnabled: boolean;
    codSettlementsEnabled: boolean;
    pixelEventsEnabled: boolean;
    pluginsEnabled: boolean;
  };
}

const FLAGS = { manufacturingEnabled: false, codSettlementsEnabled: true, pixelEventsEnabled: true, pluginsEnabled: true };

/** Same limits as the comparison table on /pricing (apps/web/components/pricing/pricingCopy.js). */
const LAUNCH: PlanEntitlements = {
  maxProducts: 100,
  maxVariantsPerProduct: 50,
  maxCollections: 20,
  maxLocations: 1,
  maxContacts: 2000,
  maxPages: 10,
  maxActiveCoupons: 20,
  maxAutomaticDiscounts: 2,
  maxGateways: 1,
  maxShippingZones: 5,
  maxCouriers: 1,
  maxCurrencies: 1,
  maxLanguages: 1,
  maxPriceLists: 0,
  maxCustomerGroups: 0,
  maxExtraAutomations: 0,
  maxCartReminders: 1,
  giftCards: false,
  bulkGiftCards: false,
  codAdvance: false,
  bundles: false,
  bundleBuilder: false,
  reviewPhotos: false,
  productQuestions: false,
  geoPricing: false,
  rtl: false,
  offerTesting: false,
  scheduledExports: false,
  serverTracking: false,
};

const GROWTH: PlanEntitlements = {
  ...LAUNCH,
  maxProducts: 500,
  maxVariantsPerProduct: 100,
  maxCollections: 100,
  maxLocations: 3,
  maxContacts: 10000,
  maxPages: 30,
  maxActiveCoupons: UNLIMITED,
  maxAutomaticDiscounts: 10,
  maxGateways: 3,
  maxShippingZones: UNLIMITED,
  maxCouriers: 3,
  maxCurrencies: 3,
  maxLanguages: 2,
  maxPriceLists: 1,
  maxCustomerGroups: 1,
  maxExtraAutomations: 5,
  maxCartReminders: 3,
  giftCards: true,
  codAdvance: true,
  bundles: true,
  reviewPhotos: true,
};

/** Nothing is switched off and nothing runs out. Also used for workspaces that joined before these plans. */
export const FULL_ENTITLEMENTS: PlanEntitlements = {
  maxProducts: UNLIMITED,
  maxVariantsPerProduct: UNLIMITED,
  maxCollections: UNLIMITED,
  maxLocations: UNLIMITED,
  maxContacts: UNLIMITED,
  maxPages: UNLIMITED,
  maxActiveCoupons: UNLIMITED,
  maxAutomaticDiscounts: UNLIMITED,
  maxGateways: UNLIMITED,
  maxShippingZones: UNLIMITED,
  maxCouriers: UNLIMITED,
  maxCurrencies: UNLIMITED,
  maxLanguages: UNLIMITED,
  maxPriceLists: UNLIMITED,
  maxCustomerGroups: UNLIMITED,
  maxExtraAutomations: UNLIMITED,
  maxCartReminders: UNLIMITED,
  giftCards: true,
  bulkGiftCards: true,
  codAdvance: true,
  bundles: true,
  bundleBuilder: true,
  reviewPhotos: true,
  productQuestions: true,
  geoPricing: true,
  rtl: true,
  offerTesting: true,
  scheduledExports: true,
  serverTracking: true,
};

export const SAAS_PLANS: Record<SaasPlanCode, SaasPlanDefinition> = {
  launch: {
    code: "launch",
    name: "Launch",
    tagline: "For new brands with up to about 100 designs.",
    limits: { maxStores: 2, maxMembers: 2, maxMonthlyOrders: 300 },
    entitlements: LAUNCH,
    features: ["100 products", "300 orders a month (soft limit)", "2 staff users", "1 payment gateway + COD", "1 abandoned cart reminder"],
    featureFlags: FLAGS,
  },
  growth: {
    code: "growth",
    name: "Growth",
    tagline: "For growing brands with a small team.",
    recommended: true,
    limits: { maxStores: 5, maxMembers: 5, maxMonthlyOrders: 1500 },
    entitlements: GROWTH,
    features: ["500 products", "1,500 orders a month (soft limit)", "5 staff users", "3 currencies and 2 languages", "Bundles, gift cards, photo reviews, COD advance", "3-step abandoned cart flow"],
    featureFlags: FLAGS,
  },
  scale: {
    code: "scale",
    name: "Scale",
    tagline: "For established brands with high volume.",
    limits: { maxStores: 25, maxMembers: 15, maxMonthlyOrders: UNLIMITED },
    entitlements: { ...FULL_ENTITLEMENTS, maxVariantsPerProduct: 200, maxLocations: 10 },
    features: ["Unlimited products (fair use 2,000+)", "Unlimited orders", "15 staff users", "Unlimited currencies with geo-pricing, unlimited languages, Arabic RTL", "Bundle builder, product Q&A, wholesale price lists", "Offer testing, server-side tracking, scheduled exports"],
    featureFlags: { ...FLAGS, manufacturingEnabled: true },
  },
  enterprise: {
    code: "enterprise",
    name: "Enterprise",
    tagline: "Custom limits agreed with the MadeMinds team.",
    limits: { maxStores: 999, maxMembers: 999, maxMonthlyOrders: UNLIMITED },
    entitlements: FULL_ENTITLEMENTS,
    features: ["Custom limits", "Every feature", "Custom invoicing"],
    featureFlags: { ...FLAGS, manufacturingEnabled: true },
  },
};

/** The plans a merchant can buy, in order. */
export const SAAS_PLAN_LIST: SaasPlanDefinition[] = [SAAS_PLANS.launch, SAAS_PLANS.growth, SAAS_PLANS.scale];

/** "starter" is the old code of the entry plan, still stored on workspaces that joined before these plans. */
const normalizePlanCode = (code?: string | null) => {
  const raw = String(code || "").trim().toLowerCase();
  return raw === "" || raw === "starter" ? "launch" : raw;
};
const hasPlan = (code: string): code is SaasPlanCode => Object.prototype.hasOwnProperty.call(SAAS_PLANS, code);

export function isValidSaasPlanCode(code: string): boolean {
  return Boolean(String(code || "").trim()) && hasPlan(normalizePlanCode(code));
}

export function getSaasPlan(code?: string | null): SaasPlanDefinition {
  const normalized = normalizePlanCode(code);
  return hasPlan(normalized) ? SAAS_PLANS[normalized] : SAAS_PLANS.launch;
}

/**
 * What a workspace may use: its plan, plus the add-ons and exceptions saved on the subscription.
 * `grandfathered` is set for workspaces that existed before these limits, until they take a new plan.
 */
export function resolveEntitlements(planCode?: string | null, overrides?: Record<string, unknown> | null): PlanEntitlements {
  if (overrides?.grandfathered === true) return FULL_ENTITLEMENTS;
  const out = { ...getSaasPlan(planCode).entitlements } as unknown as Record<string, number | boolean>;
  for (const [key, value] of Object.entries(overrides || {})) {
    if (typeof out[key] === "boolean" && typeof value === "boolean") out[key] = value;
    if (typeof out[key] === "number" && typeof value === "number" && value >= 0) out[key] = Math.floor(value);
  }
  return out as unknown as PlanEntitlements;
}

/** Monthly fee in US dollars (minor units), for platform revenue totals. */
export function planMonthlyUsdMinor(planCode?: string | null): number {
  const code = getSaasPlan(planCode).code;
  return code === "enterprise" ? 0 : PLAN_REGIONS.US.plans[code].monthly * 100;
}

export function computeNextPeriodEnd(fromDate: Date, cycle: BillingCycle = "monthly"): Date {
  const base = new Date(fromDate.getTime());
  const days = cycle === "yearly" ? 365 : 30;
  base.setUTCDate(base.getUTCDate() + days);
  return base;
}

export type QuotaMetricStatus = "ok" | "warning" | "grace_overage" | "blocked";

export interface QuotaMetricEvaluation {
  used: number;
  limit: number;
  remaining: number;
  percentUsed: number;
  status: QuotaMetricStatus;
  message: string | null;
}

export function evaluateQuotaMetric(
  label: string,
  used: number,
  limit: number,
  options: { softOverage?: boolean } = {},
): QuotaMetricEvaluation {
  const safeUsed = Math.max(0, Math.floor(Number(used || 0)));
  const safeLimit = Math.max(1, Math.floor(Number(limit || 1)));
  const percentUsed = Math.min(999, Math.round((safeUsed / safeLimit) * 100));
  const remaining = Math.max(0, safeLimit - safeUsed);

  if (safeUsed >= safeLimit) {
    if (options.softOverage) {
      return {
        used: safeUsed,
        limit: safeLimit,
        remaining: 0,
        percentUsed,
        status: "grace_overage",
        message: `${label} usage (${safeUsed.toLocaleString()} / ${safeLimit.toLocaleString()}) has exceeded your plan quota. Orders continue seamlessly during grace period — please upgrade soon.`,
      };
    }
    return {
      used: safeUsed,
      limit: safeLimit,
      remaining: 0,
      percentUsed,
      status: "blocked",
      message: `${label} limit reached (${safeUsed.toLocaleString()} / ${safeLimit.toLocaleString()}). Upgrade your plan to add more.`,
    };
  }

  if (percentUsed >= 80) {
    return {
      used: safeUsed,
      limit: safeLimit,
      remaining,
      percentUsed,
      status: "warning",
      message: `${label} is at ${percentUsed}% of your plan limit (${remaining.toLocaleString()} remaining).`,
    };
  }

  return {
    used: safeUsed,
    limit: safeLimit,
    remaining,
    percentUsed,
    status: "ok",
    message: null,
  };
}

export function generateInvoiceNumber(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const suffix = `${Date.now().toString(36).slice(-4)}${Math.floor(1000 + Math.random() * 9000)}`.toUpperCase();
  return `INV-${year}${month}-${suffix}`;
}
