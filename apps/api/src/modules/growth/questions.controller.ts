import { BadRequestException, Body, Controller, Delete, Get, HttpException, HttpStatus, NotFoundException, Optional, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { loadEntitlements } from "../../common/plan-limits";
import { R2StorageService } from "../../common/r2-storage.service";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { notifications, productQuestions, products } from "../../db/schema";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { EmailTemplatesService } from "../commerce/email-templates.service";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { REVIEW_PHOTO_FOLDER } from "../commerce/reviews.controller";

const AskSchema = z.object({
  question: z.string().trim().min(5, "Please write your question.").max(1000),
  authorName: z.string().trim().min(2, "Your name is required.").max(80),
  authorEmail: z.preprocess((v) => (typeof v === "string" && !v.trim() ? undefined : v), z.string().trim().toLowerCase().email().max(160).optional()),
});
const AnswerSchema = z.object({
  answer: z.string().trim().max(3000).optional(),
  status: z.enum(["pending", "published", "hidden"]).optional(),
});
const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

@Controller("api/v1")
export class QuestionsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
    private readonly r2: R2StorageService,
    @Optional() private readonly emails?: EmailTemplatesService,
  ) {}

  // ------------------------------------------------------------------ admin
  @Get("product-questions")
  @RequirePermissions("products:read")
  async list(@CurrentTenant() tenant: TenantContext, @Query("status") status = "", @Query("page") page = "1") {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const pg = Math.max(1, Number(page) || 1);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const wanted = (["pending", "published", "hidden"] as const).find((s) => s === status);
        const [rows, counts] = await Promise.all([
          tx
            .select({ question: productQuestions, productTitle: products.title })
            .from(productQuestions)
            .innerJoin(products, eq(productQuestions.productId, products.id))
            .where(and(eq(productQuestions.storeId, storeId), wanted ? eq(productQuestions.status, wanted) : undefined))
            .orderBy(desc(productQuestions.createdAt))
            .limit(50)
            .offset((pg - 1) * 50),
          tx.select({ status: productQuestions.status, count: sql<number>`count(*)::int` }).from(productQuestions).where(eq(productQuestions.storeId, storeId)).groupBy(productQuestions.status),
        ]);
        return { success: true, questions: rows.map((r) => ({ ...r.question, productTitle: r.productTitle })), counts: Object.fromEntries(counts.map((c) => [c.status, c.count])), page: pg, pageSize: 50 };
      },
      storeId,
    );
  }

  @Patch("product-questions/:id")
  @RequirePermissions("products:write")
  async answer(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "question id");
    const input = AnswerSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const { before, after, product } = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [before] = await tx.select().from(productQuestions).where(and(eq(productQuestions.id, id), eq(productQuestions.storeId, storeId))).limit(1);
        if (!before) throw new NotFoundException("Question not found.");
        const answer = input.answer ?? before.answer;
        // Answering a new question also publishes it.
        const status = input.status || (input.answer && before.status === "pending" ? "published" : before.status);
        const [after] = await tx
          .update(productQuestions)
          .set({ answer, status, ...(input.answer !== undefined ? { answeredAt: input.answer ? new Date() : null, answeredBy: input.answer ? tenant.userId : null } : {}) })
          .where(eq(productQuestions.id, id))
          .returning();
        const [product] = await tx.select({ title: products.title, slug: products.slug }).from(products).where(eq(products.id, before.productId)).limit(1);
        return { before, after, product };
      },
      storeId,
    );
    let emailed = false;
    if (this.emails && input.answer && !before.answer && after.status === "published" && after.authorEmail) {
      const ctx = await this.emails.storeVariables(tenant.workspaceId, storeId);
      const res = await this.emails
        .sendEvent({
          workspaceId: tenant.workspaceId,
          storeId,
          eventKey: "question_answered",
          to: after.authorEmail,
          variables: {
            ...(ctx?.vars || {}),
            customer_name: after.authorName || "there",
            product_title: product?.title || "",
            question: after.question,
            answer: after.answer,
            product_url: `${String(ctx?.vars.store_url || "")}/products/${encodeURIComponent(product?.slug || "")}`,
          },
        })
        .catch(() => ({ sent: false }));
      emailed = res.sent;
    }
    return { success: true, question: after, emailed };
  }

  @Delete("product-questions/:id")
  @RequirePermissions("products:write")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "question id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const gone = await tx.delete(productQuestions).where(and(eq(productQuestions.id, id), eq(productQuestions.storeId, storeId))).returning({ id: productQuestions.id });
        if (!gone.length) throw new NotFoundException("Question not found.");
        return { success: true };
      },
      storeId,
    );
  }

  // ------------------------------------------------------------------ public
  @Get("public/store/:storeKey/products/:productId/questions")
  @PublicRoute()
  async publicList(@Param("storeKey") storeKey: string, @Param("productId") productId: string) {
    assertUuid(productId, "product id");
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const { entitlements } = await loadEntitlements(tx, workspace.id);
        const rows = await tx
          .select({ id: productQuestions.id, question: productQuestions.question, answer: productQuestions.answer, authorName: productQuestions.authorName, createdAt: productQuestions.createdAt, answeredAt: productQuestions.answeredAt })
          .from(productQuestions)
          .where(and(eq(productQuestions.storeId, store.id), eq(productQuestions.productId, productId), eq(productQuestions.status, "published")))
          .orderBy(desc(productQuestions.createdAt))
          .limit(50);
        return { success: true, canAsk: entitlements.productQuestions, canAddPhotos: entitlements.reviewPhotos, questions: rows };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/products/:productId/questions")
  @PublicRoute()
  async ask(@Param("storeKey") storeKey: string, @Param("productId") productId: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    assertUuid(productId, "product id");
    const input = AskSchema.parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:question", `${store.id}:${req.ip}`, 5, 3600);
    if (!limit.allowed) throw new HttpException("Too many questions from this device. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const { entitlements } = await loadEntitlements(tx, workspace.id);
        if (!entitlements.productQuestions) throw new BadRequestException("This store does not take product questions.");
        const [product] = await tx.select({ title: products.title }).from(products).where(and(eq(products.id, productId), eq(products.storeId, store.id), eq(products.status, "active"))).limit(1);
        if (!product) throw new NotFoundException("Product not found.");
        await tx.insert(productQuestions).values({ workspaceId: workspace.id, storeId: store.id, productId, question: input.question, authorName: input.authorName, authorEmail: input.authorEmail || "" });
        await tx.insert(notifications).values({ workspaceId: workspace.id, storeId: store.id, category: "system", severity: "info", title: `New question about ${product.title}`.slice(0, 200), body: input.question.slice(0, 300), actionUrl: "/reviews?tab=questions" });
      },
      store.id,
    );
    return { success: true, message: "Thanks! Your question will appear here once the store answers it." };
  }

  /** One photo for a review. The review form sends the address it returns. */
  @Post("public/store/:storeKey/review-photos")
  @PublicRoute()
  async uploadPhoto(@Param("storeKey") storeKey: string, @Req() req: FastifyRequest) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:review-photo", `${store.id}:${req.ip}`, 15, 3600);
    if (!limit.allowed) throw new HttpException("Too many photos from this device. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    const { entitlements } = await this.dbService.withTenant(workspace.id, (tx) => loadEntitlements(tx, workspace.id), store.id);
    if (!entitlements.reviewPhotos) throw new BadRequestException("This store does not take review photos.");
    if (typeof req.file !== "function" || !req.isMultipart()) throw new BadRequestException("Choose a photo.");
    const part = await req.file({ limits: { files: 1, fileSize: MAX_PHOTO_BYTES } });
    if (!part) throw new BadRequestException("Choose a photo.");
    const buffer = await part.toBuffer().catch(() => {
      throw new BadRequestException("The photo is too big. The limit is 6 MB.");
    });
    const { url } = await this.r2.uploadImage({ workspaceId: workspace.id, storeId: store.id, folder: REVIEW_PHOTO_FOLDER, mimeType: part.mimetype, buffer });
    return { success: true, url };
  }
}
