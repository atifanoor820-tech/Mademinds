/**
 * Phase 13 — pure, DB-free business rules for the Shopify-parity features.
 * Everything here is deterministic so it can be unit tested without Postgres.
 */
import { randomBytes } from "node:crypto";

// ---------------------------------------------------------------------------
// Handles / slugs
// ---------------------------------------------------------------------------
export function toHandle(raw: string, fallback = "item"): string {
  const h = String(raw || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return h || fallback;
}

export function normalizeRedirectPath(raw: string): string {
  let p = String(raw || "").trim();
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) {
    try {
      const u = new URL(p);
      p = `${u.pathname}${u.search}`;
    } catch {
      return "";
    }
  }
  if (!p.startsWith("/")) p = `/${p}`;
  const q = p.indexOf("?");
  let path = q >= 0 ? p.slice(0, q) : p;
  const query = q >= 0 ? p.slice(q) : "";
  if (path.length > 1) path = path.replace(/\/+$/, "") || "/";
  return `${path.toLowerCase()}${query}`.slice(0, 500);
}

// ---------------------------------------------------------------------------
// Collections: smart rule matching
// ---------------------------------------------------------------------------
export interface RuleProduct {
  id: string;
  title: string;
  tags: string[];
  brand: string;
  categoryId?: string | null;
  categoryName?: string;
  productType: string;
  priceMinor: number;
  compareAtMinor?: number | null;
  stock: number;
  isNew: boolean;
  isBestseller: boolean;
}

export interface SmartRule {
  field: string;
  operator: string;
  value: string;
}

function textOp(actual: string, operator: string, expected: string): boolean {
  const a = actual.toLowerCase();
  const e = expected.toLowerCase();
  switch (operator) {
    case "equals":
      return a === e;
    case "not_equals":
      return a !== e;
    case "contains":
      return a.includes(e);
    case "not_contains":
      return !a.includes(e);
    case "starts_with":
      return a.startsWith(e);
    case "ends_with":
      return a.endsWith(e);
    default:
      return false;
  }
}

function numOp(actual: number, operator: string, expected: number): boolean {
  if (!Number.isFinite(expected)) return false;
  switch (operator) {
    case "equals":
      return actual === expected;
    case "not_equals":
      return actual !== expected;
    case "greater_than":
      return actual > expected;
    case "less_than":
      return actual < expected;
    default:
      return false;
  }
}

/** Price rules are entered in major units (e.g. 2500 = Rs 2,500) and compared in minor units. */
export function productMatchesRule(p: RuleProduct, rule: SmartRule): boolean {
  const v = String(rule.value ?? "").trim();
  switch (rule.field) {
    case "title":
      return textOp(p.title || "", rule.operator, v);
    case "brand":
      return textOp(p.brand || "", rule.operator, v);
    case "product_type":
      return textOp(p.productType || "", rule.operator, v);
    case "category":
      return (
        textOp(p.categoryName || "", rule.operator, v) ||
        (rule.operator === "equals" && String(p.categoryId || "") === v)
      );
    case "tag": {
      const tags = (p.tags || []).map((t) => String(t).toLowerCase());
      const want = v.toLowerCase();
      if (rule.operator === "not_equals" || rule.operator === "not_contains") {
        return !tags.some((t) => (rule.operator === "not_equals" ? t === want : t.includes(want)));
      }
      return tags.some((t) => textOp(t, rule.operator, want));
    }
    case "price":
      return numOp(p.priceMinor, rule.operator, Math.round(Number(v) * 100));
    case "compare_at_price":
      return numOp(Number(p.compareAtMinor || 0), rule.operator, Math.round(Number(v) * 100));
    case "inventory_stock":
      return numOp(p.stock, rule.operator, Number(v));
    case "is_new":
      return p.isNew === (v === "true");
    case "is_bestseller":
      return p.isBestseller === (v === "true");
    default:
      return false;
  }
}

export function productMatchesSmartCollection(
  p: RuleProduct,
  rules: SmartRule[],
  matchType: string,
): boolean {
  const valid = (rules || []).filter((r) => r && r.field && r.operator);
  if (valid.length === 0) return false;
  return matchType === "any"
    ? valid.some((r) => productMatchesRule(p, r))
    : valid.every((r) => productMatchesRule(p, r));
}

export function sortCollectionProducts<T extends { id: string; title: string; priceMinor: number; createdAt?: Date | string | null; soldCount?: number }>(
  items: T[],
  sortOrder: string,
  manualPositions?: Map<string, number>,
): T[] {
  const list = [...items];
  const time = (d: unknown) => (d ? new Date(d as string).getTime() : 0);
  switch (sortOrder) {
    case "best_selling":
      return list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    case "newest":
      return list.sort((a, b) => time(b.createdAt) - time(a.createdAt));
    case "price_asc":
      return list.sort((a, b) => a.priceMinor - b.priceMinor);
    case "price_desc":
      return list.sort((a, b) => b.priceMinor - a.priceMinor);
    case "title_asc":
      return list.sort((a, b) => a.title.localeCompare(b.title));
    case "title_desc":
      return list.sort((a, b) => b.title.localeCompare(a.title));
    default:
      return list.sort(
        (a, b) => (manualPositions?.get(a.id) ?? 1e9) - (manualPositions?.get(b.id) ?? 1e9),
      );
  }
}

// ---------------------------------------------------------------------------
// Automatic discounts
// ---------------------------------------------------------------------------
export interface CartLine {
  productId: string | null;
  variantId?: string | null;
  quantity: number;
  unitPriceMinor: number;
  collectionIds?: string[];
}

export interface AutomaticDiscountRule {
  id: string;
  title: string;
  discountKind: string; // percentage | fixed | buy_x_get_y | free_shipping
  value: number;
  appliesTo: string; // all | collections | products
  targetIds: string[];
  minSubtotalMinor: number;
  minQuantity: number;
  buyQuantity: number;
  getQuantity: number;
  getDiscountPercent: number;
  maxUsesPerOrder?: number | null;
  combinesWithCoupons: boolean;
  isActive: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
}

export interface AutomaticDiscountResult {
  discountMinor: number;
  freeShipping: boolean;
  combinesWithCoupons: boolean;
  applied: Array<{ id: string; title: string; kind: string; amountMinor: number }>;
}

function lineEligible(line: CartLine, rule: AutomaticDiscountRule): boolean {
  if (rule.appliesTo === "products") {
    return Boolean(line.productId && rule.targetIds.includes(line.productId));
  }
  if (rule.appliesTo === "collections") {
    return (line.collectionIds || []).some((c) => rule.targetIds.includes(c));
  }
  return true;
}

function isLive(rule: AutomaticDiscountRule, now: Date): boolean {
  if (!rule.isActive) return false;
  if (rule.startsAt && new Date(rule.startsAt).getTime() > now.getTime()) return false;
  if (rule.endsAt && new Date(rule.endsAt).getTime() < now.getTime()) return false;
  return true;
}

/** Amount a single rule would take off the cart (0 when it does not qualify). */
export function evaluateAutomaticDiscount(
  rule: AutomaticDiscountRule,
  lines: CartLine[],
  now = new Date(),
): { amountMinor: number; freeShipping: boolean; qualifies: boolean } {
  const none = { amountMinor: 0, freeShipping: false, qualifies: false };
  if (!isLive(rule, now)) return none;

  const eligible = lines.filter((l) => l.quantity > 0 && lineEligible(l, rule));
  const eligibleQty = eligible.reduce((s, l) => s + l.quantity, 0);
  const eligibleSubtotal = eligible.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0);
  if (eligibleQty === 0) return none;
  if (rule.minQuantity > 0 && eligibleQty < rule.minQuantity) return none;
  if (rule.minSubtotalMinor > 0 && eligibleSubtotal < rule.minSubtotalMinor) return none;

  switch (rule.discountKind) {
    case "percentage": {
      const pct = Math.min(100, Math.max(0, Number(rule.value || 0)));
      return { amountMinor: Math.round((eligibleSubtotal * pct) / 100), freeShipping: false, qualifies: true };
    }
    case "fixed":
      return {
        amountMinor: Math.min(eligibleSubtotal, Math.max(0, Number(rule.value || 0))),
        freeShipping: false,
        qualifies: true,
      };
    case "free_shipping":
      return { amountMinor: 0, freeShipping: true, qualifies: true };
    case "buy_x_get_y": {
      const buy = Math.max(1, Number(rule.buyQuantity || 0));
      const get = Math.max(1, Number(rule.getQuantity || 0));
      const pct = Math.min(100, Math.max(0, Number(rule.getDiscountPercent ?? 100)));
      let sets = Math.floor(eligibleQty / (buy + get));
      if (rule.maxUsesPerOrder && rule.maxUsesPerOrder > 0) sets = Math.min(sets, rule.maxUsesPerOrder);
      if (sets <= 0) return none;
      // Customer-friendly convention (same as Shopify): the cheapest eligible units are the free ones.
      const unitPrices: number[] = [];
      for (const l of eligible) for (let i = 0; i < l.quantity; i += 1) unitPrices.push(l.unitPriceMinor);
      unitPrices.sort((a, b) => a - b);
      const freeUnits = unitPrices.slice(0, sets * get);
      const amount = Math.round(freeUnits.reduce((s, p) => s + p, 0) * (pct / 100));
      return { amountMinor: amount, freeShipping: false, qualifies: true };
    }
    default:
      return none;
  }
}

/**
 * Applies the single best-value monetary automatic discount, plus free shipping
 * if any free-shipping rule qualifies (they combine, as on Shopify).
 */
export function computeAutomaticDiscounts(
  rules: AutomaticDiscountRule[],
  lines: CartLine[],
  now = new Date(),
): AutomaticDiscountResult {
  const subtotal = lines.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0);
  let best: { rule: AutomaticDiscountRule; amount: number } | null = null;
  let shippingRule: AutomaticDiscountRule | null = null;

  for (const rule of rules) {
    const res = evaluateAutomaticDiscount(rule, lines, now);
    if (!res.qualifies) continue;
    if (res.freeShipping) {
      if (!shippingRule) shippingRule = rule;
      continue;
    }
    if (res.amountMinor > 0 && (!best || res.amountMinor > best.amount)) {
      best = { rule, amount: res.amountMinor };
    }
  }

  const applied: AutomaticDiscountResult["applied"] = [];
  let discountMinor = 0;
  if (best) {
    discountMinor = Math.min(subtotal, best.amount);
    applied.push({ id: best.rule.id, title: best.rule.title, kind: best.rule.discountKind, amountMinor: discountMinor });
  }
  if (shippingRule) {
    applied.push({ id: shippingRule.id, title: shippingRule.title, kind: "free_shipping", amountMinor: 0 });
  }
  return {
    discountMinor,
    freeShipping: Boolean(shippingRule),
    combinesWithCoupons: best ? best.rule.combinesWithCoupons : true,
    applied,
  };
}

// ---------------------------------------------------------------------------
// Gift cards
// ---------------------------------------------------------------------------
const GIFT_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I confusion

export function generateGiftCardCode(): string {
  const bytes = randomBytes(16);
  let out = "";
  for (let i = 0; i < 16; i += 1) out += GIFT_ALPHABET[bytes[i] % GIFT_ALPHABET.length];
  return out.match(/.{4}/g)!.join("-");
}

export function normalizeGiftCardCode(raw: string): string {
  const clean = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return clean.match(/.{1,4}/g)?.join("-") || "";
}

export function maskGiftCardCode(code: string): string {
  const last = String(code || "").replace(/[^A-Z0-9]/gi, "").slice(-4);
  return `••••-••••-••••-${last}`;
}

export interface GiftCardCandidate {
  id: string;
  code: string;
  balanceMinor: number;
  status: string;
  expiresAt?: Date | null;
  currencyCode: string;
}

export function giftCardUsableReason(card: GiftCardCandidate, currencyCode: string, now = new Date()): string | null {
  if (card.status !== "active") return "This gift card is disabled.";
  if (card.expiresAt && new Date(card.expiresAt).getTime() < now.getTime()) return "This gift card has expired.";
  if (Number(card.balanceMinor) <= 0) return "This gift card has no remaining balance.";
  if (currencyCode && card.currencyCode && card.currencyCode !== currencyCode) {
    return `This gift card is in ${card.currencyCode} and cannot be used for a ${currencyCode} order.`;
  }
  return null;
}

/** Draws down gift cards in the given order until the amount due is covered. */
export function allocateGiftCards(
  cards: GiftCardCandidate[],
  amountDueMinor: number,
): { appliedMinor: number; allocations: Array<{ id: string; code: string; amountMinor: number; balanceAfterMinor: number }> } {
  let remaining = Math.max(0, Math.floor(amountDueMinor));
  const allocations: Array<{ id: string; code: string; amountMinor: number; balanceAfterMinor: number }> = [];
  for (const c of cards) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, Math.max(0, Number(c.balanceMinor)));
    if (take <= 0) continue;
    allocations.push({ id: c.id, code: c.code, amountMinor: take, balanceAfterMinor: Number(c.balanceMinor) - take });
    remaining -= take;
  }
  return { appliedMinor: allocations.reduce((s, a) => s + a.amountMinor, 0), allocations };
}

// ---------------------------------------------------------------------------
// Draft orders
// ---------------------------------------------------------------------------
export function computeDraftTotals(input: {
  items: Array<{ quantity: number; unitPriceMinor: number }>;
  discountType: string;
  discountValue: number;
  shippingMinor: number;
  taxMinor?: number;
}) {
  const subtotalMinor = input.items.reduce(
    (s, i) => s + Math.max(0, Math.floor(i.unitPriceMinor)) * Math.max(0, Math.floor(i.quantity)),
    0,
  );
  let discountMinor = 0;
  if (input.discountType === "percentage") {
    discountMinor = Math.round((subtotalMinor * Math.min(100, Math.max(0, input.discountValue))) / 100);
  } else if (input.discountType === "fixed") {
    discountMinor = Math.max(0, Math.floor(input.discountValue));
  }
  discountMinor = Math.min(subtotalMinor, discountMinor);
  const shippingMinor = Math.max(0, Math.floor(input.shippingMinor || 0));
  const taxMinor = Math.max(0, Math.floor(input.taxMinor || 0));
  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    totalMinor: Math.max(0, subtotalMinor - discountMinor + shippingMinor + taxMinor),
  };
}

// ---------------------------------------------------------------------------
// Metafields
// ---------------------------------------------------------------------------
export const METAFIELD_OWNER_TYPES = ["product", "variant", "collection", "customer", "order"] as const;
export const METAFIELD_VALUE_TYPES = [
  "single_line_text",
  "multi_line_text",
  "number_integer",
  "number_decimal",
  "boolean",
  "date",
  "url",
  "color",
  "json",
  "list.single_line_text",
] as const;

export function coerceMetafieldValue(
  valueType: string,
  raw: unknown,
  validations: Record<string, unknown> = {},
): { ok: true; value: unknown } | { ok: false; error: string } {
  if (raw === null || raw === undefined || raw === "") return { ok: true, value: null };
  const str = typeof raw === "string" ? raw.trim() : raw;
  switch (valueType) {
    case "single_line_text":
    case "multi_line_text": {
      const s = String(str);
      if (valueType === "single_line_text" && s.includes("\n")) return { ok: false, error: "Single-line text cannot contain line breaks." };
      const max = Number(validations.maxLength || 5000);
      if (s.length > max) return { ok: false, error: `Text is longer than ${max} characters.` };
      const choices = Array.isArray(validations.choices) ? (validations.choices as string[]) : null;
      if (choices && choices.length && !choices.includes(s)) return { ok: false, error: `Value must be one of: ${choices.join(", ")}.` };
      return { ok: true, value: s };
    }
    case "number_integer": {
      const n = Number(str);
      if (!Number.isInteger(n)) return { ok: false, error: "Value must be a whole number." };
      if (validations.min !== undefined && n < Number(validations.min)) return { ok: false, error: `Minimum is ${validations.min}.` };
      if (validations.max !== undefined && n > Number(validations.max)) return { ok: false, error: `Maximum is ${validations.max}.` };
      return { ok: true, value: n };
    }
    case "number_decimal": {
      const n = Number(str);
      if (!Number.isFinite(n)) return { ok: false, error: "Value must be a number." };
      if (validations.min !== undefined && n < Number(validations.min)) return { ok: false, error: `Minimum is ${validations.min}.` };
      if (validations.max !== undefined && n > Number(validations.max)) return { ok: false, error: `Maximum is ${validations.max}.` };
      return { ok: true, value: n };
    }
    case "boolean":
      if (typeof str === "boolean") return { ok: true, value: str };
      if (str === "true" || str === "false") return { ok: true, value: str === "true" };
      return { ok: false, error: "Value must be true or false." };
    case "date": {
      const s = String(str);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(s).getTime())) return { ok: false, error: "Date must be YYYY-MM-DD." };
      return { ok: true, value: s };
    }
    case "url": {
      try {
        const u = new URL(String(str));
        if (!/^https?:$/.test(u.protocol)) throw new Error("bad");
        return { ok: true, value: u.toString() };
      } catch {
        return { ok: false, error: "Value must be a valid http(s) URL." };
      }
    }
    case "color": {
      const s = String(str);
      if (!/^#[0-9a-f]{6}$/i.test(s)) return { ok: false, error: "Color must be a hex value like #1a2b3c." };
      return { ok: true, value: s.toLowerCase() };
    }
    case "json": {
      if (typeof str !== "string") return { ok: true, value: str };
      try {
        return { ok: true, value: JSON.parse(str) };
      } catch {
        return { ok: false, error: "Value must be valid JSON." };
      }
    }
    case "list.single_line_text": {
      const arr = Array.isArray(str)
        ? str.map((x) => String(x).trim())
        : String(str)
            .split(/[\n,]/)
            .map((x) => x.trim());
      return { ok: true, value: arr.filter(Boolean).slice(0, 100) };
    }
    default:
      return { ok: false, error: `Unsupported metafield type "${valueType}".` };
  }
}

// ---------------------------------------------------------------------------
// Storefront search & filters
// ---------------------------------------------------------------------------
export interface SearchableProduct {
  id: string;
  title: string;
  slug: string;
  description: string;
  brand: string;
  tags: string[];
  categoryId: string | null;
  productType: string;
  basePriceMinor: number;
  compareAtMinor: number | null;
  createdAt?: Date | string | null;
  isBestseller?: boolean;
  soldCount?: number;
  collectionIds?: string[];
  ratingAverage?: number;
  variants: Array<{ options: Record<string, string>; priceMinor: number; availableStock: number }>;
}

export interface SearchQuery {
  q?: string;
  categoryId?: string;
  collectionId?: string;
  sizes?: string[];
  colors?: string[];
  brands?: string[];
  tags?: string[];
  minPriceMinor?: number;
  maxPriceMinor?: number;
  inStockOnly?: boolean;
  onSale?: boolean;
  sort?: string;
  page?: number;
  pageSize?: number;
}

function optionValues(p: SearchableProduct, names: string[]): string[] {
  const out = new Set<string>();
  for (const v of p.variants) {
    for (const [k, val] of Object.entries(v.options || {})) {
      if (names.includes(k.toLowerCase()) && val) out.add(String(val));
    }
  }
  return [...out];
}

export function productPrice(p: SearchableProduct): number {
  const prices = p.variants.map((v) => Number(v.priceMinor || 0)).filter((n) => n > 0);
  return prices.length ? Math.min(...prices) : Number(p.basePriceMinor || 0);
}

function productStock(p: SearchableProduct): number {
  return p.variants.reduce((s, v) => s + Math.max(0, Number(v.availableStock || 0)), 0);
}

function scoreText(p: SearchableProduct, terms: string[]): number {
  if (terms.length === 0) return 1;
  const title = p.title.toLowerCase();
  const hay = [p.title, p.description, p.brand, p.slug, ...(p.tags || [])].join(" ").toLowerCase();
  let score = 0;
  for (const t of terms) {
    if (!hay.includes(t)) return 0; // every term must match somewhere
    score += title.includes(t) ? 3 : 1;
    if (title.startsWith(t)) score += 2;
  }
  return score;
}

const SIZE_KEYS = ["size", "sizes"];
const COLOR_KEYS = ["color", "colour", "colors"];

export function searchProducts(all: SearchableProduct[], query: SearchQuery) {
  const terms = String(query.q || "")
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .slice(0, 8);
  const lower = (xs?: string[]) => (xs || []).map((x) => x.toLowerCase()).filter(Boolean);
  const wantSizes = lower(query.sizes);
  const wantColors = lower(query.colors);
  const wantBrands = lower(query.brands);
  const wantTags = lower(query.tags);

  // Step 1: text + category/collection scope (facets are computed from this set
  // so shoppers can see every option that still yields results).
  const scoped = all
    .map((p) => ({ p, score: scoreText(p, terms) }))
    .filter(({ p, score }) => {
      if (score === 0) return false;
      if (query.categoryId && p.categoryId !== query.categoryId) return false;
      if (query.collectionId && !(p.collectionIds || []).includes(query.collectionId)) return false;
      return true;
    });

  const filtered = scoped.filter(({ p }) => {
    const price = productPrice(p);
    if (query.minPriceMinor !== undefined && price < query.minPriceMinor) return false;
    if (query.maxPriceMinor !== undefined && price > query.maxPriceMinor) return false;
    if (query.inStockOnly && productStock(p) <= 0) return false;
    if (query.onSale && !(p.compareAtMinor && p.compareAtMinor > price)) return false;
    if (wantBrands.length && !wantBrands.includes(String(p.brand || "").toLowerCase())) return false;
    if (wantTags.length && !lower(p.tags).some((t) => wantTags.includes(t))) return false;
    if (wantSizes.length && !lower(optionValues(p, SIZE_KEYS)).some((s) => wantSizes.includes(s))) return false;
    if (wantColors.length && !lower(optionValues(p, COLOR_KEYS)).some((c) => wantColors.includes(c))) return false;
    return true;
  });

  const time = (d: unknown) => (d ? new Date(d as string).getTime() : 0);
  const sorted = [...filtered].sort((a, b) => {
    switch (query.sort) {
      case "price_asc":
        return productPrice(a.p) - productPrice(b.p);
      case "price_desc":
        return productPrice(b.p) - productPrice(a.p);
      case "newest":
        return time(b.p.createdAt) - time(a.p.createdAt);
      case "best_selling":
        return (b.p.soldCount || 0) - (a.p.soldCount || 0);
      case "rating":
        return (b.p.ratingAverage || 0) - (a.p.ratingAverage || 0);
      case "title_asc":
        return a.p.title.localeCompare(b.p.title);
      default:
        return b.score - a.score || Number(Boolean(b.p.isBestseller)) - Number(Boolean(a.p.isBestseller));
    }
  });

  const count = (values: string[][]) => {
    const m = new Map<string, number>();
    for (const vs of values) for (const v of new Set(vs)) if (v) m.set(v, (m.get(v) || 0) + 1);
    return [...m.entries()].map(([value, n]) => ({ value, count: n })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  };
  const scopedProducts = scoped.map((s) => s.p);
  const prices = scopedProducts.map(productPrice);

  const pageSize = Math.min(100, Math.max(1, Math.floor(query.pageSize || 24)));
  const page = Math.max(1, Math.floor(query.page || 1));
  const start = (page - 1) * pageSize;

  return {
    total: sorted.length,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(sorted.length / pageSize)),
    products: sorted.slice(start, start + pageSize).map((s) => s.p),
    facets: {
      sizes: count(scopedProducts.map((p) => optionValues(p, SIZE_KEYS))),
      colors: count(scopedProducts.map((p) => optionValues(p, COLOR_KEYS))),
      brands: count(scopedProducts.map((p) => (p.brand ? [p.brand] : []))),
      tags: count(scopedProducts.map((p) => p.tags || [])).slice(0, 40),
      price: { minMinor: prices.length ? Math.min(...prices) : 0, maxMinor: prices.length ? Math.max(...prices) : 0 },
      inStockCount: scopedProducts.filter((p) => productStock(p) > 0).length,
    },
  };
}

// ---------------------------------------------------------------------------
// SEO: sitemap & robots
// ---------------------------------------------------------------------------
export function xmlEscape(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemapXml(entries: Array<{ loc: string; lastmod?: Date | string | null; priority?: number }>): string {
  const rows = entries
    .map((e) => {
      const lastmod = e.lastmod ? `<lastmod>${new Date(e.lastmod).toISOString().slice(0, 10)}</lastmod>` : "";
      const pr = e.priority !== undefined ? `<priority>${e.priority.toFixed(1)}</priority>` : "";
      return `  <url><loc>${xmlEscape(e.loc)}</loc>${lastmod}${pr}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>\n`;
}

export function buildRobotsTxt(baseUrl: string, extraRules = "", allowIndexing = true): string {
  const lines = ["User-agent: *"];
  if (!allowIndexing) {
    lines.push("Disallow: /");
  } else {
    lines.push("Disallow: /admin", "Disallow: /checkout", "Disallow: /pay/", "Disallow: /track", "Disallow: /cart", "Allow: /");
  }
  const extra = String(extraRules || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^(user-agent|allow|disallow|crawl-delay):/i.test(l))
    .slice(0, 50);
  if (extra.length) lines.push("", ...extra);
  lines.push("", `Sitemap: ${baseUrl.replace(/\/$/, "")}/sitemap.xml`);
  return `${lines.join("\n")}\n`;
}

// ---------------------------------------------------------------------------
// Sales-channel product feeds (Google Merchant Center, Meta Catalog, TikTok)
// ---------------------------------------------------------------------------
export interface FeedItem {
  id: string;
  itemGroupId: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  additionalImages: string[];
  priceMinor: number;
  salePriceMinor?: number | null;
  currencyCode: string;
  availability: "in stock" | "out of stock";
  brand: string;
  condition: string;
  gtin?: string | null;
  mpn: string;
  googleProductCategory?: string;
  productType?: string;
  color?: string;
  size?: string;
  quantity: number;
}

export function formatFeedPrice(minor: number, currency: string): string {
  return `${(Math.max(0, minor) / 100).toFixed(2)} ${currency}`;
}

export function feedItemIssues(item: FeedItem): string[] {
  const issues: string[] = [];
  if (!item.title) issues.push("Missing title");
  if (!item.description) issues.push("Missing description");
  if (!item.imageLink) issues.push("Missing image");
  if (!(item.priceMinor > 0)) issues.push("Price must be greater than zero");
  if (!item.brand) issues.push("Missing brand");
  if (!item.link) issues.push("Missing product URL");
  return issues;
}

function stripHtml(s: string): string {
  return String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export function buildGoogleFeedXml(store: { name: string; url: string }, items: FeedItem[]): string {
  const body = items
    .map((i) => {
      const parts = [
        `<g:id>${xmlEscape(i.id)}</g:id>`,
        `<g:item_group_id>${xmlEscape(i.itemGroupId)}</g:item_group_id>`,
        `<title>${xmlEscape(i.title.slice(0, 150))}</title>`,
        `<description>${xmlEscape(stripHtml(i.description).slice(0, 5000))}</description>`,
        `<link>${xmlEscape(i.link)}</link>`,
        `<g:image_link>${xmlEscape(i.imageLink)}</g:image_link>`,
        ...i.additionalImages.slice(0, 10).map((u) => `<g:additional_image_link>${xmlEscape(u)}</g:additional_image_link>`),
        `<g:availability>${i.availability}</g:availability>`,
        `<g:price>${formatFeedPrice(i.priceMinor, i.currencyCode)}</g:price>`,
        i.salePriceMinor && i.salePriceMinor < i.priceMinor
          ? `<g:sale_price>${formatFeedPrice(i.salePriceMinor, i.currencyCode)}</g:sale_price>`
          : "",
        `<g:brand>${xmlEscape(i.brand)}</g:brand>`,
        `<g:condition>${xmlEscape(i.condition)}</g:condition>`,
        i.gtin ? `<g:gtin>${xmlEscape(i.gtin)}</g:gtin>` : `<g:identifier_exists>no</g:identifier_exists>`,
        `<g:mpn>${xmlEscape(i.mpn)}</g:mpn>`,
        i.googleProductCategory ? `<g:google_product_category>${xmlEscape(i.googleProductCategory)}</g:google_product_category>` : "",
        i.productType ? `<g:product_type>${xmlEscape(i.productType)}</g:product_type>` : "",
        i.color ? `<g:color>${xmlEscape(i.color)}</g:color>` : "",
        i.size ? `<g:size>${xmlEscape(i.size)}</g:size>` : "",
      ].filter(Boolean);
      return `    <item>\n      ${parts.join("\n      ")}\n    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>${xmlEscape(store.name)}</title>\n    <link>${xmlEscape(store.url)}</link>\n    <description>${xmlEscape(store.name)} product feed</description>\n${body}\n  </channel>\n</rss>\n`;
}

export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  // CSV-injection guard: neutralise leading formula characters.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Meta Commerce Manager and TikTok Catalog both accept this column set. */
export function buildCatalogCsv(items: FeedItem[]): string {
  const header = [
    "id",
    "item_group_id",
    "title",
    "description",
    "availability",
    "condition",
    "price",
    "sale_price",
    "link",
    "image_link",
    "additional_image_link",
    "brand",
    "google_product_category",
    "product_type",
    "color",
    "size",
    "gtin",
    "mpn",
    "quantity_to_sell_on_facebook",
  ];
  const rows = items.map((i) =>
    [
      i.id,
      i.itemGroupId,
      i.title.slice(0, 150),
      stripHtml(i.description).slice(0, 5000),
      i.availability,
      i.condition,
      formatFeedPrice(i.priceMinor, i.currencyCode),
      i.salePriceMinor && i.salePriceMinor < i.priceMinor ? formatFeedPrice(i.salePriceMinor, i.currencyCode) : "",
      i.link,
      i.imageLink,
      i.additionalImages.slice(0, 10).join(","),
      i.brand,
      i.googleProductCategory || "",
      i.productType || "",
      i.color || "",
      i.size || "",
      i.gtin || "",
      i.mpn,
      i.quantity,
    ]
      .map(csvCell)
      .join(","),
  );
  return `${header.join(",")}\n${rows.join("\n")}\n`;
}

// ---------------------------------------------------------------------------
// Transactional email templates
// ---------------------------------------------------------------------------
export function htmlEscape(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * `{{ var }}` is HTML-escaped; `{{{ var }}}` inserts trusted, pre-rendered HTML
 * (only used for values we build ourselves, such as the order line-items table).
 */
export function renderEmailTemplate(template: string, vars: Record<string, unknown>, escape = true): string {
  return String(template || "")
    .replace(/\{\{\{\s*([a-zA-Z0-9_]+)\s*\}\}\}/g, (_, k: string) => String(vars[k] ?? ""))
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k: string) => (escape ? htmlEscape(String(vars[k] ?? "")) : String(vars[k] ?? "")));
}

export function htmlToText(html: string): string {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|tr|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface EmailEventDefinition {
  key: string;
  label: string;
  group: "Orders" | "Shipping" | "Customers" | "Marketing";
  description: string;
  variables: string[];
  defaultSubject: string;
  defaultBody: string;
}

const wrap = (inner: string) =>
  `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1f2430">\n` +
  `<h2 style="margin:0 0 16px">{{store_name}}</h2>\n${inner}\n` +
  `<p style="margin-top:28px;font-size:12px;color:#6b7280">Questions? Reply to this email or contact {{support_email}}.</p>\n</div>`;

export const EMAIL_EVENTS: EmailEventDefinition[] = [
  {
    key: "order_confirmation",
    label: "Order confirmation",
    group: "Orders",
    description: "Sent to the customer right after they place an order.",
    variables: ["customer_name", "order_number", "order_total", "subtotal", "discount", "shipping", "payment_method", "line_items_html", "tracking_url", "store_name", "support_email"],
    defaultSubject: "Order {{order_number}} confirmed",
    defaultBody: wrap(
      `<p>Hi {{customer_name}},</p>\n<p>Thank you for your order! We've received order <strong>{{order_number}}</strong> and are getting it ready.</p>\n{{{line_items_html}}}\n<p>Subtotal: {{subtotal}}<br>Discount: {{discount}}<br>Shipping: {{shipping}}<br><strong>Total: {{order_total}}</strong></p>\n<p>Payment method: {{payment_method}}</p>\n<p><a href="{{tracking_url}}">Track your order</a></p>`,
    ),
  },
  {
    key: "order_cancelled",
    label: "Order cancelled",
    group: "Orders",
    description: "Sent when an order is cancelled.",
    variables: ["customer_name", "order_number", "order_total", "store_name", "support_email"],
    defaultSubject: "Order {{order_number}} has been cancelled",
    defaultBody: wrap(`<p>Hi {{customer_name}},</p>\n<p>Your order <strong>{{order_number}}</strong> ({{order_total}}) has been cancelled. If you already paid, a refund will be processed.</p>`),
  },
  {
    key: "refund_issued",
    label: "Refund issued",
    group: "Orders",
    description: "Sent when a refund is recorded for an order.",
    variables: ["customer_name", "order_number", "refund_amount", "store_name", "support_email"],
    defaultSubject: "Refund for order {{order_number}}",
    defaultBody: wrap(`<p>Hi {{customer_name}},</p>\n<p>We've issued a refund of <strong>{{refund_amount}}</strong> for order {{order_number}}.</p>`),
  },
  {
    key: "draft_order_invoice",
    label: "Draft order invoice",
    group: "Orders",
    description: "Sent when you email an invoice from a draft order.",
    variables: ["customer_name", "draft_number", "order_total", "line_items_html", "invoice_url", "custom_message", "store_name", "support_email"],
    defaultSubject: "Invoice {{draft_number}} from {{store_name}}",
    defaultBody: wrap(
      `<p>Hi {{customer_name}},</p>\n<p>{{custom_message}}</p>\n{{{line_items_html}}}\n<p><strong>Total: {{order_total}}</strong></p>\n<p><a href="{{invoice_url}}" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;border-radius:6px;text-decoration:none">Complete your purchase</a></p>`,
    ),
  },
  {
    key: "order_shipped",
    label: "Shipping confirmation",
    group: "Shipping",
    description: "Sent when an order is booked with a courier.",
    variables: ["customer_name", "order_number", "courier_name", "tracking_number", "tracking_url", "store_name", "support_email"],
    defaultSubject: "Your order {{order_number}} is on the way",
    defaultBody: wrap(`<p>Hi {{customer_name}},</p>\n<p>Good news! Order <strong>{{order_number}}</strong> has shipped with {{courier_name}}.</p>\n<p>Tracking number: <strong>{{tracking_number}}</strong></p>\n<p><a href="{{tracking_url}}">Track your shipment</a></p>`),
  },
  {
    key: "order_delivered",
    label: "Delivered",
    group: "Shipping",
    description: "Sent when an order is marked delivered.",
    variables: ["customer_name", "order_number", "review_url", "store_name", "support_email"],
    defaultSubject: "Order {{order_number}} was delivered",
    defaultBody: wrap(`<p>Hi {{customer_name}},</p>\n<p>Your order <strong>{{order_number}}</strong> has been delivered. We hope you love it!</p>\n<p><a href="{{review_url}}">Leave a review</a></p>`),
  },
  {
    key: "gift_card_issued",
    label: "Gift card issued",
    group: "Customers",
    description: "Sent to the recipient when you issue a gift card.",
    variables: ["recipient_name", "gift_card_code", "gift_card_value", "expires_on", "note", "store_url", "store_name", "support_email"],
    defaultSubject: "You've received a {{gift_card_value}} gift card from {{store_name}}",
    defaultBody: wrap(
      `<p>Hi {{recipient_name}},</p>\n<p>You've received a gift card worth <strong>{{gift_card_value}}</strong>.</p>\n<p style="font-size:20px;letter-spacing:2px;padding:12px;background:#f3f4f6;text-align:center"><strong>{{gift_card_code}}</strong></p>\n<p>{{note}}</p>\n<p>Expires: {{expires_on}}</p>\n<p><a href="{{store_url}}">Start shopping</a></p>`,
    ),
  },
  {
    key: "question_answered",
    label: "Product question answered",
    group: "Customers",
    description: "Sent to a shopper when you answer the question they asked about a product.",
    variables: ["customer_name", "product_title", "product_url", "question", "answer", "store_url", "store_name", "support_email"],
    defaultSubject: "Your question about {{product_title}}",
    defaultBody: wrap(
      `<p>Hi {{customer_name}},</p>\n<p>You asked about <a href="{{product_url}}">{{product_title}}</a>:</p>\n<p style="padding:12px;background:#f3f4f6">{{question}}</p>\n<p><strong>Our answer:</strong> {{answer}}</p>`,
    ),
  },
  {
    key: "back_in_stock",
    label: "Back in stock",
    group: "Customers",
    description: "Sent once to shoppers who asked to hear when a sold-out product is back.",
    variables: ["product_title", "product_url", "product_image", "store_url", "store_name", "support_email"],
    defaultSubject: "{{product_title}} is back in stock",
    defaultBody: wrap(
      `<p>Good news: <strong>{{product_title}}</strong> is back in stock.</p>\n<p><a href="{{product_url}}" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;border-radius:6px;text-decoration:none">See the product</a></p>\n<p style="font-size:12px;color:#6b7280">You asked us to tell you. This is the only message you get about it.</p>`,
    ),
  },
  {
    key: "report_ready",
    label: "Scheduled report",
    group: "Marketing",
    description: "Sent to your team when a scheduled report is ready.",
    variables: ["report_name", "file_name", "rows", "download_url", "link_days", "store_name", "support_email"],
    defaultSubject: "{{report_name}} is ready",
    defaultBody: wrap(
      `<p>Your scheduled report <strong>{{report_name}}</strong> for {{store_name}} is ready ({{rows}} rows).</p>\n<p><a href="{{download_url}}">Download {{file_name}}</a></p>\n<p style="font-size:12px;color:#6b7280">The link works for {{link_days}} days. Anyone who has it can open the file, so do not forward this email.</p>`,
    ),
  },
  {
    key: "customer_password_reset",
    label: "Password reset",
    group: "Customers",
    description: "Sent when a shopper asks to reset their store account password.",
    variables: ["customer_name", "reset_url", "expires_in", "store_name", "support_email"],
    defaultSubject: "Reset your {{store_name}} password",
    defaultBody: wrap(
      `<p>Hi {{customer_name}},</p>
<p>We received a request to reset your password. This link works once and expires in {{expires_in}}.</p>
<p><a href="{{reset_url}}" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;border-radius:6px;text-decoration:none">Choose a new password</a></p>
<p style="font-size:12px;color:#6b7280">Didn't ask for this? You can ignore this email — your password stays the same.</p>`,
    ),
  },
  {
    key: "customer_verify_email",
    label: "Verify email address",
    group: "Customers",
    description: "Sent after a shopper creates an account, to confirm their email.",
    variables: ["customer_name", "verify_url", "store_name", "support_email"],
    defaultSubject: "Confirm your email for {{store_name}}",
    defaultBody: wrap(
      `<p>Hi {{customer_name}},</p>
<p>Welcome! Please confirm this is your email address.</p>
<p><a href="{{verify_url}}" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;border-radius:6px;text-decoration:none">Confirm email</a></p>`,
    ),
  },
  {
    key: "review_request",
    label: "Review request",
    group: "Marketing",
    description: "Asks a customer to review the products they bought.",
    variables: ["customer_name", "order_number", "review_url", "store_name", "support_email"],
    defaultSubject: "How was your order from {{store_name}}?",
    defaultBody: wrap(`<p>Hi {{customer_name}},</p>\n<p>We'd love to hear what you think about your order {{order_number}}.</p>\n<p><a href="{{review_url}}">Write a review</a></p>`),
  },
  {
    key: "abandoned_checkout",
    label: "Abandoned checkout",
    group: "Marketing",
    description: "Reminds a shopper who left items in checkout.",
    variables: ["customer_name", "checkout_url", "store_name", "support_email"],
    defaultSubject: "You left something behind at {{store_name}}",
    defaultBody: wrap(`<p>Hi {{customer_name}},</p>\n<p>Your items are still waiting for you.</p>\n<p><a href="{{checkout_url}}">Complete your order</a></p>`),
  },
];

export function getEmailEvent(key: string): EmailEventDefinition | undefined {
  return EMAIL_EVENTS.find((e) => e.key === key);
}

export function sampleEmailVariables(storeName: string, currency: string): Record<string, string> {
  const m = (n: number) => `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return {
    store_name: storeName,
    support_email: "support@example.com",
    customer_name: "Ayesha Khan",
    recipient_name: "Ayesha Khan",
    reset_url: "https://example.com/account/reset?token=sample",
    verify_url: "https://example.com/account/verify?token=sample",
    expires_in: "1 hour",
    order_number: "ORD-7K2QA-418",
    draft_number: "D1024",
    order_total: m(5450),
    subtotal: m(5200),
    discount: m(250),
    shipping: m(500),
    refund_amount: m(2600),
    payment_method: "Cash on Delivery",
    courier_name: "PostEx",
    tracking_number: "PX123456789",
    tracking_url: "https://example.com/track/ORD-7K2QA-418",
    review_url: "https://example.com/review",
    product_title: "Lawn Suit — Emerald",
    product_url: "https://example.com/products/lawn-suit",
    product_image: "https://example.com/lawn-suit.jpg",
    invoice_url: "https://example.com/pay/abc123",
    checkout_url: "https://example.com/cart",
    store_url: "https://example.com",
    gift_card_code: "ABCD-EFGH-JKLM-NPQR",
    gift_card_value: m(3000),
    expires_on: "Never",
    note: "Happy birthday!",
    custom_message: "Here is the invoice we discussed.",
    line_items_html: lineItemsHtml(
      [
        { title: "Lawn Suit — Emerald", variantLabel: "M", quantity: 1, lineTotalMinor: 320000 },
        { title: "Cotton Dupatta", variantLabel: "Default", quantity: 2, lineTotalMinor: 200000 },
      ],
      currency,
    ),
  };
}

export function lineItemsHtml(
  items: Array<{ title: string; variantLabel?: string; quantity: number; lineTotalMinor: number }>,
  currency: string,
): string {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${htmlEscape(i.title)}${i.variantLabel && i.variantLabel !== "Default" ? ` <span style="color:#6b7280">(${htmlEscape(i.variantLabel)})</span>` : ""} × ${Number(i.quantity)}</td>` +
        `<td style="padding:6px 0;text-align:right">${htmlEscape(currency)} ${(Number(i.lineTotalMinor) / 100).toFixed(2)}</td></tr>`,
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;margin:12px 0">${rows}</table>`;
}

export function formatMoneyMinor(minor: number, currency: string): string {
  return `${currency} ${(Number(minor || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
