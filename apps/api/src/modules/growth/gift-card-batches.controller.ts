import { BadRequestException, Body, Controller, Get, NotFoundException, Optional, Param, Post, Res } from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { assertPlanFeature } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { giftCardBatches, giftCards, giftCardTransactions, stores } from "../../db/schema";
import { csvCell, formatMoneyMinor, generateGiftCardCode } from "../commerce/commerce-engine";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { EmailTemplatesService } from "../commerce/email-templates.service";

const value = z.coerce.number().int().min(100, "Gift card value is too small.").max(100_000_000);
const BatchSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    valueMinor: value,
    /** Same value for everyone… */
    quantity: z.coerce.number().int().min(1).max(5000).optional(),
    /** …or one card per person, each with an optional value of their own. */
    recipients: z
      .array(z.object({ name: z.string().trim().max(120).default(""), email: z.string().trim().toLowerCase().email().max(160), valueMinor: value.optional() }))
      .max(2000)
      .default([]),
    expiresAt: z.string().datetime().nullable().default(null),
    note: z.string().trim().max(500).default(""),
    sendEmail: z.boolean().default(false),
  })
  .refine((b) => b.recipients.length || b.quantity, "Enter how many cards you need, or add recipients.");

@Controller("api/v1/gift-card-batches")
export class GiftCardBatchesController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
    @Optional() private readonly emails?: EmailTemplatesService,
  ) {}

  @Get()
  @RequirePermissions("orders:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => ({ success: true, batches: await tx.select().from(giftCardBatches).where(eq(giftCardBatches.storeId, storeId)).orderBy(desc(giftCardBatches.createdAt)).limit(100) }),
      storeId,
    );
  }

  @Post()
  @RequirePermissions("orders:write")
  async create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = BatchSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const people: Array<{ name: string; email: string; valueMinor?: number }> = input.recipients.length
      ? input.recipients
      : Array.from({ length: input.quantity! }, () => ({ name: "", email: "" }));

    const { batch, cards } = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await assertPlanFeature(tx, tenant.workspaceId, "bulkGiftCards", "bulk gift cards");
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        if (!store) throw new NotFoundException("Store not found.");
        const codes = new Set<string>();
        while (codes.size < people.length) codes.add(generateGiftCardCode());
        const list = [...codes];
        const taken = await tx.select({ code: giftCards.code }).from(giftCards).where(and(eq(giftCards.storeId, storeId), inArray(giftCards.code, list)));
        if (taken.length) throw new BadRequestException("Please try again.");

        const currencyCode = store.currencyCode || tenant.defaultCurrency;
        const values = people.map((p) => p.valueMinor || input.valueMinor);
        const [batch] = await tx
          .insert(giftCardBatches)
          .values({ workspaceId: tenant.workspaceId, storeId, name: input.name, cardCount: people.length, totalMinor: values.reduce((s, v) => s + v, 0), currencyCode, createdBy: tenant.userId })
          .returning();
        const cards: Array<typeof giftCards.$inferSelect> = [];
        for (let i = 0; i < people.length; i += 500) {
          const part = await tx
            .insert(giftCards)
            .values(
              people.slice(i, i + 500).map((p, k) => ({
                workspaceId: tenant.workspaceId,
                storeId,
                batchId: batch.id,
                code: list[i + k],
                lastFour: list[i + k].slice(-4),
                initialValueMinor: values[i + k],
                balanceMinor: values[i + k],
                currencyCode,
                recipientName: p.name,
                recipientEmail: p.email,
                note: input.note,
                expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
                createdBy: tenant.userId,
              })),
            )
            .returning();
          await tx.insert(giftCardTransactions).values(
            part.map((c) => ({ workspaceId: tenant.workspaceId, giftCardId: c.id, kind: "issue" as const, amountMinor: c.initialValueMinor, balanceAfterMinor: c.initialValueMinor, note: `Issued in bulk: ${input.name}`, actorId: tenant.userId })),
          );
          cards.push(...part);
        }
        await this.audit.log(
          { workspaceId: tenant.workspaceId, storeId, actorId: tenant.userId, actorRole: tenant.roleSlug, action: "gift_card.bulk_issued", entityType: "gift_card_batch", entityId: batch.id, newValue: { name: input.name, count: cards.length, totalMinor: batch.totalMinor }, requestId: tenant.requestId, ipAddress: tenant.ipAddress },
          tx,
        );
        return { batch, cards };
      },
      storeId,
    );

    let emailed = 0;
    if (input.sendEmail && this.emails) {
      const ctx = await this.emails.storeVariables(tenant.workspaceId, storeId);
      for (const card of cards) {
        if (!card.recipientEmail) continue;
        const res = await this.emails
          .sendEvent({
            workspaceId: tenant.workspaceId,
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
          })
          .catch(() => ({ sent: false }));
        if (!res.sent && !emailed) break; // The email service is off: do not try the rest.
        if (res.sent) emailed += 1;
      }
      await this.dbService.withTenant(tenant.workspaceId, (tx) => tx.update(giftCardBatches).set({ emailedCount: emailed }).where(eq(giftCardBatches.id, batch.id)), storeId);
    }
    return { success: true, batch: { ...batch, emailedCount: emailed } };
  }

  /** The full codes of a batch, for printing or mailing. Every download is written to the audit log. */
  @Get(":id/download")
  @RequirePermissions("orders:write")
  async download(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Res() reply: FastifyReply) {
    assertUuid(id, "batch id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const { batch, cards } = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [batch] = await tx.select().from(giftCardBatches).where(and(eq(giftCardBatches.id, id), eq(giftCardBatches.storeId, storeId))).limit(1);
        if (!batch) throw new NotFoundException("Batch not found.");
        const cards = await tx.select().from(giftCards).where(and(eq(giftCards.batchId, id), eq(giftCards.storeId, storeId))).orderBy(giftCards.code);
        await this.audit.log(
          { workspaceId: tenant.workspaceId, storeId, actorId: tenant.userId, actorRole: tenant.roleSlug, action: "gift_card.codes_downloaded", entityType: "gift_card_batch", entityId: id, newValue: { name: batch.name, count: cards.length }, requestId: tenant.requestId, ipAddress: tenant.ipAddress },
          tx,
        );
        return { batch, cards };
      },
      storeId,
    );
    const rows = [
      ["Code", "Value", "Balance", "Currency", "Status", "Recipient", "Email", "Expires"],
      ...cards.map((c) => [c.code, (c.initialValueMinor / 100).toFixed(2), (c.balanceMinor / 100).toFixed(2), c.currencyCode, c.status, c.recipientName, c.recipientEmail, c.expiresAt ? c.expiresAt.toISOString().slice(0, 10) : ""]),
    ];
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="gift-cards-${batch.id.slice(0, 8)}.csv"`)
      .header("Cache-Control", "no-store")
      .send(`\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`);
  }
}
