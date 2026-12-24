import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpException, HttpStatus, NotFoundException, Param, Post, Query, Req } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { inventoryLevels, products, productVariants, stockAlerts } from "../../db/schema";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { optoutContact } from "../growth/cart-recovery";
import { resolveMediaUrl, resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { alertPhoneAccount } from "./marketing-shared";

const AlertSchema = z.object({ variantId: z.string().uuid(), contact: z.string().trim().min(5).max(160) });
const EMAIL = z.string().toLowerCase().email();

@Controller("api/v1")
export class StockAlertsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  /** "Tell me when it is back". Answers the same whether or not this person already asked. */
  @Post("public/store/:storeKey/stock-alert")
  @HttpCode(200)
  @PublicRoute()
  async ask(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = AlertSchema.parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:stock-alert", `${store.id}:${req.ip}`, 15, 3600);
    if (!limit.allowed) throw new HttpException("Too many requests. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    const email = EMAIL.safeParse(input.contact).data;
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [variant] = await tx
          .select({ id: productVariants.id, productId: products.id })
          .from(productVariants)
          .innerJoin(products, eq(products.id, productVariants.productId))
          .where(and(eq(productVariants.id, input.variantId), eq(productVariants.storeId, store.id), eq(productVariants.isActive, true), eq(products.status, "active")))
          .limit(1);
        if (!variant) throw new NotFoundException("This product is no longer available.");

        const phone = email ? null : await alertPhoneAccount(tx, workspace.id);
        const contactKey = email || optoutContact(input.contact);
        if (!email && (!phone || input.contact.includes("@") || contactKey.length < 7)) {
          throw new BadRequestException(phone ? "Enter a valid email address or phone number." : "Enter a valid email address.");
        }
        const [{ stock }] = await tx
          .select({ stock: sql<number>`coalesce(sum(greatest(${inventoryLevels.onHand} - ${inventoryLevels.reserved}, 0)), 0)::int` })
          .from(inventoryLevels)
          .where(eq(inventoryLevels.variantId, variant.id));
        if (Number(stock) > 0) return { success: true, inStock: true };
        await tx
          .insert(stockAlerts)
          .values({
            workspaceId: workspace.id,
            storeId: store.id,
            productId: variant.productId,
            variantId: variant.id,
            channel: email ? "email" : phone!.channel,
            contact: email || input.contact,
            contactKey,
          })
          .onConflictDoNothing();
        return { success: true, inStock: false };
      },
      store.id,
    );
  }

  @Get("stock-alerts")
  @RequirePermissions("products:read")
  async list(@CurrentTenant() tenant: TenantContext, @Query("status") status = "") {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const inStore = and(eq(stockAlerts.workspaceId, tenant.workspaceId), eq(stockAlerts.storeId, storeId));
        const wanted = (["waiting", "sent", "failed"] as const).find((s) => s === status);
        const waiting = sql<number>`(count(*) FILTER (WHERE ${stockAlerts.status} IN ('waiting', 'sending')))::int`;
        const [[totals], groups, rows] = await Promise.all([
          tx
            .select({
              waiting,
              sent: sql<number>`(count(*) FILTER (WHERE ${stockAlerts.status} = 'sent'))::int`,
              failed: sql<number>`(count(*) FILTER (WHERE ${stockAlerts.status} = 'failed'))::int`,
            })
            .from(stockAlerts)
            .where(inStore),
          tx
            .select({ variantId: productVariants.id, productId: products.id, title: products.title, variantTitle: productVariants.title, sku: productVariants.sku, imageUrl: productVariants.imageUrl, mediaUrls: products.mediaUrls, waiting, since: sql<string>`min(${stockAlerts.createdAt})` })
            .from(stockAlerts)
            .innerJoin(products, eq(products.id, stockAlerts.productId))
            .innerJoin(productVariants, eq(productVariants.id, stockAlerts.variantId))
            .where(and(inStore, sql`${stockAlerts.status} IN ('waiting', 'sending')`))
            .groupBy(productVariants.id, products.id)
            .orderBy(desc(waiting))
            .limit(100),
          tx
            .select({ id: stockAlerts.id, contact: stockAlerts.contact, channel: stockAlerts.channel, status: stockAlerts.status, note: stockAlerts.note, createdAt: stockAlerts.createdAt, notifiedAt: stockAlerts.notifiedAt, title: products.title, variantTitle: productVariants.title })
            .from(stockAlerts)
            .innerJoin(products, eq(products.id, stockAlerts.productId))
            .innerJoin(productVariants, eq(productVariants.id, stockAlerts.variantId))
            .where(and(inStore, wanted ? eq(stockAlerts.status, wanted) : undefined))
            .orderBy(desc(stockAlerts.createdAt))
            .limit(200),
        ]);
        return {
          success: true,
          totals,
          phone: Boolean(await alertPhoneAccount(tx, tenant.workspaceId)),
          products: groups.map(({ mediaUrls, imageUrl, ...g }) => ({ ...g, imageUrl: resolveMediaUrl(imageUrl || mediaUrls?.[0]) })),
          alerts: rows,
        };
      },
      storeId,
    );
  }

  @Delete("stock-alerts/:id")
  @RequirePermissions("products:write")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "alert id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const gone = await tx
          .delete(stockAlerts)
          .where(and(eq(stockAlerts.id, id), eq(stockAlerts.storeId, storeId), eq(stockAlerts.workspaceId, tenant.workspaceId)))
          .returning({ id: stockAlerts.id });
        if (!gone.length) throw new NotFoundException("This request was already removed.");
        return { success: true };
      },
      storeId,
    );
  }
}
