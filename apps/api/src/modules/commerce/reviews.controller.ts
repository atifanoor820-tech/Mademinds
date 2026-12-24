import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Req,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { R2StorageService } from "../../common/r2-storage.service";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { customers, messageOptouts, newsletterSubscribers, orderItems, orders, productReviews, products, stores } from "../../db/schema";
import type { FastifyRequest } from "fastify";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { assertUuid, resolveActiveStoreId } from "./commerce-data";

export const REVIEW_PHOTO_FOLDER = "review-photos";
const REVIEW_STATUSES = ["pending", "approved", "rejected", "spam"] as const;

export const SubscribeSchema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160), source: z.enum(["storefront", "checkout"]).catch("storefront") });

const SubmitReviewSchema = z.object({
  productId: z.string().uuid(),
  rating: z.coerce.number().int().min(1, "Rating must be 1–5.").max(5, "Rating must be 1–5."),
  title: z.string().trim().max(150).optional().default(""),
  body: z.string().trim().min(3, "Please write a few words about the product.").max(5000),
  authorName: z.string().trim().min(2, "Your name is required.").max(80),
  authorEmail: z
    .preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().email().max(160).optional()),
  orderNumber: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(40).optional(),
  mediaUrls: z.array(z.string().trim().max(1000)).max(5).optional().default([]),
});

const AdminCreateSchema = SubmitReviewSchema.omit({ orderNumber: true, phone: true }).extend({
  mediaUrls: z.array(z.string().trim().url().max(1000)).max(5).optional().default([]),
  status: z.enum(REVIEW_STATUSES).default("approved"),
  isVerifiedPurchase: z.boolean().optional().default(false),
});

const UpdateReviewSchema = z.object({
  status: z.enum(REVIEW_STATUSES).optional(),
  isFeatured: z.boolean().optional(),
  merchantReply: z.string().trim().max(3000).optional(),
});

const BulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  action: z.enum(["approve", "reject", "spam", "delete"]),
});

export function summarizeRatings(rows: Array<{ rating: number }>) {
  const distribution: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let sum = 0;
  for (const r of rows) {
    const k = String(Math.min(5, Math.max(1, Math.round(r.rating))));
    distribution[k] += 1;
    sum += Number(r.rating);
  }
  const count = rows.length;
  return { count, average: count ? Math.round((sum / count) * 10) / 10 : 0, distribution };
}

@Controller("api/v1")
export class ReviewsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
    private readonly redis: RedisService,
    private readonly r2: R2StorageService,
  ) {}

  private async storeSettings(storeId: string, workspaceId: string) {
    const [row] = await this.dbService.withTenant(workspaceId, (tx) => tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1), storeId);
    const s = ((row?.settings || {}) as Record<string, any>).reviews || {};
    return {
      autoPublish: s.autoPublish === "all" || s.autoPublish === "verified" ? String(s.autoPublish) : "none",
      minRatingToAutoPublish: Number(s.minRatingToAutoPublish || 4),
      requirePurchase: Boolean(s.requirePurchase),
    };
  }

  // ------------------------------------------------------------------ admin
  @Get("reviews")
  @RequirePermissions("products:read")
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query("status") status = "",
    @Query("productId") productId = "",
    @Query("rating") rating = "",
    @Query("q") q = "",
    @Query("page") page = "1",
  ) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const pg = Math.max(1, Number(page) || 1);
    const size = 50;
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const conds = [eq(productReviews.storeId, storeId)];
        if ((REVIEW_STATUSES as readonly string[]).includes(status)) conds.push(eq(productReviews.status, status));
        if (productId && /^[0-9a-f-]{36}$/i.test(productId)) conds.push(eq(productReviews.productId, productId));
        if (/^[1-5]$/.test(rating)) conds.push(eq(productReviews.rating, Number(rating)));
        const term = q.trim().slice(0, 100);
        if (term) {
          const like = `%${term.replace(/[%_]/g, "")}%`;
          conds.push(or(ilike(productReviews.body, like), ilike(productReviews.title, like), ilike(productReviews.authorName, like))!);
        }
        const where = and(...conds);
        const [rows, [{ total }], statusCounts, allRatings] = await Promise.all([
          tx
            .select({ review: productReviews, productTitle: products.title, productImage: sql<string | null>`(${products.mediaUrls}->>0)` })
            .from(productReviews)
            .innerJoin(products, eq(productReviews.productId, products.id))
            .where(where)
            .orderBy(desc(productReviews.createdAt))
            .limit(size)
            .offset((pg - 1) * size),
          tx.select({ total: sql<number>`count(*)::int` }).from(productReviews).where(where),
          tx
            .select({ status: productReviews.status, count: sql<number>`count(*)::int` })
            .from(productReviews)
            .where(eq(productReviews.storeId, storeId))
            .groupBy(productReviews.status),
          tx
            .select({ rating: productReviews.rating })
            .from(productReviews)
            .where(and(eq(productReviews.storeId, storeId), eq(productReviews.status, "approved"))),
        ]);
        return {
          success: true,
          reviews: rows.map((r) => ({ ...r.review, productTitle: r.productTitle, productImage: r.productImage })),
          total: Number(total),
          page: pg,
          pageSize: size,
          counts: Object.fromEntries(statusCounts.map((c) => [c.status, Number(c.count)])),
          summary: summarizeRatings(allRatings),
        };
      },
      storeId,
    );
  }

  @Post("reviews")
  @RequirePermissions("products:write")
  async adminCreate(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = AdminCreateSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [prod] = await tx.select({ id: products.id }).from(products).where(and(eq(products.id, input.productId), eq(products.storeId, storeId))).limit(1);
        if (!prod) throw new NotFoundException("Product not found in this store.");
        const [created] = await tx
          .insert(productReviews)
          .values({
            workspaceId: tenant.workspaceId,
            storeId,
            productId: input.productId,
            authorName: input.authorName,
            authorEmail: input.authorEmail || "",
            rating: input.rating,
            title: input.title,
            body: input.body,
            mediaUrls: input.mediaUrls,
            status: input.status,
            isVerifiedPurchase: input.isVerifiedPurchase,
            source: "admin",
          })
          .returning();
        return { success: true, review: created };
      },
      storeId,
    );
  }

  @Patch("reviews/:id")
  @RequirePermissions("products:write")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "review id");
    const input = UpdateReviewSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [updated] = await tx
          .update(productReviews)
          .set({
            ...(input.status ? { status: input.status } : {}),
            ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
            ...(input.merchantReply !== undefined
              ? { merchantReply: input.merchantReply, repliedAt: input.merchantReply ? new Date() : null }
              : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(productReviews.id, id), eq(productReviews.storeId, storeId)))
          .returning();
        if (!updated) throw new NotFoundException("Review not found.");
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "review.updated",
            entityType: "product_review",
            entityId: id,
            newValue: input,
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return { success: true, review: updated };
      },
      storeId,
    );
  }

  @Post("reviews/bulk")
  @RequirePermissions("products:write")
  async bulk(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = BulkSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const where = and(eq(productReviews.storeId, storeId), inArray(productReviews.id, input.ids));
        if (input.action === "delete") {
          const del = await tx.delete(productReviews).where(where).returning({ id: productReviews.id });
          return { success: true, affected: del.length };
        }
        const status = input.action === "approve" ? "approved" : input.action === "reject" ? "rejected" : "spam";
        const upd = await tx.update(productReviews).set({ status, updatedAt: new Date() }).where(where).returning({ id: productReviews.id });
        return { success: true, affected: upd.length };
      },
      storeId,
    );
  }

  @Delete("reviews/:id")
  @RequirePermissions("products:write")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "review id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const del = await tx.delete(productReviews).where(and(eq(productReviews.id, id), eq(productReviews.storeId, storeId))).returning({ id: productReviews.id });
        if (!del.length) throw new NotFoundException("Review not found.");
        return { success: true };
      },
      storeId,
    );
  }

  @Get("reviews/settings")
  @RequirePermissions("products:read")
  async getSettings(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return { success: true, settings: await this.storeSettings(storeId, tenant.workspaceId) };
  }

  @Patch("reviews/settings")
  @RequirePermissions("settings:manage")
  async updateSettings(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = z
      .object({
        autoPublish: z.enum(["none", "verified", "all"]),
        minRatingToAutoPublish: z.coerce.number().int().min(1).max(5),
        requirePurchase: z.boolean(),
      })
      .parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .update(stores)
          .set({ settings: sql`jsonb_set(coalesce(${stores.settings}, '{}'::jsonb), '{reviews}', ${JSON.stringify(input)}::jsonb, true)`, updatedAt: new Date() })
          .where(eq(stores.id, storeId)),
      storeId,
    );
    return { success: true, settings: input };
  }

  // ------------------------------------------------------------------ public
  @Get("public/store/:storeKey/products/:productId/reviews")
  @PublicRoute()
  async publicList(
    @Param("storeKey") storeKey: string,
    @Param("productId") productId: string,
    @Query("page") page = "1",
    @Query("sort") sort = "newest",
  ) {
    assertUuid(productId, "product id");
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const pg = Math.max(1, Number(page) || 1);
    const size = 10;
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const where = and(eq(productReviews.storeId, store.id), eq(productReviews.productId, productId), eq(productReviews.status, "approved"));
        const order =
          sort === "highest"
            ? [desc(productReviews.rating), desc(productReviews.createdAt)]
            : sort === "lowest"
              ? [productReviews.rating, desc(productReviews.createdAt)]
              : sort === "helpful"
                ? [desc(productReviews.helpfulCount), desc(productReviews.createdAt)]
                : [desc(productReviews.isFeatured), desc(productReviews.createdAt)];
        const [rows, ratings] = await Promise.all([
          tx.select().from(productReviews).where(where).orderBy(...order).limit(size).offset((pg - 1) * size),
          tx.select({ rating: productReviews.rating }).from(productReviews).where(where),
        ]);
        return {
          success: true,
          summary: summarizeRatings(ratings),
          requirePurchase: Boolean(((store.settings || {}) as Record<string, any>).reviews?.requirePurchase),
          page: pg,
          reviews: rows.map((r) => ({
            id: r.id,
            rating: r.rating,
            title: r.title,
            body: r.body,
            authorName: r.authorName,
            isVerifiedPurchase: r.isVerifiedPurchase,
            mediaUrls: r.mediaUrls,
            merchantReply: r.merchantReply || null,
            helpfulCount: r.helpfulCount,
            createdAt: r.createdAt,
          })),
        };
      },
      store.id,
    );
  }

  /** Average rating + count for many products at once (for product grids). */
  @Get("public/store/:storeKey/reviews/summary")
  @PublicRoute()
  async publicSummary(@Param("storeKey") storeKey: string) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const rows = await tx
          .select({
            productId: productReviews.productId,
            count: sql<number>`count(*)::int`,
            average: sql<number>`round(avg(${productReviews.rating})::numeric, 1)::float`,
          })
          .from(productReviews)
          .where(and(eq(productReviews.storeId, store.id), eq(productReviews.status, "approved")))
          .groupBy(productReviews.productId);
        return { success: true, products: rows };
      },
      store.id,
    );
  }

  /** "Email sign-up" component of a storefront. Answers the same for new and known addresses. */
  @Post("public/store/:storeKey/subscribe")
  @PublicRoute()
  async publicSubscribe(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const { email, source } = SubscribeSchema.parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:subscribe", `${store.id}:${req.ip}`, 10, 3600);
    if (!limit.allowed) throw new HttpException("Too many sign-ups from this device. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        await tx.insert(newsletterSubscribers).values({ workspaceId: workspace.id, storeId: store.id, email, source }).onConflictDoNothing();
        // Signing up again takes back an earlier unsubscribe.
        await tx
          .update(newsletterSubscribers)
          .set({ status: "active" })
          .where(and(eq(newsletterSubscribers.storeId, store.id), eq(newsletterSubscribers.email, email), eq(newsletterSubscribers.status, "unsubscribed")));
        await tx.delete(messageOptouts).where(and(eq(messageOptouts.storeId, store.id), eq(messageOptouts.contact, email)));
      },
      store.id,
    );
    return { success: true };
  }

  @Post("public/store/:storeKey/reviews")
  @PublicRoute()
  async publicSubmit(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = SubmitReviewSchema.parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:review", `${store.id}:${req.ip}`, 5, 3600);
    if (!limit.allowed) throw new HttpException("Too many reviews from this device. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    // Only photos uploaded through this store's own form, never a link to somewhere else.
    if (input.mediaUrls.some((u) => !this.r2.isOwnImageUrl(u, workspace.id, store.id, REVIEW_PHOTO_FOLDER))) {
      throw new BadRequestException("Please add your photos again.");
    }
    const settings = await this.storeSettings(store.id, workspace.id);

    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [prod] = await tx
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.id, input.productId), eq(products.storeId, store.id), eq(products.status, "active")))
          .limit(1);
        if (!prod) throw new NotFoundException("Product not found.");

        // Verified purchase: order number + matching phone/email + the order contains this product.
        let verifiedOrderId: string | null = null;
        let customerId: string | null = null;
        if (input.orderNumber && (input.phone || input.authorEmail)) {
          const [ord] = await tx
            .select({ id: orders.id, customerId: orders.customerId, snap: orders.shippingSnapshot })
            .from(orders)
            .where(and(eq(orders.storeId, store.id), eq(orders.orderNumber, input.orderNumber.trim().toUpperCase())))
            .limit(1);
          if (ord) {
            const snap = (ord.snap || {}) as Record<string, string>;
            const digits = (s: string) => String(s || "").replace(/\D/g, "").slice(-10);
            const phoneOk = input.phone && digits(snap.phone) && digits(snap.phone) === digits(input.phone);
            const emailOk = input.authorEmail && String(snap.email || "").toLowerCase() === input.authorEmail.toLowerCase();
            if (phoneOk || emailOk) {
              const [line] = await tx
                .select({ id: orderItems.id })
                .from(orderItems)
                .where(and(eq(orderItems.orderId, ord.id), eq(orderItems.productId, input.productId)))
                .limit(1);
              if (line) {
                verifiedOrderId = ord.id;
                customerId = ord.customerId;
              }
            }
          }
        }
        if (settings.requirePurchase && !verifiedOrderId) {
          throw new BadRequestException("Only verified buyers can review this product. Enter your order number and phone.");
        }
        if (verifiedOrderId) {
          const [dupe] = await tx
            .select({ id: productReviews.id })
            .from(productReviews)
            .where(and(eq(productReviews.orderId, verifiedOrderId), eq(productReviews.productId, input.productId)))
            .limit(1);
          if (dupe) throw new BadRequestException("You have already reviewed this product for this order.");
        }
        if (!customerId && input.authorEmail) {
          const [cust] = await tx
            .select({ id: customers.id })
            .from(customers)
            .where(and(eq(customers.storeId, store.id), eq(customers.email, input.authorEmail.toLowerCase())))
            .limit(1);
          customerId = cust?.id || null;
        }

        const autoApprove =
          input.rating >= settings.minRatingToAutoPublish &&
          (settings.autoPublish === "all" || (settings.autoPublish === "verified" && Boolean(verifiedOrderId)));

        const [created] = await tx
          .insert(productReviews)
          .values({
            workspaceId: workspace.id,
            storeId: store.id,
            productId: input.productId,
            customerId,
            orderId: verifiedOrderId,
            authorName: input.authorName,
            authorEmail: input.authorEmail || "",
            rating: input.rating,
            title: input.title,
            body: input.body,
            mediaUrls: input.mediaUrls,
            status: autoApprove ? "approved" : "pending",
            isVerifiedPurchase: Boolean(verifiedOrderId),
            source: "storefront",
          })
          .returning();

        return {
          success: true,
          review: { id: created.id, status: created.status, isVerifiedPurchase: created.isVerifiedPurchase },
          message: created.status === "approved" ? "Thanks! Your review is live." : "Thanks! Your review will appear after moderation.",
        };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/reviews/:id/helpful")
  @PublicRoute()
  async publicHelpful(@Param("storeKey") storeKey: string, @Param("id") id: string, @Req() req: FastifyRequest) {
    assertUuid(id, "review id");
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:review-helpful", `${id}:${req.ip}`, 1, 86400);
    if (!limit.allowed) return { success: true, alreadyCounted: true };
    await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        tx
          .update(productReviews)
          .set({ helpfulCount: sql`${productReviews.helpfulCount} + 1` })
          .where(and(eq(productReviews.id, id), eq(productReviews.storeId, store.id), eq(productReviews.status, "approved"))),
      store.id,
    );
    return { success: true };
  }
}
