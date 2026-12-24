import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { assertPlanRoom } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { collectionProducts, collections, products } from "../../db/schema";
import type { CollectionRule } from "../../db/schema/commerce";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { productMatchesSmartCollection, SmartRule, sortCollectionProducts, toHandle } from "./commerce-engine";
import { assertUuid, loadRuleProducts, loadSoldCounts, resolveActiveStoreId, Tx } from "./commerce-data";

const RuleSchema = z.object({
  field: z.enum(["title", "tag", "brand", "category", "price", "compare_at_price", "product_type", "inventory_stock", "is_new", "is_bestseller"]),
  operator: z.enum(["equals", "not_equals", "contains", "not_contains", "starts_with", "ends_with", "greater_than", "less_than"]),
  value: z.string().trim().max(200),
});

const SORTS = ["manual", "best_selling", "newest", "price_asc", "price_desc", "title_asc", "title_desc"] as const;

const CollectionSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(160),
  handle: z.string().trim().max(120).optional(),
  description: z.string().max(20000).optional().default(""),
  imageUrl: z.string().trim().max(1000).optional().default(""),
  collectionType: z.enum(["manual", "smart"]).default("manual"),
  matchType: z.enum(["all", "any"]).default("all"),
  rules: z.array(RuleSchema).max(30).optional().default([]),
  sortOrder: z.enum(SORTS).default("manual"),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  seoTitle: z.string().trim().max(160).optional().default(""),
  seoDescription: z.string().trim().max(320).optional().default(""),
  position: z.coerce.number().int().min(0).max(100000).optional().default(100),
  productIds: z.array(z.string().uuid()).max(5000).optional(),
});

const UpdateCollectionSchema = CollectionSchema.partial().extend({ collectionType: z.enum(["manual", "smart"]).optional() });

const ProductIdsSchema = z.object({ productIds: z.array(z.string().uuid()).min(1).max(5000) });

/** Resolves the ordered product list of one collection. */
async function resolveCollectionProducts(tx: Tx, workspaceId: string, storeId: string, col: typeof collections.$inferSelect) {
  let manualPositions: Map<string, number> | undefined;
  let candidateIds: string[] | undefined;
  if (col.collectionType !== "smart") {
    const links = await tx
      .select({ productId: collectionProducts.productId, position: collectionProducts.position })
      .from(collectionProducts)
      .where(eq(collectionProducts.collectionId, col.id))
      .orderBy(asc(collectionProducts.position));
    manualPositions = new Map(links.map((l: any) => [l.productId, Number(l.position)]));
    candidateIds = links.map((l: any) => l.productId);
  }
  const ruleProducts = await loadRuleProducts(tx, storeId, candidateIds);
  const matched =
    col.collectionType === "smart"
      ? ruleProducts.filter((p) => productMatchesSmartCollection(p, (col.rules || []) as SmartRule[], col.matchType))
      : ruleProducts;
  const sold = col.sortOrder === "best_selling" ? await loadSoldCounts(tx, workspaceId, matched.map((p) => p.id)) : new Map();
  return sortCollectionProducts(
    matched.map((p) => ({ ...p, soldCount: sold.get(p.id) || 0 })),
    col.sortOrder,
    manualPositions,
  );
}

@Controller("api/v1")
export class CollectionsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  @Get("collections")
  @RequirePermissions("products:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const rows = await tx
          .select()
          .from(collections)
          .where(eq(collections.storeId, storeId))
          .orderBy(asc(collections.position), asc(collections.title));
        const manualCounts = await tx
          .select({ collectionId: collectionProducts.collectionId, count: sql<number>`count(*)::int` })
          .from(collectionProducts)
          .innerJoin(collections, eq(collectionProducts.collectionId, collections.id))
          .where(eq(collections.storeId, storeId))
          .groupBy(collectionProducts.collectionId);
        const countMap = new Map(manualCounts.map((c) => [c.collectionId, Number(c.count)]));
        const smart = rows.filter((r) => r.collectionType === "smart");
        const ruleProducts = smart.length ? await loadRuleProducts(tx, storeId) : [];
        return {
          success: true,
          collections: rows.map((r) => ({
            ...r,
            productsCount:
              r.collectionType === "smart"
                ? ruleProducts.filter((p) => productMatchesSmartCollection(p, (r.rules || []) as SmartRule[], r.matchType)).length
                : countMap.get(r.id) || 0,
          })),
        };
      },
      storeId,
    );
  }

  @Get("collections/:id")
  @RequirePermissions("products:read")
  async getOne(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "collection id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [col] = await tx.select().from(collections).where(and(eq(collections.id, id), eq(collections.storeId, storeId))).limit(1);
        if (!col) throw new NotFoundException("Collection not found.");
        const items = await resolveCollectionProducts(tx, tenant.workspaceId, storeId, col);
        return { success: true, collection: col, products: items };
      },
      storeId,
    );
  }

  /** Live preview of which products a set of smart rules would match (before saving). */
  @Post("collections/preview-rules")
  @RequirePermissions("products:read")
  async previewRules(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = z
      .object({ matchType: z.enum(["all", "any"]).default("all"), rules: z.array(RuleSchema).max(30) })
      .parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const all = await loadRuleProducts(tx, storeId);
        const matched = all.filter((p) => productMatchesSmartCollection(p, input.rules, input.matchType));
        return { success: true, count: matched.length, products: matched.slice(0, 50) };
      },
      storeId,
    );
  }

  @Post("collections")
  @RequirePermissions("products:write")
  async create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = CollectionSchema.parse(rawBody);
    if (input.collectionType === "smart" && input.rules.length === 0) {
      throw new BadRequestException("Smart collections need at least one condition.");
    }
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const handle = toHandle(input.handle || input.title, "collection");
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [dupe] = await tx.select({ id: collections.id }).from(collections).where(and(eq(collections.storeId, storeId), eq(collections.handle, handle))).limit(1);
        if (dupe) throw new ConflictException(`A collection with the handle "${handle}" already exists.`);
        await assertPlanRoom(tx, tenant.workspaceId, "maxCollections", { table: collections, label: "collections" });
        const [created] = await tx
          .insert(collections)
          .values({
            workspaceId: tenant.workspaceId,
            storeId,
            title: input.title,
            handle,
            description: input.description,
            imageUrl: input.imageUrl,
            collectionType: input.collectionType,
            matchType: input.matchType,
            rules: input.collectionType === "smart" ? input.rules : [],
            sortOrder: input.sortOrder,
            status: input.status,
            seoTitle: input.seoTitle,
            seoDescription: input.seoDescription,
            position: input.position,
          })
          .returning();
        if (input.collectionType === "manual" && input.productIds?.length) {
          await this.addProductsInTx(tx, tenant.workspaceId, storeId, created.id, input.productIds);
        }
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "collection.created",
            entityType: "collection",
            entityId: created.id,
            newValue: { title: created.title, type: created.collectionType },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return { success: true, collection: created };
      },
      storeId,
    );
  }

  @Patch("collections/:id")
  @RequirePermissions("products:write")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "collection id");
    const input = UpdateCollectionSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [existing] = await tx.select().from(collections).where(and(eq(collections.id, id), eq(collections.storeId, storeId))).limit(1);
        if (!existing) throw new NotFoundException("Collection not found.");
        const nextType = input.collectionType || existing.collectionType;
        const nextRules = input.rules ?? (existing.rules as SmartRule[]);
        if (nextType === "smart" && nextRules.length === 0) {
          throw new BadRequestException("Smart collections need at least one condition.");
        }
        let handle = existing.handle;
        if (input.handle !== undefined && input.handle.trim()) {
          handle = toHandle(input.handle, existing.handle);
          if (handle !== existing.handle) {
            const [dupe] = await tx.select({ id: collections.id }).from(collections).where(and(eq(collections.storeId, storeId), eq(collections.handle, handle))).limit(1);
            if (dupe) throw new ConflictException(`A collection with the handle "${handle}" already exists.`);
          }
        }
        const { productIds, ...rest } = input;
        const [updated] = await tx
          .update(collections)
          .set({
            ...rest,
            handle,
            collectionType: nextType,
            rules: (nextType === "smart" ? nextRules : []) as CollectionRule[],
            updatedAt: new Date(),
          })
          .where(eq(collections.id, id))
          .returning();
        if (nextType === "manual" && productIds) {
          await tx.delete(collectionProducts).where(eq(collectionProducts.collectionId, id));
          if (productIds.length) await this.addProductsInTx(tx, tenant.workspaceId, storeId, id, productIds);
        }
        return { success: true, collection: updated };
      },
      storeId,
    );
  }

  @Delete("collections/:id")
  @RequirePermissions("products:write")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "collection id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const deleted = await tx.delete(collections).where(and(eq(collections.id, id), eq(collections.storeId, storeId))).returning({ id: collections.id });
        if (!deleted.length) throw new NotFoundException("Collection not found.");
        return { success: true, deleted: true };
      },
      storeId,
    );
  }

  @Post("collections/:id/products")
  @RequirePermissions("products:write")
  async addProducts(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "collection id");
    const input = ProductIdsSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [col] = await tx.select().from(collections).where(and(eq(collections.id, id), eq(collections.storeId, storeId))).limit(1);
        if (!col) throw new NotFoundException("Collection not found.");
        if (col.collectionType === "smart") throw new BadRequestException("Products in a smart collection are chosen by its conditions.");
        const added = await this.addProductsInTx(tx, tenant.workspaceId, storeId, id, input.productIds);
        return { success: true, added };
      },
      storeId,
    );
  }

  @Delete("collections/:id/products/:productId")
  @RequirePermissions("products:write")
  async removeProduct(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Param("productId") productId: string) {
    assertUuid(id, "collection id");
    assertUuid(productId, "product id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [col] = await tx.select({ id: collections.id }).from(collections).where(and(eq(collections.id, id), eq(collections.storeId, storeId))).limit(1);
        if (!col) throw new NotFoundException("Collection not found.");
        await tx.delete(collectionProducts).where(and(eq(collectionProducts.collectionId, id), eq(collectionProducts.productId, productId)));
        return { success: true };
      },
      storeId,
    );
  }

  /** Re-order a manual collection (productIds in their new order). */
  @Put("collections/:id/products/order")
  @RequirePermissions("products:write")
  async reorder(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "collection id");
    const input = ProductIdsSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [col] = await tx.select({ id: collections.id }).from(collections).where(and(eq(collections.id, id), eq(collections.storeId, storeId))).limit(1);
        if (!col) throw new NotFoundException("Collection not found.");
        for (let i = 0; i < input.productIds.length; i += 1) {
          await tx
            .update(collectionProducts)
            .set({ position: i })
            .where(and(eq(collectionProducts.collectionId, id), eq(collectionProducts.productId, input.productIds[i])));
        }
        await tx.update(collections).set({ sortOrder: "manual", updatedAt: new Date() }).where(eq(collections.id, id));
        return { success: true };
      },
      storeId,
    );
  }

  private async addProductsInTx(tx: Tx, workspaceId: string, storeId: string, collectionId: string, productIds: string[]) {
    const unique = [...new Set(productIds)];
    const valid = await tx
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.storeId, storeId), inArray(products.id, unique)));
    const validIds = new Set(valid.map((v: any) => v.id));
    const [maxRow] = await tx
      .select({ max: sql<number>`coalesce(max(${collectionProducts.position}), -1)::int` })
      .from(collectionProducts)
      .where(eq(collectionProducts.collectionId, collectionId));
    let pos = Number(maxRow?.max ?? -1) + 1;
    const values = unique
      .filter((pid) => validIds.has(pid))
      .map((pid) => ({ workspaceId, collectionId, productId: pid, position: pos++ }));
    if (values.length) await tx.insert(collectionProducts).values(values).onConflictDoNothing();
    return values.length;
  }

  // ------------------------------------------------------------------ public
  @Get("public/store/:storeKey/collections")
  @PublicRoute()
  async publicList(@Param("storeKey") storeKey: string) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const rows = await tx
          .select()
          .from(collections)
          .where(and(eq(collections.storeId, store.id), eq(collections.status, "active")))
          .orderBy(asc(collections.position), asc(collections.title));
        return {
          success: true,
          collections: rows.map((c) => ({
            id: c.id,
            title: c.title,
            handle: c.handle,
            description: c.description,
            imageUrl: c.imageUrl,
            seoTitle: c.seoTitle || c.title,
            seoDescription: c.seoDescription,
          })),
        };
      },
      store.id,
    );
  }

  @Get("public/store/:storeKey/collections/:handle")
  @PublicRoute()
  async publicGet(
    @Param("storeKey") storeKey: string,
    @Param("handle") handle: string,
    @Query("page") page = "1",
    @Query("pageSize") pageSize = "24",
  ) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [col] = await tx
          .select()
          .from(collections)
          .where(and(eq(collections.storeId, store.id), eq(collections.status, "active"), eq(collections.handle, toHandle(handle))))
          .limit(1);
        if (!col) throw new NotFoundException("Collection not found.");
        const all = await resolveCollectionProducts(tx, workspace.id, store.id, col);
        const activeIds = new Set(
          (
            await tx
              .select({ id: products.id })
              .from(products)
              .where(and(eq(products.storeId, store.id), eq(products.status, "active")))
          ).map((p) => p.id),
        );
        const visible = all.filter((p) => activeIds.has(p.id));
        const size = Math.min(100, Math.max(1, Number(pageSize) || 24));
        const pg = Math.max(1, Number(page) || 1);
        return {
          success: true,
          collection: {
            id: col.id,
            title: col.title,
            handle: col.handle,
            description: col.description,
            imageUrl: col.imageUrl,
            seoTitle: col.seoTitle || col.title,
            seoDescription: col.seoDescription,
          },
          total: visible.length,
          page: pg,
          pageSize: size,
          products: visible.slice((pg - 1) * size, pg * size).map((p) => ({
            id: p.id,
            title: p.title,
            slug: p.slug,
            priceMinor: p.priceMinor,
            compareAtMinor: p.compareAtMinor,
            imageUrl: p.mediaUrls[0] || null,
            inStock: p.stock > 0,
          })),
        };
      },
      store.id,
    );
  }
}

