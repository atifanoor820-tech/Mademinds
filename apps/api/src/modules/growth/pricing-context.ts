/**
 * What a shopper pays per item: the store's own price, or a wholesale price list, in the currency of the
 * shopper's market. The catalogue, the cart and the checkout all use this, so they always agree.
 */
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "../../db";
import { customers, priceListItems, priceLists, type stores, type workspaces } from "../../db/schema";
import { findCustomerSession } from "../storefront/customer-session";
import type { CryptoService } from "../../common/crypto.service";

type Store = typeof stores.$inferSelect;
type Workspace = typeof workspaces.$inferSelect;

/** Header the storefront sends when a customer is signed in. */
export const customerTokenOf = (headers: unknown) => header(headers, "x-customer-token");
function header(headers: unknown, name: string) {
  return String((headers as Record<string, unknown> | undefined)?.[name] || "").trim();
}

const cleanText = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
/** Added to every public request that needs prices. */
export const PricingQuery = z.object({
  marketId: z.preprocess(cleanText, z.string().max(40).optional()),
  countryCode: z.preprocess(cleanText, z.string().length(2).toUpperCase().optional().catch(undefined)),
});
export type PricingQueryInput = z.infer<typeof PricingQuery>;

/** Amounts are stored as value x 100 everywhere, so only currencies with two decimals are offered. */
export const MARKET_CURRENCIES = [
  "PKR", "INR", "AED", "SAR", "QAR", "USD", "GBP", "EUR", "CAD", "AUD", "NZD", "SGD", "MYR", "TRY", "ZAR", "EGP", "BDT", "LKR", "NPR", "CHF",
  "SEK", "NOK", "DKK", "PLN", "CZK", "RON", "HKD", "CNY", "THB", "PHP", "MXN", "BRL", "ILS", "NGN", "KES", "GHS", "MAD",
] as const;
export const ROUNDINGS = ["none", "whole", "99", "95"] as const;

export type Market = {
  id: string;
  name: string;
  currency: string;
  /** Empty = the shopper can pick it anywhere. Otherwise only orders to these countries get its prices. */
  countries: string[];
  /** How much of the market's currency one unit of the store's currency is. */
  rate: number;
  /** Price change for this market in percent, on top of the rate. */
  adjustPercent: number;
  rounding: (typeof ROUNDINGS)[number];
};
export type MarketSettings = { autoDetect: boolean; items: Market[] };

export function readMarkets(settings: unknown): MarketSettings {
  const raw = (settings as any)?.markets;
  const items = Array.isArray(raw?.items) ? raw.items : [];
  return {
    autoDetect: raw?.autoDetect === true,
    items: items
      .filter((m: any) => m && typeof m.id === "string" && (MARKET_CURRENCIES as readonly string[]).includes(m.currency) && Number(m.rate) > 0)
      .map((m: any) => ({
        id: m.id,
        name: String(m.name || m.currency),
        currency: m.currency,
        countries: Array.isArray(m.countries) ? m.countries.map((c: unknown) => String(c).toUpperCase()) : [],
        rate: Number(m.rate),
        adjustPercent: Number(m.adjustPercent) || 0,
        rounding: (ROUNDINGS as readonly string[]).includes(m.rounding) ? m.rounding : "none",
      })),
  };
}

/**
 * The market for a visitor or an order. Null = the store's own currency and prices.
 * While browsing, the shopper's own choice wins. For an order (`shipping`), the delivery country does, so nobody
 * gets another country's prices by switching the menu.
 */
export function resolveMarket(markets: MarketSettings, query: PricingQueryInput, shipping = false): Market | null {
  const country = query.countryCode?.toUpperCase();
  const picked = query.marketId ? markets.items.find((m) => m.id === query.marketId) || null : undefined;
  const local = country ? markets.items.find((m) => m.countries.includes(country)) || null : null;
  if (!shipping) return picked !== undefined ? picked : markets.autoDetect ? local : null;
  if (local) return local;
  return picked && (!picked.countries.length || !country) ? picked : null;
}

function roundPrice(minor: number, rounding: Market["rounding"]): number {
  if (rounding === "none" || minor < 100) return Math.round(minor);
  if (rounding === "whole") return Math.round(minor / 100) * 100;
  const ending = Number(rounding);
  return Math.max(ending, Math.round((minor - ending) / 100) * 100 + ending);
}

export type PriceListRule = { productId: string; variantId: string | null; minQuantity: number; priceMinor: number };
export type PriceList = { id: string; name: string; percentOff: number; minOrderMinor: number; items: PriceListRule[] };

export type PricingContext = {
  baseCurrency: string;
  currency: string;
  /** 1 baseCurrency = rate currency. */
  rate: number;
  market: Market | null;
  priceList: PriceList | null;
  accountCustomerId: string | null;
  accountId: string | null;
};

export const basePricing = (baseCurrency: string): PricingContext => ({
  baseCurrency,
  currency: baseCurrency,
  rate: 1,
  market: null,
  priceList: null,
  accountCustomerId: null,
  accountId: null,
});

/** Fees, fixed discounts, thresholds and costs: the exchange rate only. */
export const convertAmount = (p: PricingContext, minor: number) => (p.rate === 1 ? Math.round(minor) : Math.round(minor * p.rate));
/** Item prices: the exchange rate plus the market's own price change and rounding. */
export const convertPrice = (p: PricingContext, minor: number) =>
  p.market && minor > 0 ? roundPrice(minor * p.rate * (1 + p.market.adjustPercent / 100), p.market.rounding) : Math.round(minor);
/** An amount in the shopper's currency back in the store's currency. */
export const toBaseAmount = (p: Pick<PricingContext, "rate">, minor: number) => (p.rate === 1 ? minor : Math.round(minor / p.rate));

/** The store's price for one item under the shopper's price list. */
export function listPrice(list: PriceList, line: { productId: string | null; variantId?: string | null; unitPriceMinor: number }, variantQty: number, productQty: number): number {
  let best: PriceListRule | null = null;
  for (const rule of list.items) {
    if (rule.productId !== line.productId || (rule.variantId && rule.variantId !== line.variantId)) continue;
    if (rule.minQuantity > (rule.variantId ? variantQty : productQty)) continue;
    // A price for this exact variant beats one for the whole product; then the biggest quantity step reached.
    const rank = (r: PriceListRule) => (r.variantId ? 1e9 : 0) + r.minQuantity;
    if (!best || rank(rule) > rank(best)) best = rule;
  }
  if (best) return best.priceMinor;
  return Math.round(line.unitPriceMinor * (1 - list.percentOff / 100));
}

type PricedLine = { productId: string | null; variantId?: string | null; quantity: number; unitPriceMinor: number };

/** Replaces the catalogue price on each line with what this shopper pays, in their currency. */
export function priceLines<T extends PricedLine>(p: PricingContext, lines: T[]): T[] {
  const list = p.priceList && priceListApplies(p.priceList, lines) ? p.priceList : null;
  const perProduct = new Map<string, number>();
  for (const l of lines) if (l.productId) perProduct.set(l.productId, (perProduct.get(l.productId) || 0) + l.quantity);
  return lines.map((l) => ({
    ...l,
    unitPriceMinor: convertPrice(p, list ? listPrice(list, l, l.quantity, perProduct.get(l.productId || "") || l.quantity) : l.unitPriceMinor),
  }));
}

/** Wholesale prices can need a minimum order, measured in the store's normal prices. */
export function priceListApplies(list: PriceList, lines: PricedLine[]): boolean {
  return !list.minOrderMinor || lines.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0) >= list.minOrderMinor;
}

async function loadPriceList(tx: AppDb, storeId: string, customerId: string): Promise<PriceList | null> {
  const [row] = await tx
    .select({ list: priceLists })
    .from(customers)
    .innerJoin(priceLists, and(eq(priceLists.groupId, customers.groupId), eq(priceLists.storeId, storeId), eq(priceLists.isActive, true)))
    .where(and(eq(customers.id, customerId), eq(customers.storeId, storeId), eq(customers.isBlocked, false)))
    .orderBy(priceLists.createdAt)
    .limit(1);
  if (!row) return null;
  const items = await tx.select().from(priceListItems).where(eq(priceListItems.priceListId, row.list.id));
  return { id: row.list.id, name: row.list.name, percentOff: Number(row.list.percentOff), minOrderMinor: row.list.minOrderMinor, items };
}

export async function loadPricing(
  tx: AppDb,
  params: { store: Store; workspace: Workspace; query?: PricingQueryInput; shipping?: boolean; customerToken?: string; crypto?: CryptoService },
): Promise<PricingContext> {
  const { store, workspace } = params;
  const baseCurrency = store.currencyCode || workspace.defaultCurrency;
  const found = resolveMarket(readMarkets(store.settings), params.query || {}, params.shipping);
  const account = params.customerToken && params.crypto ? await findCustomerSession(tx, params.crypto, store.id, params.customerToken) : null;
  return {
    baseCurrency,
    currency: found?.currency || baseCurrency,
    // A market in the store's own currency can still have its own price change.
    rate: found && found.currency !== baseCurrency ? found.rate : 1,
    market: found,
    accountCustomerId: account?.customerId || null,
    accountId: account?.id || null,
    priceList: account?.customerId ? await loadPriceList(tx, store.id, account.customerId) : null,
  };
}

/** The visitor's country as the hosting edge reports it. No IP address is kept or sent anywhere. */
export function visitorCountry(headers: unknown): string | undefined {
  const code = (header(headers, "cf-ipcountry") || header(headers, "x-vercel-ip-country")).toUpperCase();
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : undefined;
}
