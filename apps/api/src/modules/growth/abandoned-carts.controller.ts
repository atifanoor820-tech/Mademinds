import { randomBytes } from "node:crypto";
import { BadRequestException, Body, Controller, Get, HttpException, HttpStatus, NotFoundException, Param, Post, Query, Req } from "@nestjs/common";
import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { abandonedCheckouts, messageJobs, orders, products, productVariants, stores, type AbandonedItem } from "../../db/schema";
import { resolveActiveStoreId } from "../commerce/commerce-data";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { addOptouts, optoutContact } from "./cart-recovery";
import { loadPricing, PricingQuery, priceLines } from "./pricing-context";

const blank = (v: unknown) => (typeof v === "string" && !v.trim() ? undefined : v);
const CaptureSchema = PricingQuery.extend({
  cartToken: z.string().trim().regex(/^[A-Za-z0-9_-]{16,64}$/),
  customerName: z.string().trim().max(120).optional().default(""),
  phone: z.preprocess(blank, z.string().trim().max(40).optional()),
  email: z.preprocess(blank, z.string().trim().toLowerCase().max(160).email().optional()),
  city: z.string().trim().max(120).optional().default(""),
  lang: z.string().trim().max(10).optional().default(""),
  items: z
    .array(z.object({ productId: z.string().uuid(), variantId: z.string().uuid().nullable().optional(), quantity: z.coerce.number().int().min(1).max(999) }))
    .min(1)
    .max(50),
});
const TokenSchema = z.string().trim().regex(/^[A-Za-z0-9_-]{20,64}$/);

@Controller("api/v1")
export class AbandonedCartsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  private async limit(name: string, key: string, max: number, seconds: number) {
    const r = await this.redis.checkRateLimit(name, key, max, seconds);
    if (!r.allowed) throw new HttpException("Too many requests.", HttpStatus.TOO_MANY_REQUESTS);
  }

  /** The checkout page sends the cart here once the shopper typed a phone number or email. */
  @Post("public/store/:storeKey/abandoned-cart")
  @PublicRoute()
  async capture(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = CaptureSchema.parse(rawBody);
    const phone = input.phone && optoutContact(input.phone).length >= 7 ? input.phone : "";
    const email = input.email || "";
    if (!phone && !email) return { success: true, saved: false };
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    await this.limit("public:abandoned-cart", `${store.id}:${req.ip}`, 40, 600);

    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const ids = [...new Set(input.items.map((i) => i.productId))];
        const [productRows, variantRows, pricing] = await Promise.all([
          tx.select().from(products).where(and(eq(products.storeId, store.id), inArray(products.id, ids), eq(products.status, "active"))),
          tx.select().from(productVariants).where(and(eq(productVariants.storeId, store.id), inArray(productVariants.productId, ids))),
          loadPricing(tx, { store, workspace, query: input, shipping: Boolean(input.countryCode) }),
        ]);
        const lines = input.items.flatMap((i) => {
          const p = productRows.find((r) => r.id === i.productId);
          const v = variantRows.find((r) => r.id === i.variantId && r.productId === i.productId);
          if (!p) return [];
          return [{ product: p, variant: v, productId: p.id, variantId: v?.id || null, quantity: i.quantity, unitPriceMinor: Number(v?.priceMinor || p.basePriceMinor || 0) }];
        });
        if (!lines.length) return { success: true, saved: false };
        const items: AbandonedItem[] = priceLines(pricing, lines).map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          title: l.product.title,
          variantTitle: l.variant?.title || "",
          quantity: l.quantity,
          unitPriceMinor: l.unitPriceMinor,
          image: l.variant?.imageUrl || l.product.mediaUrls?.[0] || "",
        }));
        const values = {
          customerName: input.customerName,
          phone,
          email,
          city: input.city,
          lang: input.lang,
          currencyCode: pricing.currency,
          subtotalMinor: items.reduce((s, i) => s + i.unitPriceMinor * i.quantity, 0),
          items,
          lastActivityAt: new Date(),
        };
        // A cart that was already ordered is never opened again.
        await tx
          .insert(abandonedCheckouts)
          .values({ ...values, workspaceId: workspace.id, storeId: store.id, cartToken: input.cartToken, recoveryToken: randomBytes(24).toString("base64url") })
          .onConflictDoUpdate({
            target: [abandonedCheckouts.storeId, abandonedCheckouts.cartToken],
            set: values,
            setWhere: eq(abandonedCheckouts.status, "open"),
          });
        return { success: true, saved: true };
      },
      store.id,
    );
  }

  /** Opened from a reminder: gives the cart back so the shopper can go on. No contact details are returned. */
  @Get("public/store/:storeKey/recover/:token")
  @PublicRoute()
  async recover(@Param("storeKey") storeKey: string, @Param("token") rawToken: string, @Req() req: FastifyRequest) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    await this.limit("public:cart-recover", `${store.id}:${req.ip}`, 30, 600);
    const token = TokenSchema.safeParse(rawToken);
    if (!token.success) throw new NotFoundException("This cart link is not valid.");
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [cart] = await tx
          .update(abandonedCheckouts)
          .set({ linkOpenedAt: sql`coalesce(${abandonedCheckouts.linkOpenedAt}, now())` })
          .where(and(eq(abandonedCheckouts.storeId, store.id), eq(abandonedCheckouts.recoveryToken, token.data)))
          .returning();
        if (!cart) throw new NotFoundException("This cart link is not valid.");
        return {
          success: true,
          open: cart.status === "open",
          cartToken: cart.cartToken,
          items: cart.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
        };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/unsubscribe")
  @PublicRoute()
  async unsubscribe(@Param("storeKey") storeKey: string, @Body() body: { token?: string }, @Req() req: FastifyRequest) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    await this.limit("public:unsubscribe", `${store.id}:${req.ip}`, 20, 600);
    const token = TokenSchema.safeParse(body?.token);
    if (!token.success) throw new BadRequestException("This link is not valid.");
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [cart] = await tx.select().from(abandonedCheckouts).where(and(eq(abandonedCheckouts.storeId, store.id), eq(abandonedCheckouts.recoveryToken, token.data))).limit(1);
        if (!cart) throw new BadRequestException("This link is not valid.");
        await addOptouts(tx, workspace.id, store.id, [cart.phone, cart.email]);
        return { success: true };
      },
      store.id,
    );
  }

  // ------------------------------------------------------------------ admin
  @Get("abandoned-carts")
  @RequirePermissions("orders:read")
  async list(@CurrentTenant() tenant: TenantContext, @Query("status") status = "", @Query("days") daysRaw = "30") {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const days = Math.min(365, Math.max(1, Number(daysRaw) || 30));
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const since = sql`${abandonedCheckouts.createdAt} > now() - make_interval(days => ${days}::int)`;
        // Someone who is still typing is not an abandoned cart yet.
        const settled = or(sql`${abandonedCheckouts.status} <> 'open'`, lt(abandonedCheckouts.lastActivityAt, new Date(Date.now() - 15 * 60_000)));
        const inScope = and(eq(abandonedCheckouts.storeId, storeId), since, settled);
        const wanted = (["open", "recovered", "converted"] as const).find((s) => s === status);
        const [rows, [totals], [store]] = await Promise.all([
          tx
            .select({ cart: abandonedCheckouts, orderNumber: orders.orderNumber })
            .from(abandonedCheckouts)
            .leftJoin(orders, eq(abandonedCheckouts.orderId, orders.id))
            .where(and(inScope, wanted ? eq(abandonedCheckouts.status, wanted) : sql`${abandonedCheckouts.status} <> 'converted'`))
            .orderBy(desc(abandonedCheckouts.lastActivityAt))
            .limit(300),
          tx
            .select({
              open: sql<number>`count(*) FILTER (WHERE ${abandonedCheckouts.status} = 'open')::int`,
              recovered: sql<number>`count(*) FILTER (WHERE ${abandonedCheckouts.status} = 'recovered')::int`,
              reminded: sql<number>`count(*) FILTER (WHERE ${abandonedCheckouts.remindersSent} > 0)::int`,
              // In the store's own currency: carts in another currency are counted but not added up.
              openMinor: sql<string>`coalesce(sum(${abandonedCheckouts.subtotalMinor}) FILTER (WHERE ${abandonedCheckouts.status} = 'open' AND ${abandonedCheckouts.currencyCode} = ${stores.currencyCode}), 0)`,
              recoveredMinor: sql<string>`coalesce(sum(${abandonedCheckouts.subtotalMinor}) FILTER (WHERE ${abandonedCheckouts.status} = 'recovered' AND ${abandonedCheckouts.currencyCode} = ${stores.currencyCode}), 0)`,
            })
            .from(abandonedCheckouts)
            .innerJoin(stores, eq(abandonedCheckouts.storeId, stores.id))
            .where(inScope),
          tx.select({ currencyCode: stores.currencyCode }).from(stores).where(eq(stores.id, storeId)).limit(1),
        ]);
        const jobs = rows.length
          ? await tx
              .select({ cartId: messageJobs.abandonedCheckoutId, status: messageJobs.status, note: messageJobs.note, runAt: messageJobs.runAt })
              .from(messageJobs)
              .where(inArray(messageJobs.abandonedCheckoutId, rows.map((r) => r.cart.id)))
              .orderBy(messageJobs.runAt)
          : [];
        return {
          success: true,
          currencyCode: store?.currencyCode || "USD",
          totals: { ...totals, openMinor: Number(totals?.openMinor || 0), recoveredMinor: Number(totals?.recoveredMinor || 0) },
          carts: rows.map(({ cart, orderNumber }) => ({
            ...cart,
            recoveryToken: undefined,
            cartToken: undefined,
            orderNumber,
            messages: jobs.filter((j) => j.cartId === cart.id),
          })),
        };
      },
      storeId,
    );
  }
}
