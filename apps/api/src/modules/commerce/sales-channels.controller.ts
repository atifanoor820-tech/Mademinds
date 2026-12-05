import { randomBytes, timingSafeEqual } from "node:crypto";
import { Body, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query, Res } from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { getEnv } from "../../config/env";
import { DatabaseService } from "../../db";
import { categories, inventoryLevels, products, productVariants, stores, workspaces } from "../../db/schema";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { buildCatalogCsv, buildGoogleFeedXml, FeedItem, feedItemIssues } from "./commerce-engine";
import { productCategoryName, publicSlugFor, resolveActiveStoreId, storefrontBaseUrl, Tx } from "./commerce-data";

const CHANNELS = ["google", "meta", "tiktok"] as const;
type Channel = (typeof CHANNELS)[number];

const ChannelSettingsSchema = z.object({
  google: z.object({ enabled: z.boolean().default(false), merchantId: z.string().trim().max(40).default("") }).default({}),
  meta: z.object({ enabled: z.boolean().default(false), catalogId: z.string().trim().max(40).default("") }).default({}),
  tiktok: z.object({ enabled: z.boolean().default(false), catalogId: z.string().trim().max(40).default("") }).default({}),
  defaultBrand: z.string().trim().max(80).default(""),
  defaultCondition: z.enum(["new", "refurbished", "used"]).default("new"),
  googleProductCategory: z.string().trim().max(200).default(""),
  includeOutOfStock: z.boolean().default(true),
  excludedProductIds: z.array(z.string().uuid()).max(5000).default([]),
  feedToken: z.string().default(""),
});
type ChannelSettings = z.infer<typeof ChannelSettingsSchema>;

function readSettings(store: typeof stores.$inferSelect): ChannelSettings {
  return ChannelSettingsSchema.parse(((store.settings || {}) as Record<string, any>).salesChannels || {});
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** One feed row per active variant (Google/Meta both model variants as items sharing item_group_id). */
async function buildFeedItems(
  tx: Tx,
  store: typeof stores.$inferSelect,
  workspace: typeof workspaces.$inferSelect,
  settings: ChannelSettings,
): Promise<FeedItem[]> {
  const base = storefrontBaseUrl(store, publicSlugFor(store, workspace));
  const [prods, vars, levels, cats] = await Promise.all([
    tx.select().from(products).where(and(eq(products.storeId, store.id), eq(products.status, "active"))),
    tx.select().from(productVariants).where(and(eq(productVariants.storeId, store.id), eq(productVariants.isActive, true))),
    tx.select().from(inventoryLevels).where(eq(inventoryLevels.storeId, store.id)),
    tx.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.storeId, store.id)),
  ]);
  const excluded = new Set(settings.excludedProductIds);
  const catName = new Map<string, string>(cats.map((c: any) => [String(c.id), String(c.name)]));
  const stock = new Map<string, number>();
  for (const l of levels) stock.set(l.variantId, (stock.get(l.variantId) || 0) + Math.max(0, Number(l.onHand) - Number(l.reserved)));
  const varsByProduct = new Map<string, any[]>();
  for (const v of vars) varsByProduct.set(v.productId, [...(varsByProduct.get(v.productId) || []), v]);
  const absolute = (u: string) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}${u.startsWith("/") ? "" : "/"}${u}`);

  const items: FeedItem[] = [];
  for (const p of prods) {
    if (excluded.has(p.id)) continue;
    const media = ((p.mediaUrls || []) as string[]).map(absolute).filter(Boolean);
    const pVars = varsByProduct.get(p.id) || [];
    const rows = pVars.length ? pVars : [null];
    for (const v of rows) {
      const qty = v ? stock.get(v.id) || 0 : 0;
      if (!settings.includeOutOfStock && qty <= 0) continue;
      const opts = (v?.options || {}) as Record<string, string>;
      const price = Number(v?.priceMinor || p.basePriceMinor || 0);
      const compareAt = Number(v?.compareAtMinor || p.compareAtMinor || 0);
      const onSale = compareAt > price && price > 0;
      items.push({
        id: v?.sku || p.skuPrefix || p.id,
        itemGroupId: p.skuPrefix || p.id,
        title: v && v.title && v.title !== "Default" ? `${p.title} - ${v.title}` : p.title,
        description: p.seoDescription || p.description || p.title,
        link: `${base}/products/${p.slug}${v ? `?variant=${v.id}` : ""}`,
        imageLink: absolute(v?.imageUrl || "") || media[0] || "",
        additionalImages: media.slice(1),
        priceMinor: onSale ? compareAt : price,
        salePriceMinor: onSale ? price : null,
        currencyCode: p.currencyCode || store.currencyCode,
        availability: qty > 0 ? "in stock" : "out of stock",
        brand: p.brand || settings.defaultBrand || store.name,
        condition: settings.defaultCondition,
        gtin: v?.barcode || null,
        mpn: v?.sku || p.skuPrefix || p.id,
        googleProductCategory: settings.googleProductCategory || undefined,
        productType: productCategoryName(p, p.primaryCategoryId ? catName.get(p.primaryCategoryId) : undefined) || undefined,
        color: opts.Color || opts.color || opts.Colour || undefined,
        size: opts.Size || opts.size || undefined,
        quantity: qty,
      });
    }
  }
  return items;
}

@Controller("api/v1")
export class SalesChannelsController {
  constructor(private readonly dbService: DatabaseService) {}

  private async loadStore(tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const row = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [r] = await tx.select({ store: stores, workspace: workspaces }).from(stores).innerJoin(workspaces, eq(stores.workspaceId, workspaces.id)).where(eq(stores.id, storeId)).limit(1);
        return r;
      },
      storeId,
    );
    if (!row) throw new NotFoundException("Store not found.");
    return row;
  }

  private async saveSettings(tenant: TenantContext, storeId: string, settings: ChannelSettings) {
    await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .update(stores)
          .set({ settings: sql`jsonb_set(coalesce(${stores.settings}, '{}'::jsonb), '{salesChannels}', ${JSON.stringify(settings)}::jsonb, true)`, updatedAt: new Date() })
          .where(eq(stores.id, storeId)),
      storeId,
    );
  }

  private feedUrls(publicSlug: string, token: string) {
    const api = `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/api/v1/public/store/${encodeURIComponent(publicSlug)}/feeds`;
    return {
      google: `${api}/google.xml?token=${token}`,
      meta: `${api}/meta.csv?token=${token}`,
      tiktok: `${api}/tiktok.csv?token=${token}`,
    };
  }

  @Get("sales-channels")
  @RequirePermissions("settings:read")
  async overview(@CurrentTenant() tenant: TenantContext) {
    const { store, workspace } = await this.loadStore(tenant);
    let settings = readSettings(store);
    if (!settings.feedToken) {
      settings = { ...settings, feedToken: randomBytes(18).toString("base64url") };
      await this.saveSettings(tenant, store.id, settings);
    }
    const items = await this.dbService.withTenant(tenant.workspaceId, (tx) => buildFeedItems(tx, store, workspace, settings), store.id);
    const withIssues = items.map((i) => ({ id: i.id, title: i.title, issues: feedItemIssues(i) })).filter((i) => i.issues.length);
    return {
      success: true,
      settings: { ...settings, feedToken: undefined },
      feedUrls: this.feedUrls(publicSlugFor(store, workspace), settings.feedToken),
      stats: {
        items: items.length,
        inStock: items.filter((i) => i.availability === "in stock").length,
        approved: items.length - withIssues.length,
        withIssues: withIssues.length,
      },
      issues: withIssues.slice(0, 200),
      sample: items.slice(0, 5),
    };
  }

  @Patch("sales-channels")
  @RequirePermissions("settings:manage")
  async update(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const { store } = await this.loadStore(tenant);
    const current = readSettings(store);
    const patch = ChannelSettingsSchema.omit({ feedToken: true }).partial().parse(rawBody);
    const next = ChannelSettingsSchema.parse({ ...current, ...patch, feedToken: current.feedToken || randomBytes(18).toString("base64url") });
    await this.saveSettings(tenant, store.id, next);
    return { success: true, settings: { ...next, feedToken: undefined } };
  }

  /** Invalidates old feed URLs (e.g. after a URL leaked). */
  @Post("sales-channels/rotate-token")
  @RequirePermissions("settings:manage")
  async rotate(@CurrentTenant() tenant: TenantContext) {
    const { store, workspace } = await this.loadStore(tenant);
    const next = { ...readSettings(store), feedToken: randomBytes(18).toString("base64url") };
    await this.saveSettings(tenant, store.id, next);
    return { success: true, feedUrls: this.feedUrls(publicSlugFor(store, workspace), next.feedToken) };
  }

  /** Public feed endpoint fetched on a schedule by Google / Meta / TikTok. */
  @Get("public/store/:storeKey/feeds/:file")
  @PublicRoute()
  async feed(
    @Param("storeKey") storeKey: string,
    @Param("file") file: string,
    @Query("token") token = "",
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const m = /^(google|meta|tiktok)\.(xml|csv)$/.exec(file);
    if (!m) throw new NotFoundException("Unknown feed.");
    const channel = m[1] as Channel;
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const settings = readSettings(store);
    if (!settings.feedToken || !safeEqual(String(token), settings.feedToken)) throw new ForbiddenException("Invalid feed token.");
    if (!settings[channel].enabled) throw new NotFoundException(`The ${channel} channel is turned off for this store.`);
    const items = await this.dbService.withTenant(workspace.id, (tx) => buildFeedItems(tx, store, workspace, settings), store.id);
    const valid = items.filter((i) => feedItemIssues(i).length === 0);
    reply.header("Cache-Control", "public, max-age=900");
    if (channel === "google") {
      reply.header("Content-Type", "application/xml; charset=utf-8");
      return buildGoogleFeedXml({ name: store.name, url: storefrontBaseUrl(store, publicSlugFor(store, workspace)) }, valid);
    }
    reply.header("Content-Type", "text/csv; charset=utf-8");
    return buildCatalogCsv(valid);
  }
}
