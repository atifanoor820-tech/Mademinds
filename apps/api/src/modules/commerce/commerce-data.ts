/**
 * Phase 13 — shared DB helpers for the Shopify-parity controllers.
 */
import { BadRequestException } from "@nestjs/common";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getEnv } from "../../config/env";
import type { TenantContext } from "../../common/decorators/current-tenant.decorator";
import { assertStoreAllowed } from "../../common/tenant-scope";
import { DatabaseService } from "../../db";
import {
  categories,
  collectionProducts,
  collections,
  inventoryLevels,
  orderItems,
  products,
  productVariants,
  stores,
} from "../../db/schema";
import { productMatchesSmartCollection, RuleProduct, SmartRule } from "./commerce-engine";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Tx = any;

export const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuid(id: string, label = "id"): string {
  if (!UUID_RX.test(String(id || ""))) throw new BadRequestException(`Invalid ${label}.`);
  return id;
}

/** Same resolution rule the storefront hub uses: explicit store, else first allowed active store. */
export async function resolveActiveStoreId(dbService: DatabaseService, tenant: TenantContext): Promise<string> {
  if (tenant.storeId) {
    assertStoreAllowed(tenant, tenant.storeId);
    return tenant.storeId;
  }
  return dbService.withTenant(tenant.workspaceId, async (tx) => {
    const wsStores = await tx
      .select({ id: stores.id })
      .from(stores)
      .where(and(eq(stores.workspaceId, tenant.workspaceId), eq(stores.status, "active")))
      .orderBy(asc(stores.createdAt));
    const allowed = tenant.allowedStoreIds
      ? wsStores.find((s) => tenant.allowedStoreIds!.includes(s.id))
      : wsStores[0];
    if (!allowed) throw new BadRequestException("Please select an active store first.");
    return allowed.id;
  });
}

/** Mirrors getStorePublicSlug() in the storefront controller (kept here to avoid an import cycle). */
export function publicSlugFor(store: { slug: string }, workspace: { slug: string }): string {
  return store.slug === "primary-store" ? workspace.slug : store.slug;
}

/** Public URL of the merchant's storefront (configured URL > verified custom domain > hosted path). */
export function storefrontBaseUrl(store: typeof stores.$inferSelect, publicSlug: string): string {
  const settings = (store.settings || {}) as Record<string, any>;
  const configured = String(settings.seo?.storefrontUrl || settings.storefrontUrl || "").trim();
  if (configured && /^https?:\/\//i.test(configured)) return configured.replace(/\/+$/, "");
  // An unverified domain does not open the store yet, so it must not reach sitemaps or canonical links.
  const verified = String(settings.branding?.domainVerified) === "true";
  if (store.domain && verified) return `https://${String(store.domain).replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/store/${encodeURIComponent(publicSlug)}`;
}

/** Admin UI stores tags/category in attributes; imports use the columns. Merge both. */
export function productTags(p: { tags?: unknown; attributes?: unknown }): string[] {
  const attrs = (p.attributes || {}) as Record<string, unknown>;
  const all = [...(Array.isArray(p.tags) ? p.tags : []), ...(Array.isArray(attrs.tags) ? attrs.tags : [])]
    .map((t) => String(t).trim())
    .filter(Boolean);
  return [...new Map(all.map((t) => [t.toLowerCase(), t])).values()];
}

export function productCategoryName(p: { attributes?: unknown }, fromTable?: string): string {
  const attrs = (p.attributes || {}) as Record<string, unknown>;
  return fromTable || String(attrs.category || "");
}

/** Products with the attributes smart-collection rules can test. */
export async function loadRuleProducts(tx: Tx, storeId: string, productIds?: string[]): Promise<(RuleProduct & { createdAt: Date; slug: string; mediaUrls: string[] })[]> {
  if (productIds && productIds.length === 0) return [];
  const prodWhere = productIds
    ? and(eq(products.storeId, storeId), inArray(products.id, productIds))
    : eq(products.storeId, storeId);
  const [prodRows, catRows, varRows, levelRows] = await Promise.all([
    tx.select().from(products).where(prodWhere),
    tx.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.storeId, storeId)),
    tx
      .select({ id: productVariants.id, productId: productVariants.productId, priceMinor: productVariants.priceMinor, isActive: productVariants.isActive })
      .from(productVariants)
      .where(eq(productVariants.storeId, storeId)),
    tx
      .select({ variantId: inventoryLevels.variantId, onHand: inventoryLevels.onHand, reserved: inventoryLevels.reserved })
      .from(inventoryLevels)
      .where(eq(inventoryLevels.storeId, storeId)),
  ]);
  const catName = new Map<string, string>(catRows.map((c: any) => [c.id, c.name]));
  const stockByVariant = new Map<string, number>();
  for (const lv of levelRows) {
    stockByVariant.set(lv.variantId, (stockByVariant.get(lv.variantId) || 0) + Math.max(0, Number(lv.onHand) - Number(lv.reserved)));
  }
  const varsByProduct = new Map<string, Array<{ priceMinor: number; stock: number }>>();
  for (const v of varRows) {
    if (!v.isActive) continue;
    const list = varsByProduct.get(v.productId) || [];
    list.push({ priceMinor: Number(v.priceMinor || 0), stock: stockByVariant.get(v.id) || 0 });
    varsByProduct.set(v.productId, list);
  }
  return prodRows.map((p: typeof products.$inferSelect) => {
    const vars = varsByProduct.get(p.id) || [];
    const prices = vars.map((v) => v.priceMinor).filter((n) => n > 0);
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      tags: productTags(p),
      brand: p.brand || "",
      categoryId: p.primaryCategoryId,
      categoryName: productCategoryName(p, p.primaryCategoryId ? catName.get(p.primaryCategoryId) : undefined),
      productType: p.productType || "",
      priceMinor: prices.length ? Math.min(...prices) : Number(p.basePriceMinor || 0),
      compareAtMinor: p.compareAtMinor ? Number(p.compareAtMinor) : null,
      stock: vars.reduce((s, v) => s + v.stock, 0),
      isNew: Boolean(p.isNew),
      isBestseller: Boolean(p.isBestseller),
      createdAt: p.createdAt,
      mediaUrls: (p.mediaUrls || []) as string[],
    };
  });
}

/**
 * Map productId -> ids of active collections containing it (manual membership
 * plus smart-rule evaluation). Pass productIds to limit the work to a cart.
 */
export async function computeCollectionMembership(
  tx: Tx,
  storeId: string,
  productIds?: string[],
  opts: { includeInactive?: boolean } = {},
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  const colWhere = opts.includeInactive
    ? eq(collections.storeId, storeId)
    : and(eq(collections.storeId, storeId), eq(collections.status, "active"));
  const cols = await tx.select().from(collections).where(colWhere);
  if (cols.length === 0) return out;

  const manualIds = cols.filter((c: any) => c.collectionType !== "smart").map((c: any) => c.id);
  if (manualIds.length) {
    const links = await tx
      .select({ collectionId: collectionProducts.collectionId, productId: collectionProducts.productId })
      .from(collectionProducts)
      .where(
        productIds && productIds.length
          ? and(inArray(collectionProducts.collectionId, manualIds), inArray(collectionProducts.productId, productIds))
          : inArray(collectionProducts.collectionId, manualIds),
      );
    for (const l of links) out.set(l.productId, [...(out.get(l.productId) || []), l.collectionId]);
  }

  const smart = cols.filter((c: any) => c.collectionType === "smart");
  if (smart.length) {
    const ruleProducts = await loadRuleProducts(tx, storeId, productIds);
    for (const p of ruleProducts) {
      for (const c of smart) {
        if (productMatchesSmartCollection(p, (c.rules || []) as SmartRule[], c.matchType)) {
          out.set(p.id, [...(out.get(p.id) || []), c.id]);
        }
      }
    }
  }
  return out;
}

/** Units sold per product (non-cancelled orders), used for "best selling" sorts. */
export async function loadSoldCounts(tx: Tx, workspaceId: string, productIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (productIds.length === 0) return out;
  const rows = await tx
    .select({ productId: orderItems.productId, quantity: orderItems.quantity })
    .from(orderItems)
    .where(and(eq(orderItems.workspaceId, workspaceId), inArray(orderItems.productId, productIds)));
  for (const r of rows) {
    if (!r.productId) continue;
    out.set(r.productId, (out.get(r.productId) || 0) + Number(r.quantity || 0));
  }
  return out;
}
