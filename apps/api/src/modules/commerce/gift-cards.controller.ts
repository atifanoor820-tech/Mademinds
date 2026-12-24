import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { assertPlanFeature } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { customers, giftCards, giftCardTransactions, stores } from "../../db/schema";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import {
  formatMoneyMinor,
  generateGiftCardCode,
  giftCardUsableReason,
  maskGiftCardCode,
  normalizeGiftCardCode,
} from "./commerce-engine";
import { assertUuid, resolveActiveStoreId } from "./commerce-data";
import { EmailTemplatesService } from "./email-templates.service";

const IssueSchema = z.object({
  valueMinor: z.coerce.number().int().min(100, "Gift card value is too small.").max(100_000_000),
  code: z.string().trim().max(40).optional(),
  customerId: z.string().uuid().nullable().optional(),
  recipientName: z.string().trim().max(120).optional().default(""),
  recipientEmail: z
    .preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().email().max(160).optional()),
  note: z.string().trim().max(500).optional().default(""),
  expiresAt: z.string().datetime().nullable().optional(),
  sendEmail: z.boolean().optional().default(false),
  quantity: z.coerce.number().int().min(1).max(200).optional().default(1),
});

const UpdateSchema = z.object({
  status: z.enum(["active", "disabled"]).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  note: z.string().trim().max(500).optional(),
  recipientName: z.string().trim().max(120).optional(),
  recipientEmail: z.string().trim().max(160).optional(),
});

const AdjustSchema = z.object({
  amountMinor: z.coerce.number().int().refine((n) => n !== 0, "Adjustment cannot be zero."),
  note: z.string().trim().min(2, "Please add a reason for the adjustment.").max(300),
});

function publicCard(c: typeof giftCards.$inferSelect, revealCode = false) {
  return {
    ...c,
    code: revealCode ? c.code : maskGiftCardCode(c.code),
    maskedCode: maskGiftCardCode(c.code),
  };
}

@Controller("api/v1")
export class GiftCardsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
    private readonly redis: RedisService,
    @Optional() private readonly emails?: EmailTemplatesService,
  ) {}

  @Get("gift-cards")
  @RequirePermissions("orders:read")
  async list(@CurrentTenant() tenant: TenantContext, @Query("status") status = "", @Query("q") q = "") {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const conds = [eq(giftCards.storeId, storeId)];
        if (status === "active" || status === "disabled") conds.push(eq(giftCards.status, status));
        if (status === "used_up") conds.push(eq(giftCards.balanceMinor, 0));
        if (status === "expired") conds.push(sql`${giftCards.expiresAt} < now()`);
        const term = q.trim().replace(/[%_]/g, "").slice(0, 60);
        if (term) {
          conds.push(
            or(
              ilike(giftCards.lastFour, `%${term.slice(-4).toUpperCase()}%`),
              ilike(giftCards.recipientEmail, `%${term}%`),
              ilike(giftCards.recipientName, `%${term}%`),
            )!,
          );
        }
        const rows = await tx
          .select({ card: giftCards, customerName: customers.fullName })
          .from(giftCards)
          .leftJoin(customers, eq(giftCards.customerId, customers.id))
          .where(and(...conds))
          .orderBy(desc(giftCards.createdAt))
          .limit(500);
        const [totals] = await tx
          .select({
            count: sql<number>`count(*)::int`,
            issuedMinor: sql<number>`coalesce(sum(${giftCards.initialValueMinor}), 0)::bigint`,
            outstandingMinor: sql<number>`coalesce(sum(case when ${giftCards.status} = 'active' then ${giftCards.balanceMinor} else 0 end), 0)::bigint`,
          })
          .from(giftCards)
          .where(eq(giftCards.storeId, storeId));
        return {
          success: true,
          giftCards: rows.map((r) => ({ ...publicCard(r.card), customerName: r.customerName })),
          totals: {
            count: Number(totals?.count || 0),
            issuedMinor: Number(totals?.issuedMinor || 0),
            outstandingMinor: Number(totals?.outstandingMinor || 0),
          },
        };
      },
      storeId,
    );
  }

  @Get("gift-cards/:id")
  @RequirePermissions("orders:read")
  async getOne(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "gift card id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [card] = await tx.select().from(giftCards).where(and(eq(giftCards.id, id), eq(giftCards.storeId, storeId))).limit(1);
        if (!card) throw new NotFoundException("Gift card not found.");
        const txns = await tx
          .select()
          .from(giftCardTransactions)
          .where(eq(giftCardTransactions.giftCardId, id))
          .orderBy(desc(giftCardTransactions.createdAt))
          .limit(200);
        return { success: true, giftCard: publicCard(card), transactions: txns };
      },
      storeId,
    );
  }

  @Post("gift-cards")
  @RequirePermissions("orders:write")
  async issue(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = IssueSchema.parse(rawBody);
    if (input.code && input.quantity > 1) throw new BadRequestException("A custom code can only be used for a single gift card.");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const created = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await assertPlanFeature(tx, tenant.workspaceId, "giftCards", "gift cards");
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        if (!store) throw new NotFoundException("Store not found.");
        if (input.customerId) {
          const [cust] = await tx.select({ id: customers.id }).from(customers).where(and(eq(customers.id, input.customerId), eq(customers.storeId, storeId))).limit(1);
          if (!cust) throw new BadRequestException("Customer not found in this store.");
        }
        const out: Array<typeof giftCards.$inferSelect> = [];
        for (let i = 0; i < input.quantity; i += 1) {
          const code = input.code ? normalizeGiftCardCode(input.code) : generateGiftCardCode();
          if (code.replace(/-/g, "").length < 8) throw new BadRequestException("Gift card codes need at least 8 letters/numbers.");
          const [dupe] = await tx.select({ id: giftCards.id }).from(giftCards).where(and(eq(giftCards.storeId, storeId), eq(giftCards.code, code))).limit(1);
          if (dupe) {
            if (input.code) throw new BadRequestException("That gift card code is already in use.");
            i -= 1; // astronomically unlikely collision: just draw again
            continue;
          }
          const [card] = await tx
            .insert(giftCards)
            .values({
              workspaceId: tenant.workspaceId,
              storeId,
              code,
              lastFour: code.replace(/-/g, "").slice(-4),
              initialValueMinor: input.valueMinor,
              balanceMinor: input.valueMinor,
              currencyCode: store.currencyCode || tenant.defaultCurrency,
              customerId: input.customerId || null,
              recipientName: input.recipientName,
              recipientEmail: input.recipientEmail || "",
              note: input.note,
              expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
              createdBy: tenant.userId,
            })
            .returning();
          await tx.insert(giftCardTransactions).values({
            workspaceId: tenant.workspaceId,
            giftCardId: card.id,
            kind: "issue",
            amountMinor: input.valueMinor,
            balanceAfterMinor: input.valueMinor,
            note: input.note || "Issued from admin",
            actorId: tenant.userId,
          });
          out.push(card);
        }
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "gift_card.issued",
            entityType: "gift_card",
            entityId: out[0]?.id,
            newValue: { count: out.length, valueMinor: input.valueMinor, lastFour: out.map((c) => c.lastFour) },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return out;
      },
      storeId,
    );

    let emailed = 0;
    if (input.sendEmail && input.recipientEmail && this.emails) {
      for (const card of created) {
        const res = await this.sendCardEmail(tenant.workspaceId, storeId, card).catch(() => ({ sent: false }));
        if (res.sent) emailed += 1;
      }
    }
    // Full codes are shown exactly once, right after issuing.
    return { success: true, giftCards: created.map((c) => publicCard(c, true)), emailed };
  }

  @Patch("gift-cards/:id")
  @RequirePermissions("orders:write")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "gift card id");
    const input = UpdateSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [updated] = await tx
          .update(giftCards)
          .set({
            ...(input.status ? { status: input.status } : {}),
            ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null } : {}),
            ...(input.note !== undefined ? { note: input.note } : {}),
            ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
            ...(input.recipientEmail !== undefined ? { recipientEmail: input.recipientEmail } : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(giftCards.id, id), eq(giftCards.storeId, storeId)))
          .returning();
        if (!updated) throw new NotFoundException("Gift card not found.");
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "gift_card.updated",
            entityType: "gift_card",
            entityId: id,
            newValue: input,
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return { success: true, giftCard: publicCard(updated) };
      },
      storeId,
    );
  }

  @Post("gift-cards/:id/adjust")
  @RequirePermissions("orders:write")
  async adjust(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "gift card id");
    const input = AdjustSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const locked = await tx.execute(sql`SELECT id, balance_minor FROM gift_cards WHERE id = ${id} AND store_id = ${storeId} FOR UPDATE`);
        const row = (locked as any[])[0];
        if (!row) throw new NotFoundException("Gift card not found.");
        const next = Number(row.balance_minor) + input.amountMinor;
        if (next < 0) throw new BadRequestException("Adjustment would make the balance negative.");
        const [updated] = await tx.update(giftCards).set({ balanceMinor: next, updatedAt: new Date() }).where(eq(giftCards.id, id)).returning();
        await tx.insert(giftCardTransactions).values({
          workspaceId: tenant.workspaceId,
          giftCardId: id,
          kind: "adjust",
          amountMinor: input.amountMinor,
          balanceAfterMinor: next,
          note: input.note,
          actorId: tenant.userId,
        });
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "gift_card.adjusted",
            entityType: "gift_card",
            entityId: id,
            previousValue: { balanceMinor: Number(row.balance_minor) },
            newValue: { balanceMinor: next, note: input.note },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return { success: true, giftCard: publicCard(updated) };
      },
      storeId,
    );
  }

  @Post("gift-cards/:id/send")
  @RequirePermissions("orders:write")
  async resend(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "gift card id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const [card] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) => tx.select().from(giftCards).where(and(eq(giftCards.id, id), eq(giftCards.storeId, storeId))).limit(1),
      storeId,
    );
    if (!card) throw new NotFoundException("Gift card not found.");
    if (!card.recipientEmail) throw new BadRequestException("Add a recipient email first.");
    if (!this.emails) throw new BadRequestException("Email is not configured.");
    const res = await this.sendCardEmail(tenant.workspaceId, storeId, card);
    return { success: res.sent, message: res.sent ? `Gift card emailed to ${card.recipientEmail}.` : res.reason };
  }

  private async sendCardEmail(workspaceId: string, storeId: string, card: typeof giftCards.$inferSelect) {
    const ctx = await this.emails!.storeVariables(workspaceId, storeId);
    return this.emails!.sendEvent({
      workspaceId,
      storeId,
      eventKey: "gift_card_issued",
      to: card.recipientEmail,
      variables: {
        ...(ctx?.vars || {}),
        recipient_name: card.recipientName || "there",
        gift_card_code: card.code,
        gift_card_value: formatMoneyMinor(card.balanceMinor, card.currencyCode),
        expires_on: card.expiresAt ? card.expiresAt.toISOString().slice(0, 10) : "Never",
        note: card.note,
      },
    });
  }

  // ------------------------------------------------------------------ public
  /** Balance check from the storefront. Strictly rate limited against code guessing. */
  @Post("public/store/:storeKey/gift-cards/balance")
  @PublicRoute()
  async publicBalance(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = z.object({ code: z.string().trim().min(8).max(40) }).parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:giftcard", `${store.id}:${req.ip}`, 10, 900);
    if (!limit.allowed) throw new HttpException("Too many gift card lookups. Try again in a few minutes.", HttpStatus.TOO_MANY_REQUESTS);
    const code = normalizeGiftCardCode(input.code);
    const [card] = await this.dbService.withTenant(
      workspace.id,
      (tx) => tx.select().from(giftCards).where(and(eq(giftCards.storeId, store.id), eq(giftCards.code, code))).limit(1),
      store.id,
    );
    if (!card) throw new NotFoundException("Gift card not found. Check the code and try again.");
    const reason = giftCardUsableReason(
      { id: card.id, code: card.code, balanceMinor: card.balanceMinor, status: card.status, expiresAt: card.expiresAt, currencyCode: card.currencyCode },
      store.currencyCode || card.currencyCode,
    );
    return {
      success: true,
      giftCard: {
        maskedCode: maskGiftCardCode(card.code),
        balanceMinor: card.balanceMinor,
        currencyCode: card.currencyCode,
        expiresAt: card.expiresAt,
        usable: !reason,
        reason,
      },
    };
  }
}
