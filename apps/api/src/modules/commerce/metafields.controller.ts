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
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { DatabaseService } from "../../db";
import { collections, customers, metafieldDefinitions, metafields, orders, products, productVariants } from "../../db/schema";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { coerceMetafieldValue, METAFIELD_OWNER_TYPES, METAFIELD_VALUE_TYPES } from "./commerce-engine";
import { assertUuid, resolveActiveStoreId, Tx } from "./commerce-data";

const KEY_RX = /^[a-z][a-z0-9_]{0,63}$/;

const DefinitionSchema = z.object({
  ownerType: z.enum(METAFIELD_OWNER_TYPES),
  namespace: z.string().trim().toLowerCase().regex(KEY_RX, "Namespace: lowercase letters, numbers and _ only.").default("custom"),
  key: z.string().trim().toLowerCase().regex(KEY_RX, "Key: lowercase letters, numbers and _ only (start with a letter)."),
  name: z.string().trim().min(1, "Name is required.").max(80),
  description: z.string().trim().max(300).optional().default(""),
  valueType: z.enum(METAFIELD_VALUE_TYPES),
  validations: z
    .object({
      min: z.coerce.number().optional(),
      max: z.coerce.number().optional(),
      maxLength: z.coerce.number().int().min(1).max(100000).optional(),
      choices: z.array(z.string().trim().min(1).max(100)).max(100).optional(),
    })
    .optional()
    .default({}),
  visibleInStorefront: z.boolean().optional().default(false),
  pinned: z.boolean().optional().default(true),
});

const OWNER_TABLES = {
  product: products,
  variant: productVariants,
  collection: collections,
  customer: customers,
  order: orders,
} as const;

async function assertOwner(tx: Tx, storeId: string, ownerType: string, ownerId: string) {
  const table = (OWNER_TABLES as Record<string, any>)[ownerType];
  if (!table) throw new BadRequestException("Unknown owner type.");
  const [row] = await tx.select({ id: table.id }).from(table).where(and(eq(table.id, ownerId), eq(table.storeId, storeId))).limit(1);
  if (!row) throw new NotFoundException(`${ownerType} not found in this store.`);
}

@Controller("api/v1")
export class MetafieldsController {
  constructor(private readonly dbService: DatabaseService) {}

  @Get("metafields/definitions")
  @RequirePermissions("products:read")
  async listDefinitions(@CurrentTenant() tenant: TenantContext, @Query("ownerType") ownerType = "") {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const conds = [eq(metafieldDefinitions.storeId, storeId)];
        if ((METAFIELD_OWNER_TYPES as readonly string[]).includes(ownerType)) conds.push(eq(metafieldDefinitions.ownerType, ownerType));
        const defs = await tx.select().from(metafieldDefinitions).where(and(...conds)).orderBy(asc(metafieldDefinitions.ownerType), asc(metafieldDefinitions.name));
        const usage = defs.length
          ? await tx
              .select({ definitionId: metafields.definitionId, count: sql<number>`count(*)::int` })
              .from(metafields)
              .where(inArray(metafields.definitionId, defs.map((d) => d.id)))
              .groupBy(metafields.definitionId)
          : [];
        const usageMap = new Map(usage.map((u) => [u.definitionId, Number(u.count)]));
        return {
          success: true,
          ownerTypes: METAFIELD_OWNER_TYPES,
          valueTypes: METAFIELD_VALUE_TYPES,
          definitions: defs.map((d) => ({ ...d, valuesCount: usageMap.get(d.id) || 0 })),
        };
      },
      storeId,
    );
  }

  @Post("metafields/definitions")
  @RequirePermissions("settings:manage")
  async createDefinition(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = DefinitionSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [dupe] = await tx
          .select({ id: metafieldDefinitions.id })
          .from(metafieldDefinitions)
          .where(
            and(
              eq(metafieldDefinitions.storeId, storeId),
              eq(metafieldDefinitions.ownerType, input.ownerType),
              eq(metafieldDefinitions.namespace, input.namespace),
              eq(metafieldDefinitions.key, input.key),
            ),
          )
          .limit(1);
        if (dupe) throw new ConflictException(`${input.namespace}.${input.key} already exists for ${input.ownerType}s.`);
        const [created] = await tx.insert(metafieldDefinitions).values({ workspaceId: tenant.workspaceId, storeId, ...input }).returning();
        return { success: true, definition: created };
      },
      storeId,
    );
  }

  /** Name/description/validations/visibility can change; owner, key and type are fixed once created. */
  @Patch("metafields/definitions/:id")
  @RequirePermissions("settings:manage")
  async updateDefinition(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id);
    const input = DefinitionSchema.pick({ name: true, description: true, validations: true, visibleInStorefront: true, pinned: true }).partial().parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [updated] = await tx
          .update(metafieldDefinitions)
          .set({ ...input, updatedAt: new Date() })
          .where(and(eq(metafieldDefinitions.id, id), eq(metafieldDefinitions.storeId, storeId)))
          .returning();
        if (!updated) throw new NotFoundException("Definition not found.");
        return { success: true, definition: updated };
      },
      storeId,
    );
  }

  @Delete("metafields/definitions/:id")
  @RequirePermissions("settings:manage")
  async deleteDefinition(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        // Values cascade with the definition (ON DELETE CASCADE).
        const del = await tx
          .delete(metafieldDefinitions)
          .where(and(eq(metafieldDefinitions.id, id), eq(metafieldDefinitions.storeId, storeId)))
          .returning({ id: metafieldDefinitions.id });
        if (!del.length) throw new NotFoundException("Definition not found.");
        return { success: true };
      },
      storeId,
    );
  }

  /** All definitions for an owner type, each with this owner's current value. */
  @Get("metafields/:ownerType/:ownerId")
  @RequirePermissions("products:read")
  async getValues(@CurrentTenant() tenant: TenantContext, @Param("ownerType") ownerType: string, @Param("ownerId") ownerId: string) {
    assertUuid(ownerId, "owner id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await assertOwner(tx, storeId, ownerType, ownerId);
        const [defs, values] = await Promise.all([
          tx
            .select()
            .from(metafieldDefinitions)
            .where(and(eq(metafieldDefinitions.storeId, storeId), eq(metafieldDefinitions.ownerType, ownerType)))
            .orderBy(asc(metafieldDefinitions.name)),
          tx.select().from(metafields).where(and(eq(metafields.storeId, storeId), eq(metafields.ownerType, ownerType), eq(metafields.ownerId, ownerId))),
        ]);
        const byKey = new Map(values.map((v) => [`${v.namespace}.${v.key}`, v]));
        return {
          success: true,
          fields: defs.map((d) => ({ definition: d, value: byKey.get(`${d.namespace}.${d.key}`)?.value ?? null })),
        };
      },
      storeId,
    );
  }

  /** Saves many values for one owner: { values: { "custom.fabric": "Lawn", ... } }. Empty = remove. */
  @Put("metafields/:ownerType/:ownerId")
  @RequirePermissions("products:write")
  async setValues(@CurrentTenant() tenant: TenantContext, @Param("ownerType") ownerType: string, @Param("ownerId") ownerId: string, @Body() rawBody: unknown) {
    assertUuid(ownerId, "owner id");
    const input = z.object({ values: z.record(z.string(), z.unknown()) }).parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await assertOwner(tx, storeId, ownerType, ownerId);
        const defs = await tx
          .select()
          .from(metafieldDefinitions)
          .where(and(eq(metafieldDefinitions.storeId, storeId), eq(metafieldDefinitions.ownerType, ownerType)));
        const defByKey = new Map(defs.map((d) => [`${d.namespace}.${d.key}`, d]));
        const errors: Record<string, string> = {};
        const writes: Array<{ def: (typeof defs)[number]; value: unknown }> = [];
        for (const [fullKey, raw] of Object.entries(input.values)) {
          const def = defByKey.get(fullKey);
          if (!def) {
            errors[fullKey] = "No definition with this key.";
            continue;
          }
          const res = coerceMetafieldValue(def.valueType, raw, (def.validations || {}) as Record<string, unknown>);
          if (!res.ok) errors[fullKey] = res.error;
          else writes.push({ def, value: res.value });
        }
        if (Object.keys(errors).length) {
          throw new BadRequestException({ message: "Some custom fields are invalid.", errors });
        }
        for (const w of writes) {
          const where = and(
            eq(metafields.storeId, storeId),
            eq(metafields.ownerType, ownerType),
            eq(metafields.ownerId, ownerId),
            eq(metafields.namespace, w.def.namespace),
            eq(metafields.key, w.def.key),
          );
          if (w.value === null) {
            await tx.delete(metafields).where(where);
            continue;
          }
          await tx
            .insert(metafields)
            .values({
              workspaceId: tenant.workspaceId,
              storeId,
              definitionId: w.def.id,
              ownerType,
              ownerId,
              namespace: w.def.namespace,
              key: w.def.key,
              valueType: w.def.valueType,
              value: w.value as any,
            })
            .onConflictDoUpdate({
              target: [metafields.storeId, metafields.ownerType, metafields.ownerId, metafields.namespace, metafields.key],
              set: { value: w.value as any, valueType: w.def.valueType, definitionId: w.def.id, updatedAt: new Date() },
            });
        }
        return { success: true, saved: writes.length };
      },
      storeId,
    );
  }

  // ------------------------------------------------------------------ public
  /** Storefront-visible custom fields of a product (and its variants). */
  @Get("public/store/:storeKey/metafields/product/:productId")
  @PublicRoute()
  async publicProduct(@Param("storeKey") storeKey: string, @Param("productId") productId: string) {
    assertUuid(productId, "product id");
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const variantIds = (await tx.select({ id: productVariants.id }).from(productVariants).where(and(eq(productVariants.productId, productId), eq(productVariants.storeId, store.id)))).map((v) => v.id);
        const rows = await tx
          .select({ ownerType: metafields.ownerType, ownerId: metafields.ownerId, namespace: metafields.namespace, key: metafields.key, valueType: metafields.valueType, value: metafields.value, name: metafieldDefinitions.name })
          .from(metafields)
          .innerJoin(metafieldDefinitions, eq(metafields.definitionId, metafieldDefinitions.id))
          .where(
            and(
              eq(metafields.storeId, store.id),
              eq(metafieldDefinitions.visibleInStorefront, true),
              inArray(metafields.ownerId, [productId, ...variantIds]),
            ),
          );
        const product: Record<string, unknown> = {};
        const variants: Record<string, Record<string, unknown>> = {};
        const labels: Record<string, string> = {};
        for (const r of rows) {
          const k = `${r.namespace}.${r.key}`;
          labels[k] = r.name;
          if (r.ownerType === "product") product[k] = r.value;
          else (variants[r.ownerId] ||= {})[k] = r.value;
        }
        return { success: true, labels, product, variants };
      },
      store.id,
    );
  }
}
