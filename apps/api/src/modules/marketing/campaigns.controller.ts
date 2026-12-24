import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpException, HttpStatus, NotFoundException, Param, Patch, Post, Req, Res } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService, type AppDb } from "../../db";
import { emailCampaignRecipients, emailCampaigns, newsletterSubscribers, stores } from "../../db/schema";
import { assertUuid, publicSlugFor, resolveActiveStoreId } from "../commerce/commerce-data";
import { addOptouts } from "../growth/cart-recovery";
import { audienceCount, CampaignsService, campaignProblem, emailsLeft, ORDER_DAYS } from "./campaigns.service";
import { campaignText, personalize } from "./email-render";

const text = (max: number) => z.string().trim().max(max);
const align = z.enum(["left", "center"]).optional();
const BlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: text(200), align }),
  z.object({ type: z.literal("text"), text: z.string().max(5000), align }),
  z.object({ type: z.literal("image"), url: text(1000).refine((v) => !v || /^(https?:\/\/|\/(?!\/))/i.test(v), "Choose a picture again."), alt: text(200).optional(), href: text(500).optional() }),
  z.object({ type: z.literal("button"), label: text(80), href: text(500) }),
  z.object({ type: z.literal("products"), productIds: z.array(z.string().uuid()).max(12) }),
  z.object({ type: z.literal("coupon"), code: text(60), text: text(200).optional() }),
  z.object({ type: z.literal("divider") }),
]);
const Fields = {
  name: text(120).min(2, "Give the campaign a name."),
  subject: text(200),
  preheader: text(200),
  blocks: z.array(BlockSchema).max(40),
  audience: z.enum(["subscribers", "customers", "repeat", "vip", "lapsed", "wishlist"]),
  onlySubscribers: z.boolean(),
};
const CreateSchema = z.object({ ...Fields, subject: Fields.subject.default(""), preheader: Fields.preheader.default(""), blocks: Fields.blocks.default([]), audience: Fields.audience.default("subscribers"), onlySubscribers: Fields.onlySubscribers.default(true) });
const UpdateSchema = z.object(Fields).partial();
const PreviewSchema = z.object({ subject: Fields.subject.default(""), preheader: Fields.preheader.default(""), blocks: Fields.blocks });
const AudienceSchema = z.object({ audience: Fields.audience, onlySubscribers: Fields.onlySubscribers });
const SendSchema = z.object({ scheduledAt: z.string().datetime({ offset: true }).nullable().optional() });

const TOKEN_RX = /^[A-Za-z0-9_-]{24}$/;
const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

@Controller("api/v1")
export class CampaignsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
    private readonly campaigns: CampaignsService,
  ) {}

  /** Runs `fn` for the store open in the dashboard. */
  private async inStore<T>(tenant: TenantContext, fn: (tx: AppDb, storeId: string) => Promise<T>): Promise<T> {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(tenant.workspaceId, (tx) => fn(tx, storeId), storeId);
  }

  private async find(tx: AppDb, tenant: TenantContext, storeId: string, id: string, lock = false) {
    assertUuid(id, "campaign id");
    const query = tx
      .select()
      .from(emailCampaigns)
      .where(and(eq(emailCampaigns.id, id), eq(emailCampaigns.storeId, storeId), eq(emailCampaigns.workspaceId, tenant.workspaceId)))
      .limit(1);
    const [row] = lock ? await query.for("update") : await query;
    if (!row) throw new NotFoundException("Campaign not found.");
    return row;
  }

  // ------------------------------------------------------------------ admin
  @Get("email-campaigns")
  @RequirePermissions("customers:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    return this.inStore(tenant, async (tx, storeId) => {
      const [rows, stats, orders, [store], room, subscribers] = await Promise.all([
        tx
          .select()
          .from(emailCampaigns)
          .where(and(eq(emailCampaigns.workspaceId, tenant.workspaceId), eq(emailCampaigns.storeId, storeId)))
          .orderBy(desc(emailCampaigns.createdAt))
          .limit(200),
        tx.execute<Record<string, any>>(sql`
          SELECT campaign_id, count(*)::int AS total, count(*) FILTER (WHERE status = 'sent')::int AS sent, count(*) FILTER (WHERE status = 'failed')::int AS failed,
                 count(*) FILTER (WHERE status IN ('pending', 'queued'))::int AS waiting,
                 count(*) FILTER (WHERE opened_at IS NOT NULL OR clicked_at IS NOT NULL)::int AS opened, count(clicked_at)::int AS clicked, count(unsubscribed_at)::int AS unsubscribed,
                 max(note) FILTER (WHERE status = 'failed') AS problem
            FROM email_campaign_recipients WHERE workspace_id = ${tenant.workspaceId} AND store_id = ${storeId} GROUP BY campaign_id`),
        // An order counts for the last campaign its buyer clicked. Amounts are in the store's own currency.
        tx.execute<Record<string, any>>(sql`
          SELECT hit.campaign_id, count(*)::int AS orders, coalesce(sum(hit.amount), 0)::bigint AS revenue
            FROM (SELECT DISTINCT ON (o.id) o.id, r.campaign_id,
                         round(CASE WHEN o.base_currency_code NOT IN ('', o.currency_code) AND o.exchange_rate > 0 THEN o.total_minor / o.exchange_rate ELSE o.total_minor END) AS amount
                    FROM email_campaign_recipients r
                    JOIN orders o ON o.store_id = r.store_id AND lower(trim(o.shipping_snapshot->>'email')) = r.email
                     AND o.created_at BETWEEN r.clicked_at AND r.clicked_at + make_interval(days => ${ORDER_DAYS}::int)
                   WHERE r.workspace_id = ${tenant.workspaceId} AND r.store_id = ${storeId} AND r.clicked_at IS NOT NULL AND o.order_status NOT IN ('cancelled', 'draft')
                   ORDER BY o.id, r.clicked_at DESC) hit
           GROUP BY hit.campaign_id`),
        tx.select({ currencyCode: stores.currencyCode }).from(stores).where(eq(stores.id, storeId)).limit(1),
        emailsLeft(tx, tenant.workspaceId),
        audienceCount(tx, storeId, "subscribers", true),
      ]);
      const none = { total: 0, sent: 0, failed: 0, waiting: 0, opened: 0, clicked: 0, unsubscribed: 0 };
      return {
        success: true,
        currencyCode: store?.currencyCode || "USD",
        emails: room,
        subscribers,
        campaigns: rows.map(({ html: _html, links: _links, workspaceId: _w, ...c }) => {
          const { campaign_id: _id, ...counts }: Record<string, any> = stats.find((s) => s.campaign_id === c.id) || {};
          const won = orders.find((o) => o.campaign_id === c.id);
          return { ...c, stats: { ...none, ...counts, orders: Number(won?.orders || 0), revenueMinor: Number(won?.revenue || 0) } };
        }),
      };
    });
  }

  @Post("email-campaigns")
  @RequirePermissions("customers:write")
  async create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = CreateSchema.parse(rawBody);
    return this.inStore(tenant, async (tx, storeId) => {
      const [campaign] = await tx.insert(emailCampaigns).values({ ...input, workspaceId: tenant.workspaceId, storeId, createdBy: tenant.userId }).returning();
      return { success: true, campaign };
    });
  }

  @Post("email-campaigns/preview")
  @HttpCode(200)
  @RequirePermissions("customers:read")
  async preview(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = PreviewSchema.parse(rawBody);
    return this.inStore(tenant, async (tx, storeId) => {
      const mail = await this.campaigns.render(tx, await this.campaigns.loadStore(tx, storeId), input);
      const reader = this.campaigns.previewReader(mail, "Ayesha Khan");
      return { success: true, html: personalize(mail.html, reader), subject: personalize(input.subject, reader, false) };
    });
  }

  @Post("email-campaigns/audience")
  @HttpCode(200)
  @RequirePermissions("customers:read")
  async audience(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = AudienceSchema.parse(rawBody);
    return this.inStore(tenant, async (tx, storeId) => ({ success: true, count: await audienceCount(tx, storeId, input.audience, input.onlySubscribers), emails: await emailsLeft(tx, tenant.workspaceId) }));
  }

  @Patch("email-campaigns/:id")
  @RequirePermissions("customers:write")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    const input = UpdateSchema.parse(rawBody);
    return this.inStore(tenant, async (tx, storeId) => {
      const row = await this.find(tx, tenant, storeId, id, true);
      if (row.status !== "draft") throw new BadRequestException("Only a draft can be changed. Stop the schedule or make a copy first.");
      const [campaign] = await tx.update(emailCampaigns).set({ ...input, note: "" }).where(eq(emailCampaigns.id, row.id)).returning();
      return { success: true, campaign };
    });
  }

  @Delete("email-campaigns/:id")
  @RequirePermissions("customers:write")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    return this.inStore(tenant, async (tx, storeId) => {
      const row = await this.find(tx, tenant, storeId, id, true);
      // The readers' unsubscribe links need the campaign.
      if (row.status !== "draft") throw new BadRequestException("Only drafts can be deleted.");
      await tx.delete(emailCampaigns).where(eq(emailCampaigns.id, row.id));
      return { success: true };
    });
  }

  @Post("email-campaigns/:id/duplicate")
  @RequirePermissions("customers:write")
  async duplicate(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    return this.inStore(tenant, async (tx, storeId) => {
      const { name, subject, preheader, blocks, audience, onlySubscribers } = await this.find(tx, tenant, storeId, id);
      const [campaign] = await tx
        .insert(emailCampaigns)
        .values({ name: `Copy of ${name}`.slice(0, 120), subject, preheader, blocks, audience, onlySubscribers, workspaceId: tenant.workspaceId, storeId, createdBy: tenant.userId })
        .returning();
      return { success: true, campaign };
    });
  }

  /** Goes to the signed-in person only, so it cannot be used to mail strangers. */
  @Post("email-campaigns/:id/test")
  @HttpCode(200)
  @RequirePermissions("customers:write")
  async test(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    const limit = await this.redis.checkRateLimit("campaign-test", tenant.workspaceId, 30, 3600);
    if (!limit.allowed) throw new HttpException("Too many test emails in the last hour. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    if (!tenant.email) throw new BadRequestException("Your login has no email address.");
    const mail = await this.inStore(tenant, async (tx, storeId) => {
      const row = await this.find(tx, tenant, storeId, id);
      const problem = campaignProblem(row);
      if (problem) throw new BadRequestException(problem);
      return { row, ...(await this.campaigns.render(tx, await this.campaigns.loadStore(tx, storeId), row)) };
    });
    const reader = this.campaigns.previewReader(mail, tenant.name || "there");
    const html = personalize(mail.html, reader);
    const ok = await this.campaigns.enqueueMail({ workspaceId: tenant.workspaceId, to: tenant.email, fromName: mail.storeName, replyTo: mail.supportEmail, subject: `[Test] ${personalize(mail.row.subject, reader, false)}`, html, text: campaignText(html) });
    if (!ok) throw new HttpException("The email service is not available right now. Please try again later.", HttpStatus.SERVICE_UNAVAILABLE);
    return { success: true, to: tenant.email };
  }

  @Post("email-campaigns/:id/send")
  @HttpCode(200)
  @RequirePermissions("customers:write")
  async send(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    const input = SendSchema.parse(rawBody ?? {});
    const at = input.scheduledAt ? new Date(input.scheduledAt) : null;
    if (at && at.getTime() < Date.now() - 60_000) throw new BadRequestException("Choose a time in the future.");
    if (at && at.getTime() > Date.now() + 366 * 86_400_000) throw new BadRequestException("Choose a time within the next year.");
    const result = await this.inStore(tenant, async (tx, storeId) => {
      const row = await this.find(tx, tenant, storeId, id, true);
      if (row.status !== "draft") throw new BadRequestException("This campaign was already sent or planned.");
      const problem = campaignProblem(row);
      if (problem) throw new BadRequestException(problem);
      const [people, room] = await Promise.all([audienceCount(tx, storeId, row.audience, row.onlySubscribers), emailsLeft(tx, tenant.workspaceId)]);
      if (!people) throw new BadRequestException("Nobody is in this audience yet.");
      if (people > room.left) {
        throw new BadRequestException(`This email goes to ${people.toLocaleString("en-US")} people, and your ${room.planName} plan has ${room.left.toLocaleString("en-US")} emails left this month. Choose a smaller audience or upgrade.`);
      }
      const [campaign] = await tx.update(emailCampaigns).set({ status: "scheduled", scheduledAt: at || new Date(), note: "" }).where(eq(emailCampaigns.id, row.id)).returning();
      return { success: true, campaign, people };
    });
    if (!at && process.env.NODE_ENV !== "test") void this.campaigns.tick().catch(() => {}); // else the timer picks it up
    return result;
  }

  /** Before sending: back to a draft. While sending: nobody else gets it. */
  @Post("email-campaigns/:id/cancel")
  @HttpCode(200)
  @RequirePermissions("customers:write")
  async cancel(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    return this.inStore(tenant, async (tx, storeId) => {
      const row = await this.find(tx, tenant, storeId, id, true);
      if (row.status !== "scheduled" && row.status !== "sending") throw new BadRequestException("This campaign is not planned or being sent.");
      if (row.status === "sending") {
        await tx
          .update(emailCampaignRecipients)
          .set({ status: "skipped", note: "Stopped by the store." })
          .where(and(eq(emailCampaignRecipients.campaignId, row.id), sql`${emailCampaignRecipients.status} IN ('pending', 'queued')`));
      }
      const [campaign] = await tx
        .update(emailCampaigns)
        .set(row.status === "scheduled" ? { status: "draft", scheduledAt: null } : { status: "cancelled", sentAt: new Date(), note: "" })
        .where(eq(emailCampaigns.id, row.id))
        .returning();
      return { success: true, campaign };
    });
  }

  // ------------------------------------------------------------------ links inside the emails
  private async reader(token: string) {
    if (!TOKEN_RX.test(token)) return null;
    return this.dbService.withPlatformScope(async (tx) => {
      const [row] = await tx
        .select({ recipient: emailCampaignRecipients, links: emailCampaigns.links })
        .from(emailCampaignRecipients)
        .innerJoin(emailCampaigns, eq(emailCampaigns.id, emailCampaignRecipients.campaignId))
        .where(eq(emailCampaignRecipients.token, token))
        .limit(1);
      return row || null;
    });
  }

  private mark(id: string, column: "openedAt" | "clickedAt") {
    return this.dbService.withPlatformScope((tx) => tx.update(emailCampaignRecipients).set({ [column]: sql`coalesce(${emailCampaignRecipients[column]}, now())` }).where(eq(emailCampaignRecipients.id, id)));
  }

  @Get("public/mail/o/:token")
  @PublicRoute()
  async opened(@Param("token") token: string, @Res() reply: FastifyReply) {
    const row = await this.reader(token).catch(() => null);
    if (row && !row.recipient.openedAt) await this.mark(row.recipient.id, "openedAt").catch(() => {});
    return reply.header("Content-Type", "image/gif").header("Cache-Control", "no-store").send(PIXEL);
  }

  /** Only goes to addresses saved with the campaign, so it cannot be used to disguise other links. */
  @Get("public/mail/c/:token/:index")
  @PublicRoute()
  async clicked(@Param("token") token: string, @Param("index") index: string, @Res() reply: FastifyReply) {
    const row = await this.reader(token);
    const url = /^\d{1,3}$/.test(index) ? row?.links[Number(index)] : undefined;
    if (!row || !url) throw new NotFoundException("This link is not valid.");
    if (!row.recipient.clickedAt) await this.mark(row.recipient.id, "clickedAt").catch(() => {});
    return reply.header("Cache-Control", "no-store").redirect(url, 302);
  }

  /** The mail program's own "Unsubscribe" button (RFC 8058), and the button on the store's unsubscribe page. */
  @Post("public/mail/u/:token")
  @HttpCode(200)
  @PublicRoute()
  async unsubscribe(@Param("token") token: string, @Req() req: FastifyRequest) {
    const limit = await this.redis.checkRateLimit("public:mail-unsubscribe", String(req.ip), 60, 600);
    if (!limit.allowed) throw new HttpException("Too many requests.", HttpStatus.TOO_MANY_REQUESTS);
    const row = await this.reader(token);
    if (!row) throw new BadRequestException("This link is not valid.");
    const { id, workspaceId, storeId, email } = row.recipient;
    await this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        await addOptouts(tx, workspaceId, storeId, [email]);
        await tx.update(newsletterSubscribers).set({ status: "unsubscribed" }).where(and(eq(newsletterSubscribers.storeId, storeId), sql`lower(${newsletterSubscribers.email}) = ${email}`));
        await tx.update(emailCampaignRecipients).set({ unsubscribedAt: sql`coalesce(${emailCampaignRecipients.unsubscribedAt}, now())` }).where(eq(emailCampaignRecipients.id, id));
      },
      storeId,
    );
    return { success: true };
  }

  /** Someone who opens the header link in a browser gets the page with the button. */
  @Get("public/mail/u/:token")
  @PublicRoute()
  async unsubscribePage(@Param("token") token: string, @Res() reply: FastifyReply) {
    const row = await this.reader(token);
    if (!row) throw new NotFoundException("This link is not valid.");
    const at = await this.dbService.withPlatformScope((tx) => this.campaigns.loadStore(tx, row.recipient.storeId));
    const url = this.campaigns.reader({ slug: publicSlugFor(at.store, at.workspace), storeName: "" }, row.recipient).unsubscribeUrl;
    return reply.header("Cache-Control", "no-store").redirect(url, 302);
  }
}
