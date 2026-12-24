import { randomBytes } from "node:crypto";
import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { loadEntitlements, monthStartUtc } from "../../common/plan-limits";
import { QueuesService } from "../../common/queues.service";
import { getEnv } from "../../config/env";
import { DatabaseService, type AppDb } from "../../db";
import { emailCampaignRecipients, emailCampaigns, products, productVariants, stores, workspaces, type CampaignAudience, type EmailBlock } from "../../db/schema";
import { publicSlugFor, storefrontBaseUrl } from "../commerce/commerce-data";
import { formatMoneyMinor, toHandle } from "../commerce/commerce-engine";
import { resolveMediaUrl } from "../storefront/storefront.controller";
import { campaignText, personalize, renderCampaign, type Reader, type RenderProduct } from "./email-render";

const TICK_EVERY_MS = 20_000;
const BATCH = 100;
/** Orders placed this many days after a click count for the campaign. */
export const ORDER_DAYS = 5;
/** A plan's customers can each get about this many campaigns a month. */
const EMAILS_PER_CONTACT = 4;

type Campaign = typeof emailCampaigns.$inferSelect;
type StoreRow = { store: typeof stores.$inferSelect; workspace: typeof workspaces.$inferSelect };
const appUrl = () => getEnv().APP_BASE_URL.replace(/\/+$/, "");

/** Everyone who said yes to marketing from this store. */
const subscribed = (storeId: string) => sql`
  SELECT lower(trim(n.email)) AS email, '' AS name FROM newsletter_subscribers n WHERE n.store_id = ${storeId} AND n.status = 'active'
  UNION ALL SELECT lower(trim(c.email)), c.full_name FROM customers c WHERE c.store_id = ${storeId} AND c.marketing_opt_in AND NOT c.is_blocked AND c.email IS NOT NULL
  UNION ALL SELECT lower(trim(a.email)), a.full_name FROM customer_accounts a WHERE a.store_id = ${storeId} AND a.marketing_opt_in AND a.status = 'active'`;

function group(storeId: string, audience: CampaignAudience): SQL {
  if (audience === "subscribers") return subscribed(storeId);
  if (audience === "wishlist") {
    return sql`SELECT lower(trim(a.email)) AS email, a.full_name AS name FROM customer_accounts a
      WHERE a.store_id = ${storeId} AND a.status = 'active' AND EXISTS (SELECT 1 FROM wishlist_items w WHERE w.account_id = a.id)`;
  }
  const which: Record<string, SQL> = {
    customers: sql`c.orders_count >= 1`,
    repeat: sql`c.orders_count >= 2`,
    vip: sql`c.orders_count >= 5`,
    lapsed: sql`c.orders_count >= 1 AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.created_at > now() - interval '60 days')`,
  };
  return sql`SELECT lower(trim(c.email)) AS email, c.full_name AS name FROM customers c
    WHERE c.store_id = ${storeId} AND NOT c.is_blocked AND c.email IS NOT NULL AND ${which[audience]}`;
}

/** One row per address, without the people who opted out or whom the store blocked. */
export function audienceQuery(storeId: string, audience: CampaignAudience, onlySubscribers: boolean): SQL {
  return sql`SELECT g.email, max(g.name) AS name FROM (${group(storeId, audience)}) g
    WHERE g.email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
      ${onlySubscribers && audience !== "subscribers" ? sql`AND g.email IN (SELECT s.email FROM (${subscribed(storeId)}) s)` : sql``}
      AND NOT EXISTS (SELECT 1 FROM message_optouts x WHERE x.store_id = ${storeId} AND x.contact = g.email)
      AND NOT EXISTS (SELECT 1 FROM customers b WHERE b.store_id = ${storeId} AND b.is_blocked AND lower(trim(b.email)) = g.email)
    GROUP BY g.email`;
}

export async function audienceCount(tx: AppDb, storeId: string, audience: CampaignAudience, onlySubscribers: boolean): Promise<number> {
  const [row] = await tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM (${audienceQuery(storeId, audience, onlySubscribers)}) q`);
  return Number(row?.n || 0);
}

/** How many campaign emails the plan has left this month. */
export async function emailsLeft(tx: AppDb, workspaceId: string): Promise<{ limit: number; used: number; left: number; planName: string }> {
  const { planName, entitlements } = await loadEntitlements(tx, workspaceId);
  const limit = entitlements.maxContacts * EMAILS_PER_CONTACT;
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(emailCampaignRecipients)
    .where(and(eq(emailCampaignRecipients.workspaceId, workspaceId), sql`${emailCampaignRecipients.createdAt} >= ${monthStartUtc().toISOString()}::timestamptz`, sql`${emailCampaignRecipients.status} <> 'skipped'`));
  const used = Number(row?.n || 0);
  return { limit, used, left: Math.max(0, limit - used), planName };
}

/** What stops this campaign from going out, in words for the merchant. */
export function campaignProblem(c: Pick<Campaign, "subject" | "blocks">): string {
  if (!c.subject.trim()) return "Write a subject line first.";
  const real = c.blocks.some((b) => (b.type === "heading" || b.type === "text" ? b.text.trim() : b.type === "image" ? b.url : b.type === "products" ? b.productIds.length : false));
  return real ? "" : "Add a text, picture or products to your email first.";
}

/** Renders campaigns and sends them in batches. The database holds the queue, so a restart loses nothing. */
@Injectable()
export class CampaignsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CampaignsService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly queues: QueuesService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_AUTOMATION_JOBS === "true") return;
    this.timer = setInterval(() => void this.tick().catch((e) => this.logger.warn(`Campaigns failed: ${e?.message || e}`)), TICK_EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async loadStore(tx: AppDb, storeId: string): Promise<StoreRow> {
    const [row] = await tx.select({ store: stores, workspace: workspaces }).from(stores).innerJoin(workspaces, eq(stores.workspaceId, workspaces.id)).where(eq(stores.id, storeId)).limit(1);
    if (!row) throw new BadRequestException("Store not found.");
    return row;
  }

  async render(tx: AppDb, { store, workspace }: StoreRow, c: { blocks: EmailBlock[]; preheader: string; name?: string }) {
    const settings = (store.settings || {}) as Record<string, any>;
    const url = storefrontBaseUrl(store, publicSlugFor(store, workspace));
    const ids = [...new Set(c.blocks.flatMap((b) => (b.type === "products" ? b.productIds : [])))];
    const rows = ids.length ? await tx.select().from(products).where(and(eq(products.storeId, store.id), eq(products.status, "active"), inArray(products.id, ids))) : [];
    const variants = rows.length
      ? await tx
          .select({ productId: productVariants.productId, priceMinor: productVariants.priceMinor, compareAtMinor: productVariants.compareAtMinor })
          .from(productVariants)
          .where(and(eq(productVariants.isActive, true), inArray(productVariants.productId, rows.map((r) => r.id))))
      : [];
    const list: RenderProduct[] = rows.map((p) => {
      const cheapest = variants.filter((v) => v.productId === p.id).sort((a, b) => Number(a.priceMinor) - Number(b.priceMinor))[0];
      const price = Number(cheapest?.priceMinor || p.basePriceMinor || 0);
      const before = Number(cheapest?.compareAtMinor || 0);
      return {
        id: p.id,
        title: p.title,
        url: `${url}/products/${encodeURIComponent(p.slug)}`,
        imageUrl: resolveMediaUrl(p.mediaUrls?.[0]),
        price: formatMoneyMinor(price, store.currencyCode),
        compareAt: before > price ? formatMoneyMinor(before, store.currencyCode) : "",
      };
    });
    const name = String(settings.branding?.brandName || store.name);
    const supportEmail = String(settings.supportEmail || settings.contactEmail || "");
    const rendered = renderCampaign({
      blocks: c.blocks.map((b) => (b.type === "image" ? { ...b, url: resolveMediaUrl(b.url) } : b)),
      preheader: c.preheader,
      campaignKey: toHandle(c.name || "", "campaign"),
      products: list,
      store: { name, url, supportEmail, logoUrl: resolveMediaUrl(store.logoUrl), accent: String(settings.branding?.accentColor || "") },
    });
    return { ...rendered, storeName: name, supportEmail, slug: publicSlugFor(store, workspace) };
  }

  /** Links of one reader. They go to the platform's own address, which always has these pages. */
  reader(at: { slug: string; storeName: string }, r: { name: string; token: string }): Reader {
    const mail = `${appUrl()}/api/v1/public/mail`;
    return {
      name: r.name,
      storeName: at.storeName,
      unsubscribeUrl: `${appUrl()}/store/${encodeURIComponent(at.slug)}/unsubscribe?m=${r.token}`,
      pixelUrl: `${mail}/o/${r.token}`,
      clickUrl: (i) => `${mail}/c/${r.token}/${i}`,
    };
  }

  /** Links of a preview or test email: the real pages, nothing is counted. */
  previewReader(at: { storeName: string; links: string[] }, name: string): Reader {
    return { name, storeName: at.storeName, unsubscribeUrl: "#", pixelUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=", clickUrl: (i) => at.links[i] || "#" };
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      while (await this.startNext()) {
        // one campaign per transaction
      }
      await this.sendBatches();
    } finally {
      this.running = false;
    }
  }

  /** Fixes the text and the readers of the next campaign that is due. False when there is none. */
  private startNext(): Promise<boolean> {
    return this.dbService.withPlatformScope(async (tx) => {
      const [c] = await tx
        .select()
        .from(emailCampaigns)
        .where(and(eq(emailCampaigns.status, "scheduled"), sql`${emailCampaigns.scheduledAt} <= now()`))
        .orderBy(emailCampaigns.scheduledAt)
        .limit(1)
        .for("update", { skipLocked: true });
      if (!c) return false;
      const set = (values: Partial<typeof emailCampaigns.$inferInsert>) => tx.update(emailCampaigns).set(values).where(eq(emailCampaigns.id, c.id));
      const at = await this.loadStore(tx, c.storeId);
      const room = await emailsLeft(tx, c.workspaceId);
      const size = await audienceCount(tx, c.storeId, c.audience, c.onlySubscribers);
      const problem =
        at.store.status !== "active" || at.workspace.status !== "active"
          ? "The store is not active."
          : campaignProblem(c) || (!size ? "Nobody is in this audience." : size > room.left ? `This email goes to ${size.toLocaleString("en-US")} people, and your ${room.planName} plan has ${room.left.toLocaleString("en-US")} emails left this month.` : "");
      if (problem) {
        await set({ status: "draft", scheduledAt: null, note: `Not sent: ${problem}` });
        return true;
      }
      const { html, links } = await this.render(tx, at, c);
      const people = await tx.execute<{ email: string; name: string }>(audienceQuery(c.storeId, c.audience, c.onlySubscribers));
      for (let i = 0; i < people.length; i += 1000) {
        await tx
          .insert(emailCampaignRecipients)
          .values(people.slice(i, i + 1000).map((p) => ({ workspaceId: c.workspaceId, storeId: c.storeId, campaignId: c.id, email: p.email, name: p.name || "", token: randomBytes(18).toString("base64url") })))
          .onConflictDoNothing();
      }
      await set({ status: "sending", startedAt: new Date(), html, links, note: "" });
      return true;
    });
  }

  private async sendBatches() {
    const active = await this.dbService.withPlatformScope(async (tx) => {
      // Handed over long ago but never reported back: hand over again. The queue drops a job it still has.
      await tx.execute(sql`UPDATE email_campaign_recipients SET status = 'pending' WHERE status = 'queued' AND queued_at < now() - interval '1 hour'`);
      await tx.execute(sql`UPDATE email_campaigns c SET status = 'sent', sent_at = now(), note = '' WHERE c.status = 'sending'
        AND NOT EXISTS (SELECT 1 FROM email_campaign_recipients r WHERE r.campaign_id = c.id AND r.status IN ('pending', 'queued'))`);
      return tx.select().from(emailCampaigns).where(eq(emailCampaigns.status, "sending")).orderBy(emailCampaigns.startedAt).limit(10);
    });
    for (const c of active) if (!(await this.sendBatch(c))) return;
  }

  /** False when the mail queue cannot be reached. */
  private async sendBatch(c: Campaign): Promise<boolean> {
    const { at, batch } = await this.dbService.withPlatformScope(async (tx) => {
      await tx.execute(sql`UPDATE email_campaign_recipients r SET status = 'skipped', note = 'Unsubscribed before sending.' WHERE r.campaign_id = ${c.id} AND r.status = 'pending'
        AND EXISTS (SELECT 1 FROM message_optouts x WHERE x.store_id = r.store_id AND x.contact = r.email)`);
      const batch = await tx
        .update(emailCampaignRecipients)
        .set({ status: "queued", queuedAt: new Date() })
        .where(inArray(emailCampaignRecipients.id, sql`(SELECT id FROM email_campaign_recipients WHERE campaign_id = ${c.id} AND status = 'pending' LIMIT ${BATCH} FOR UPDATE SKIP LOCKED)`))
        .returning();
      return { at: await this.loadStore(tx, c.storeId), batch };
    });
    if (!batch.length) return true;
    const settings = (at.store.settings || {}) as Record<string, any>;
    const store = { slug: publicSlugFor(at.store, at.workspace), storeName: String(settings.branding?.brandName || at.store.name) };
    const failed: string[] = [];
    for (const r of batch) {
      const ok = !failed.length && (await this.enqueue(c, r, store, String(settings.supportEmail || settings.contactEmail || "")));
      if (!ok) failed.push(r.id);
    }
    await this.dbService.withPlatformScope(async (tx) => {
      if (failed.length) await tx.update(emailCampaignRecipients).set({ status: "pending" }).where(and(inArray(emailCampaignRecipients.id, failed), eq(emailCampaignRecipients.status, "queued")));
      const note = failed.length ? "The email service is not available right now. Sending goes on by itself." : "";
      if (note !== c.note) await tx.update(emailCampaigns).set({ note }).where(eq(emailCampaigns.id, c.id));
    });
    return !failed.length;
  }

  private async enqueue(c: Campaign, r: typeof emailCampaignRecipients.$inferSelect, at: { slug: string; storeName: string }, replyTo: string) {
    const reader = this.reader(at, r);
    const html = personalize(c.html, reader);
    return this.enqueueMail({
      campaignRecipientId: r.id,
      workspaceId: c.workspaceId,
      to: r.email,
      fromName: at.storeName,
      replyTo,
      subject: personalize(c.subject, reader, false),
      html,
      text: campaignText(html),
      unsubscribeUrl: `${appUrl()}/api/v1/public/mail/u/${r.token}`,
    }, r.id);
  }

  async enqueueMail(data: Record<string, unknown>, id?: string): Promise<boolean> {
    return Boolean(await this.queues.safeEnqueue(this.queues.notifications, "campaign-email", { template: "campaign", ...data }, id ? { jobId: `campaign-${id}` } : undefined));
  }
}
