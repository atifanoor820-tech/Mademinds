import { BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query } from "@nestjs/common";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { assertPlanFeature } from "../../common/plan-limits";
import { type AppDb, DatabaseService } from "../../db";
import { automaticDiscounts, collections, offerExperiments, offerExperimentVisitors, products, productVariants, storeOffers } from "../../db/schema";
import { loadOffers } from "../commerce/checkout-extensions";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { confidenceAgainst, loadExperiment, type VariantStats } from "./experiments";
import { mixProducts, offerIsLive } from "./offers";
import { loadPricing, PricingQuery } from "./pricing-context";

const uuids = z.array(z.string().uuid()).max(200).default([]);
const OfferSchema = z
  .object({
    kind: z.enum(["bundle", "mix_match", "cart_upsell"]),
    title: z.string().trim().min(1).max(100),
    subtitle: z.string().trim().max(200).default(""),
    config: z.object({
      items: z.array(z.object({ productId: z.string().uuid(), variantId: z.string().uuid().nullable().default(null), quantity: z.coerce.number().int().min(1).max(50).default(1) })).max(20).default([]),
      productIds: uuids,
      collectionId: z.string().uuid().nullable().default(null),
      pick: z.coerce.number().int().min(2).max(50).default(3),
      offerProductIds: uuids,
      triggerProductIds: uuids,
    }),
    discountKind: z.enum(["percentage", "fixed", "fixed_price", "none"]),
    discountValue: z.coerce.number().int().min(0).max(1_000_000_000_000).default(0),
    position: z.coerce.number().int().min(0).max(100_000).default(100),
    isActive: z.boolean().default(true),
    startsAt: z.string().datetime().nullable().default(null),
    endsAt: z.string().datetime().nullable().default(null),
  })
  .superRefine((o, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (o.kind === "bundle" && o.config.items.reduce((s, i) => s + i.quantity, 0) < 2) fail("A bundle needs at least two items.");
    if (o.kind === "mix_match" && !o.config.collectionId && !o.config.productIds.length) fail("Choose the products or a collection shoppers can pick from.");
    if (o.kind === "cart_upsell" && !o.config.offerProductIds.length) fail("Choose at least one product to offer.");
    if (o.discountKind === "percentage" && (o.discountValue < 1 || o.discountValue > 100)) fail("The discount must be between 1% and 100%.");
    if (o.discountKind.startsWith("fixed") && o.discountValue < 1) fail("Enter the discount amount.");
    if (o.startsAt && o.endsAt && o.startsAt >= o.endsAt) fail("The end date must be after the start date.");
  });

const ExperimentSchema = z.object({
  name: z.string().trim().min(1).max(100),
  variants: z
    .array(
      z.object({
        key: z.string().trim().regex(/^[a-z0-9]{1,12}$/),
        name: z.string().trim().min(1).max(60),
        weight: z.coerce.number().int().min(1).max(100).default(50),
        offerType: z.enum(["none", "automatic", "offer"]),
        offerId: z.string().uuid().nullable().default(null),
        message: z.string().trim().max(160).default(""),
      }),
    )
    .min(2, "A test needs at least two versions.")
    .max(4),
});

@Controller("api/v1")
export class OffersController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  private async scoped<T>(tenant: TenantContext, fn: (tx: AppDb, storeId: string) => Promise<T>) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(tenant.workspaceId, (tx) => fn(tx, storeId), storeId);
  }

  private log(tx: AppDb, tenant: TenantContext, storeId: string, action: string, entityId: string, newValue: Record<string, unknown>) {
    return this.audit.log(
      { workspaceId: tenant.workspaceId, storeId, actorId: tenant.userId, actorRole: tenant.roleSlug, action, entityType: action.split(".")[0], entityId, newValue, requestId: tenant.requestId, ipAddress: tenant.ipAddress },
      tx,
    );
  }

  // ------------------------------------------------------------------ bundles and upsells
  @Get("offers")
  @RequirePermissions("orders:read")
  list(@CurrentTenant() tenant: TenantContext) {
    return this.scoped(tenant, async (tx, storeId) => ({
      success: true,
      offers: await tx.select().from(storeOffers).where(eq(storeOffers.storeId, storeId)).orderBy(asc(storeOffers.position), desc(storeOffers.createdAt)),
    }));
  }

  @Post("offers")
  @RequirePermissions("orders:write")
  create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = OfferSchema.parse(rawBody);
    return this.scoped(tenant, (tx, storeId) => this.save(tx, tenant, storeId, input));
  }

  @Put("offers/:id")
  @RequirePermissions("orders:write")
  update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "offer id");
    const input = OfferSchema.parse(rawBody);
    return this.scoped(tenant, (tx, storeId) => this.save(tx, tenant, storeId, input, id));
  }

  private async save(tx: AppDb, tenant: TenantContext, storeId: string, input: z.infer<typeof OfferSchema>, id?: string) {
    if (!id || input.isActive) await assertPlanFeature(tx, tenant.workspaceId, input.kind === "mix_match" ? "bundleBuilder" : "bundles", input.kind === "mix_match" ? "the bundle builder" : "bundles and cart offers");
    const c = input.config;
    const productIds = [...new Set([...c.items.map((i) => i.productId), ...c.productIds, ...c.offerProductIds, ...c.triggerProductIds])];
    if (productIds.length) {
      const own = await tx.select({ id: products.id }).from(products).where(and(eq(products.storeId, storeId), inArray(products.id, productIds)));
      if (own.length !== productIds.length) throw new BadRequestException("Some products do not belong to this store.");
    }
    const variantItems = c.items.filter((i) => i.variantId);
    if (variantItems.length) {
      const own = await tx.select({ id: productVariants.id, productId: productVariants.productId }).from(productVariants).where(and(eq(productVariants.storeId, storeId), inArray(productVariants.id, variantItems.map((i) => i.variantId!))));
      if (variantItems.some((i) => own.find((v) => v.id === i.variantId)?.productId !== i.productId)) throw new BadRequestException("Some variants do not belong to their product.");
    }
    if (c.collectionId) {
      const [own] = await tx.select({ id: collections.id }).from(collections).where(and(eq(collections.storeId, storeId), eq(collections.id, c.collectionId))).limit(1);
      if (!own) throw new BadRequestException("The collection does not belong to this store.");
    }
    // Only what this kind uses is kept.
    const config = input.kind === "bundle" ? { items: c.items } : input.kind === "mix_match" ? { productIds: c.productIds, collectionId: c.collectionId, pick: c.pick } : { offerProductIds: c.offerProductIds, triggerProductIds: c.triggerProductIds };
    const values = { ...input, config, startsAt: input.startsAt ? new Date(input.startsAt) : null, endsAt: input.endsAt ? new Date(input.endsAt) : null };
    const [offer] = id
      ? await tx.update(storeOffers).set(values).where(and(eq(storeOffers.id, id), eq(storeOffers.storeId, storeId))).returning()
      : await tx.insert(storeOffers).values({ ...values, workspaceId: tenant.workspaceId, storeId }).returning();
    if (!offer) throw new NotFoundException("Offer not found.");
    await this.log(tx, tenant, storeId, id ? "store_offer.updated" : "store_offer.created", offer.id, { title: offer.title, kind: offer.kind, isActive: offer.isActive });
    return { success: true, offer };
  }

  @Delete("offers/:id")
  @RequirePermissions("orders:write")
  remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "offer id");
    return this.scoped(tenant, async (tx, storeId) => {
      await this.assertNotRunning(tx, storeId, id);
      const [offer] = await tx.delete(storeOffers).where(and(eq(storeOffers.id, id), eq(storeOffers.storeId, storeId))).returning();
      if (!offer) throw new NotFoundException("Offer not found.");
      await this.log(tx, tenant, storeId, "store_offer.deleted", id, { title: offer.title });
      return { success: true };
    });
  }

  private async assertNotRunning(tx: AppDb, storeId: string, offerId: string) {
    const [running] = await tx.select().from(offerExperiments).where(and(eq(offerExperiments.storeId, storeId), eq(offerExperiments.status, "running"))).limit(1);
    if (running?.variants.some((v) => v.offerId === offerId)) throw new ConflictException(`This offer is part of the running test "${running.name}". End the test first.`);
  }

  /** What the store shows on product and cart pages. Prices are worked out in the browser for display and again by the cart. */
  @Get("public/store/:storeKey/offers")
  @PublicRoute()
  async publicOffers(@Param("storeKey") storeKey: string, @Query() query: Record<string, string>) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const pricingQuery = PricingQuery.parse(query || {});
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const pricing = await loadPricing(tx, { store, workspace, query: pricingQuery });
        const [offers, experiment] = await Promise.all([loadOffers(tx, store.id, pricing), loadExperiment(tx, store.id, query?.visitorId)]);
        return {
          success: true,
          currencyCode: pricing.currency,
          message: experiment?.variant?.message || "",
          offers: offers
            .filter((o) => offerIsLive(o) && !experiment?.hiddenOfferIds.includes(o.id))
            .map((o) => ({
              id: o.id,
              kind: o.kind,
              title: o.title,
              subtitle: o.subtitle,
              discountKind: o.discountKind,
              discountValue: o.discountValue,
              ...(o.kind === "bundle" ? { items: o.config.items || [] } : {}),
              ...(o.kind === "mix_match" ? { pick: o.config.pick || 3, productIds: [...mixProducts(o)] } : {}),
              ...(o.kind === "cart_upsell" ? { offerProductIds: o.config.offerProductIds || [], triggerProductIds: o.config.triggerProductIds || [] } : {}),
            })),
        };
      },
      store.id,
    );
  }

  // ------------------------------------------------------------------ offer tests (A/B)
  @Get("offer-tests")
  @RequirePermissions("orders:read")
  tests(@CurrentTenant() tenant: TenantContext) {
    return this.scoped(tenant, async (tx, storeId) => {
      const rows = await tx.select().from(offerExperiments).where(eq(offerExperiments.storeId, storeId)).orderBy(desc(offerExperiments.createdAt)).limit(50);
      const stats = rows.length
        ? await tx
            .select({
              experimentId: offerExperimentVisitors.experimentId,
              key: offerExperimentVisitors.variantKey,
              visitors: sql<number>`count(*)::int`,
              buyers: sql<number>`count(*) FILTER (WHERE ${offerExperimentVisitors.ordersCount} > 0)::int`,
              orders: sql<number>`coalesce(sum(${offerExperimentVisitors.ordersCount}), 0)::int`,
              revenueMinor: sql<string>`coalesce(sum(${offerExperimentVisitors.revenueMinor}), 0)`,
              discountMinor: sql<string>`coalesce(sum(${offerExperimentVisitors.discountMinor}), 0)`,
            })
            .from(offerExperimentVisitors)
            .where(inArray(offerExperimentVisitors.experimentId, rows.map((r) => r.id)))
            .groupBy(offerExperimentVisitors.experimentId, offerExperimentVisitors.variantKey)
        : [];
      return {
        success: true,
        tests: rows.map((r) => {
          const results: VariantStats[] = r.variants.map((v) => {
            const s = stats.find((x) => x.experimentId === r.id && x.key === v.key);
            return { key: v.key, visitors: s?.visitors || 0, buyers: s?.buyers || 0, orders: s?.orders || 0, revenueMinor: Number(s?.revenueMinor || 0), discountMinor: Number(s?.discountMinor || 0) };
          });
          return { ...r, results: results.map((s, i) => ({ ...s, confidence: i ? confidenceAgainst(results[0], s) : null })) };
        }),
      };
    });
  }

  @Post("offer-tests")
  @RequirePermissions("orders:write")
  createTest(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = ExperimentSchema.parse(rawBody);
    return this.scoped(tenant, async (tx, storeId) => {
      await assertPlanFeature(tx, tenant.workspaceId, "offerTesting", "offer testing");
      await this.checkVariants(tx, storeId, input.variants);
      const [test] = await tx.insert(offerExperiments).values({ ...input, workspaceId: tenant.workspaceId, storeId }).returning();
      return { success: true, test };
    });
  }

  private async checkVariants(tx: AppDb, storeId: string, variants: z.infer<typeof ExperimentSchema>["variants"]) {
    if (new Set(variants.map((v) => v.key)).size !== variants.length) throw new BadRequestException("Two versions have the same key.");
    const ids = variants.map((v) => v.offerId).filter(Boolean) as string[];
    if (new Set(ids).size !== ids.length) throw new BadRequestException("Each version needs a different offer.");
    if (!ids.length) throw new BadRequestException("Choose an offer for at least one version.");
    for (const v of variants) {
      if (v.offerType === "none") {
        if (v.offerId) throw new BadRequestException(`"${v.name}" is set to no offer.`);
        continue;
      }
      if (!v.offerId) throw new BadRequestException(`Choose an offer for "${v.name}".`);
      const t = v.offerType === "automatic" ? automaticDiscounts : storeOffers;
      const [own] = await tx.select({ id: t.id, isActive: t.isActive }).from(t).where(and(eq(t.id, v.offerId), eq(t.storeId, storeId))).limit(1);
      if (!own) throw new BadRequestException(`The offer of "${v.name}" was not found.`);
      if (!own.isActive) throw new BadRequestException(`Turn on the offer of "${v.name}" first.`);
    }
  }

  @Post("offer-tests/:id/start")
  @RequirePermissions("orders:write")
  startTest(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "test id");
    return this.scoped(tenant, async (tx, storeId) => {
      await assertPlanFeature(tx, tenant.workspaceId, "offerTesting", "offer testing");
      const [test] = await tx.select().from(offerExperiments).where(and(eq(offerExperiments.id, id), eq(offerExperiments.storeId, storeId))).for("update").limit(1);
      if (!test) throw new NotFoundException("Test not found.");
      if (test.status !== "draft") throw new BadRequestException("Only a new test can be started.");
      const [running] = await tx.select({ name: offerExperiments.name }).from(offerExperiments).where(and(eq(offerExperiments.storeId, storeId), eq(offerExperiments.status, "running"))).limit(1);
      if (running) throw new ConflictException(`"${running.name}" is still running. End it before starting another test.`);
      await this.checkVariants(tx, storeId, test.variants);
      const [started] = await tx.update(offerExperiments).set({ status: "running", startedAt: new Date() }).where(eq(offerExperiments.id, id)).returning();
      await this.log(tx, tenant, storeId, "offer_test.started", id, { name: test.name });
      return { success: true, test: started };
    });
  }

  /** Ends the test. With a winner, the other versions' offers are turned off so every visitor gets the winning one. */
  @Post("offer-tests/:id/finish")
  @RequirePermissions("orders:write")
  finishTest(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "test id");
    const { winnerKey } = z.object({ winnerKey: z.string().trim().max(12).default("") }).parse(rawBody || {});
    return this.scoped(tenant, async (tx, storeId) => {
      const [test] = await tx.select().from(offerExperiments).where(and(eq(offerExperiments.id, id), eq(offerExperiments.storeId, storeId))).for("update").limit(1);
      if (!test) throw new NotFoundException("Test not found.");
      if (test.status !== "running") throw new BadRequestException("This test is not running.");
      if (winnerKey && !test.variants.some((v) => v.key === winnerKey)) throw new BadRequestException("That version is not in this test.");
      if (winnerKey) {
        const off = test.variants.filter((v) => v.key !== winnerKey && v.offerId);
        const ids = (type: string) => off.filter((v) => v.offerType === type).map((v) => v.offerId!);
        if (ids("automatic").length) await tx.update(automaticDiscounts).set({ isActive: false, updatedAt: new Date() }).where(and(eq(automaticDiscounts.storeId, storeId), inArray(automaticDiscounts.id, ids("automatic"))));
        if (ids("offer").length) await tx.update(storeOffers).set({ isActive: false }).where(and(eq(storeOffers.storeId, storeId), inArray(storeOffers.id, ids("offer"))));
      }
      const [finished] = await tx.update(offerExperiments).set({ status: "finished", winnerKey, finishedAt: new Date() }).where(eq(offerExperiments.id, id)).returning();
      await this.log(tx, tenant, storeId, "offer_test.finished", id, { name: test.name, winnerKey });
      return { success: true, test: finished };
    });
  }

  @Delete("offer-tests/:id")
  @RequirePermissions("orders:write")
  removeTest(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "test id");
    return this.scoped(tenant, async (tx, storeId) => {
      const [test] = await tx.select().from(offerExperiments).where(and(eq(offerExperiments.id, id), eq(offerExperiments.storeId, storeId))).limit(1);
      if (!test) throw new NotFoundException("Test not found.");
      if (test.status === "running") throw new BadRequestException("End the test before deleting it.");
      await tx.delete(offerExperiments).where(eq(offerExperiments.id, id));
      return { success: true };
    });
  }
}
