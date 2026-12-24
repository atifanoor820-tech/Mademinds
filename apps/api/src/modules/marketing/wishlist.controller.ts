import { createHmac } from "node:crypto";
import { BadRequestException, Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Req } from "@nestjs/common";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { CryptoService } from "../../common/crypto.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { getEnv } from "../../config/env";
import { DatabaseService } from "../../db";
import { products, wishlistItems } from "../../db/schema";
import { resolveActiveStoreId } from "../commerce/commerce-data";
import { CUSTOMER_TOKEN_HEADER, findCustomerSession } from "../storefront/customer-session";
import { resolveMediaUrl, resolvePublicStoreByKey } from "../storefront/storefront.controller";

export const MAX_WISHLIST = 200;

const ids = z.array(z.string().uuid()).max(MAX_WISHLIST).default([]);
const ChangeSchema = z.object({ visitorId: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/).optional(), add: ids, remove: ids });

const guestKey = (storeId: string, visitorId: string) => `v:${createHmac("sha256", getEnv().AUTH_SECRET).update(`wishlist:${storeId}:${visitorId}`).digest("hex").slice(0, 32)}`;

@Controller("api/v1")
export class WishlistController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
    private readonly crypto: CryptoService,
  ) {}

  /**
   * Adds and removes products and answers with the whole list, newest first. Without changes it only reads. A signed-in
   * shopper's list belongs to the account; the list the same browser had as a guest is then dropped (the page sends it in `add`).
   */
  @Post("public/store/:storeKey/wishlist")
  @HttpCode(200)
  @PublicRoute()
  async change(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = ChangeSchema.parse(rawBody ?? {});
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:wishlist", `${store.id}:${req.ip}`, 120, 300);
    if (!limit.allowed) throw new HttpException("Too many requests.", HttpStatus.TOO_MANY_REQUESTS);

    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const account = await findCustomerSession(tx, this.crypto, store.id, String(req.headers[CUSTOMER_TOKEN_HEADER] || ""));
        if (!account && !input.visitorId) throw new BadRequestException("A visitor id is required.");
        const guest = input.visitorId ? guestKey(store.id, input.visitorId) : "";
        const ownerKey = account ? `a:${account.id}` : guest;
        const mine = and(eq(wishlistItems.storeId, store.id), eq(wishlistItems.ownerKey, ownerKey));

        if (input.remove.length) await tx.delete(wishlistItems).where(and(mine, inArray(wishlistItems.productId, input.remove)));
        const wanted = [...new Set(input.add)].filter((id) => !input.remove.includes(id));
        if (wanted.length) {
          const real = await tx.select({ id: products.id }).from(products).where(and(eq(products.storeId, store.id), eq(products.status, "active"), inArray(products.id, wanted)));
          const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(wishlistItems).where(mine);
          const rows = real.slice(0, Math.max(0, MAX_WISHLIST - Number(n)));
          if (rows.length) {
            await tx
              .insert(wishlistItems)
              .values(rows.map((p) => ({ workspaceId: workspace.id, storeId: store.id, ownerKey, accountId: account?.id || null, productId: p.id })))
              .onConflictDoNothing();
          }
        }
        if (account && guest) await tx.delete(wishlistItems).where(and(eq(wishlistItems.storeId, store.id), eq(wishlistItems.ownerKey, guest)));

        const list = await tx
          .select({ productId: wishlistItems.productId })
          .from(wishlistItems)
          .innerJoin(products, eq(products.id, wishlistItems.productId))
          .where(and(mine, eq(products.status, "active")))
          .orderBy(desc(wishlistItems.createdAt), desc(wishlistItems.id));
        return { success: true, account: Boolean(account), productIds: list.map((r) => r.productId) };
      },
      store.id,
    );
  }

  /** What shoppers save most. */
  @Get("wishlists/summary")
  @RequirePermissions("products:read")
  async summary(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const inStore = and(eq(wishlistItems.workspaceId, tenant.workspaceId), eq(wishlistItems.storeId, storeId));
        const saves = sql<number>`count(*)::int`;
        const [[totals], rows] = await Promise.all([
          tx
            .select({
              saves,
              shoppers: sql<number>`count(DISTINCT ${wishlistItems.ownerKey})::int`,
              guests: sql<number>`(count(DISTINCT ${wishlistItems.ownerKey}) FILTER (WHERE ${isNull(wishlistItems.accountId)}))::int`,
            })
            .from(wishlistItems)
            .where(inStore),
          tx
            .select({
              productId: products.id,
              title: products.title,
              slug: products.slug,
              status: products.status,
              mediaUrls: products.mediaUrls,
              saves,
              lastSavedAt: sql<string>`max(${wishlistItems.createdAt})`,
              stock: sql<number>`(SELECT coalesce(sum(greatest(l.on_hand - l.reserved, 0)), 0)::int FROM inventory_levels l JOIN product_variants v ON v.id = l.variant_id WHERE v.product_id = ${products.id} AND v.is_active)`,
            })
            .from(wishlistItems)
            .innerJoin(products, eq(products.id, wishlistItems.productId))
            .where(inStore)
            .groupBy(products.id)
            .orderBy(desc(saves))
            .limit(100),
        ]);
        return { success: true, totals, products: rows.map(({ mediaUrls, ...r }) => ({ ...r, imageUrl: resolveMediaUrl(mediaUrls?.[0]) })) };
      },
      storeId,
    );
  }
}
