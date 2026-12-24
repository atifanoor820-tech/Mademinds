import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getEnv } from "../../config/env";
import { DatabaseService } from "../../db";
import { abandonedCheckouts, crmAutomationRules, messageJobs, messageOptouts, orders, stores, workspaces } from "../../db/schema";
import { formatMoneyMinor } from "../commerce/commerce-engine";
import { publicSlugFor, storefrontBaseUrl } from "../commerce/commerce-data";
import { MessagingService, renderMessageTemplate } from "../messaging/messaging.service";
import { optoutContact } from "./cart-recovery";

const SWEEP_EVERY_MS = 45_000;
const MAX_ATTEMPTS = 3;
/** Nobody gets a cart reminder sooner than this after they stopped. */
export const MIN_CART_DELAY_MIN = 15;
/** Order messages that no longer make sense once the order was cancelled or came back. */
const DEAD_ORDER = new Set(["cancelled", "canceled", "returned", "return_in_transit"]);

type Job = typeof messageJobs.$inferSelect;

/**
 * Sends the automatic messages: turns order status changes (recorded by a database trigger) and carts that
 * were left behind into message jobs, waits out each rule's delay, then sends.
 * Works without Redis. Rows are claimed with SKIP LOCKED, so several API servers can run it.
 */
@Injectable()
export class AutomationJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AutomationJobsService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly messaging: MessagingService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_AUTOMATION_JOBS === "true") return;
    this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.warn(`Automation sweep failed: ${e?.message || e}`)), SWEEP_EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async sweep(): Promise<{ queued: number; sent: number; failed: number; skipped: number }> {
    const result = { queued: 0, sent: 0, failed: 0, skipped: 0 };
    if (this.running) return result;
    this.running = true;
    try {
      result.queued = (await this.queueOrderEvents()) + (await this.queueCartReminders());
      const jobs = await this.claimDue();
      for (const job of jobs) result[await this.run(job)] += 1;
      return result;
    } finally {
      this.running = false;
    }
  }

  private queueOrderEvents() {
    return this.dbService.withPlatformScope(async (tx) => {
      const rows = await tx.execute(sql`
        WITH ev AS (
          UPDATE order_lifecycle_events SET processed_at = now()
           WHERE id IN (SELECT id FROM order_lifecycle_events WHERE processed_at IS NULL ORDER BY created_at LIMIT 500 FOR UPDATE SKIP LOCKED)
          RETURNING *
        )
        INSERT INTO message_jobs (workspace_id, store_id, rule_id, trigger_event, order_id, dedupe_key, run_at)
        SELECT ev.workspace_id, ev.store_id, r.id, ev.event, ev.order_id, ev.order_id || ':' || ev.dedupe_key,
               ev.created_at + make_interval(mins => r.delay_minutes)
          FROM ev
          JOIN crm_automation_rules r
            ON r.workspace_id = ev.workspace_id AND r.trigger_event = ev.event AND r.is_active
           AND (r.store_id IS NULL OR r.store_id = ev.store_id)
        ON CONFLICT (rule_id, dedupe_key) DO NOTHING
        RETURNING id`);
      return rows.length;
    });
  }

  /** Only reminders that became due in the last day and after the rule was made, so turning a rule on never messages old carts. */
  private queueCartReminders() {
    return this.dbService.withPlatformScope(async (tx) => {
      const rows = await tx.execute(sql`
        INSERT INTO message_jobs (workspace_id, store_id, rule_id, trigger_event, abandoned_checkout_id, dedupe_key, run_at)
        SELECT c.workspace_id, c.store_id, r.id, 'abandoned_checkout', c.id, 'cart:' || c.id, due.at
          FROM abandoned_checkouts c
          JOIN crm_automation_rules r
            ON r.workspace_id = c.workspace_id AND r.trigger_event = 'abandoned_checkout' AND r.is_active
           AND (r.store_id IS NULL OR r.store_id = c.store_id)
         CROSS JOIN LATERAL (SELECT c.last_activity_at + make_interval(mins => greatest(r.delay_minutes, ${MIN_CART_DELAY_MIN}::int)) AS at) due
         WHERE c.status = 'open'
           AND due.at <= now() AND due.at > now() - interval '1 day' AND due.at >= r.created_at
           AND ((r.channel = 'email' AND c.email <> '') OR (r.channel <> 'email' AND c.phone <> ''))
         ORDER BY due.at
         LIMIT 500
        ON CONFLICT (rule_id, dedupe_key) DO NOTHING
        RETURNING id`);
      return rows.length;
    });
  }

  private claimDue(): Promise<Job[]> {
    return this.dbService.withPlatformScope(async (tx) => {
      // Cut off while sending (server restart): it may have gone out, so it is not sent again.
      await tx
        .update(messageJobs)
        .set({ status: "failed", note: "Interrupted while sending." })
        .where(and(eq(messageJobs.status, "sending"), sql`${messageJobs.updatedAt} < now() - interval '10 minutes'`));
      return tx
        .update(messageJobs)
        .set({ status: "sending", attempts: sql`${messageJobs.attempts} + 1` })
        .where(
          inArray(
            messageJobs.id,
            sql`(SELECT id FROM message_jobs WHERE status = 'pending' AND run_at <= now() ORDER BY run_at LIMIT 50 FOR UPDATE SKIP LOCKED)`,
          ),
        )
        .returning();
    });
  }

  private async finish(job: Job, status: Job["status"], note = "", retryInMinutes = 0) {
    await this.dbService.withPlatformScope((tx) =>
      tx
        .update(messageJobs)
        .set({ status, note: note.slice(0, 300), ...(retryInMinutes ? { runAt: new Date(Date.now() + retryInMinutes * 60_000) } : {}) })
        .where(eq(messageJobs.id, job.id)),
    );
  }

  private async run(job: Job): Promise<"sent" | "failed" | "skipped"> {
    try {
      const message = await this.compose(job);
      if ("skip" in message) {
        await this.finish(job, "skipped", message.skip);
        return "skipped";
      }
      const res = await this.messaging.sendChannelMessage(message.params);
      if (res.provider === "simulated") {
        await this.finish(job, "skipped", "Connect a WhatsApp or SMS account to send this.");
        return "skipped";
      }
      if (res.success) {
        await this.finish(job, "sent");
        await this.dbService.withPlatformScope(async (tx) => {
          await tx
            .update(crmAutomationRules)
            .set({ sentCount: sql`${crmAutomationRules.sentCount} + 1`, lastTriggeredAt: new Date() })
            .where(eq(crmAutomationRules.id, job.ruleId));
          if (job.abandonedCheckoutId) {
            await tx
              .update(abandonedCheckouts)
              .set({ remindersSent: sql`${abandonedCheckouts.remindersSent} + 1` })
              .where(eq(abandonedCheckouts.id, job.abandonedCheckoutId));
          }
        });
        return "sent";
      }
      const giveUp = job.attempts >= MAX_ATTEMPTS;
      await this.finish(job, giveUp ? "failed" : "pending", res.error || "Could not be sent.", giveUp ? 0 : job.attempts * 5);
      return "failed";
    } catch (err: any) {
      await this.finish(job, "failed", err?.message || "Could not be sent.");
      return "failed";
    }
  }

  private async compose(job: Job): Promise<{ skip: string } | { params: Parameters<MessagingService["sendChannelMessage"]>[0] }> {
    const data = await this.dbService.withTenant(
      job.workspaceId,
      async (tx) => {
        const [[rule], [ctx], [order], [cart]] = await Promise.all([
          tx.select().from(crmAutomationRules).where(eq(crmAutomationRules.id, job.ruleId)).limit(1),
          tx.select({ store: stores, workspace: workspaces }).from(stores).innerJoin(workspaces, eq(stores.workspaceId, workspaces.id)).where(eq(stores.id, job.storeId)).limit(1),
          job.orderId ? tx.select().from(orders).where(eq(orders.id, job.orderId)).limit(1) : Promise.resolve([]),
          job.abandonedCheckoutId ? tx.select().from(abandonedCheckouts).where(eq(abandonedCheckouts.id, job.abandonedCheckoutId)).limit(1) : Promise.resolve([]),
        ]);
        const contacts = cart ? [optoutContact(cart.phone), optoutContact(cart.email)].filter(Boolean) : [];
        const optedOut = contacts.length
          ? await tx.select({ id: messageOptouts.id }).from(messageOptouts).where(and(eq(messageOptouts.storeId, job.storeId), inArray(messageOptouts.contact, contacts))).limit(1)
          : [];
        return { rule, ctx, order, cart, optedOut: optedOut.length > 0 };
      },
      job.storeId,
    );
    const { rule, ctx, order, cart } = data;
    if (!rule?.isActive) return { skip: "The automation is turned off." };
    if (!ctx || ctx.store.status !== "active" || ctx.workspace.status !== "active") return { skip: "The store is not active." };

    const channel = rule.channel === "sms" || rule.channel === "email" ? rule.channel : "whatsapp";
    const settings = (ctx.store.settings || {}) as Record<string, any>;
    const storeName = String(settings.branding?.brandName || ctx.store.name);
    const base = storefrontBaseUrl(ctx.store, publicSlugFor(ctx.store, ctx.workspace));
    const appUrl = getEnv().APP_BASE_URL.replace(/\/+$/, "");

    if (job.abandonedCheckoutId) {
      if (!cart || cart.status !== "open") return { skip: "The cart was already ordered." };
      if (data.optedOut) return { skip: "The customer asked not to get reminders." };
      const recipient = channel === "email" ? cart.email : cart.phone;
      if (!recipient) return { skip: "No contact for this channel." };
      const stop = `${base}/unsubscribe?t=${cart.recoveryToken}`;
      const body = renderMessageTemplate(rule.templateBody, {
        customer_name: cart.customerName || "there",
        store_name: storeName,
        total: formatMoneyMinor(cart.subtotalMinor, cart.currencyCode),
        items: cart.items.map((i) => (i.quantity > 1 ? `${i.title} x${i.quantity}` : i.title)).slice(0, 5).join(", "),
        checkout_url: `${base}/cart?recover=${cart.recoveryToken}`,
        unsubscribe_url: stop,
      });
      return {
        params: {
          workspaceId: job.workspaceId,
          storeId: job.storeId,
          automationRuleId: rule.id,
          messagingAccountId: rule.messagingAccountId,
          channel,
          recipient,
          subject: `You left something at ${storeName}`,
          body: channel === "email" && !body.includes(stop) ? `${body}\n\nDon't want these reminders? ${stop}` : body,
        },
      };
    }

    if (!order) return { skip: "The order no longer exists." };
    if (DEAD_ORDER.has(order.orderStatus.toLowerCase())) return { skip: `The order is ${order.orderStatus}.` };
    const ship = order.shippingSnapshot || {};
    const recipient = channel === "email" ? ship.email : ship.phone;
    if (!recipient) return { skip: "No contact for this channel." };
    return {
      params: {
        workspaceId: job.workspaceId,
        storeId: job.storeId,
        customerId: order.customerId,
        orderId: order.id,
        automationRuleId: rule.id,
        messagingAccountId: rule.messagingAccountId,
        channel,
        recipient,
        subject: `${storeName}: order ${order.orderNumber}`,
        body: renderMessageTemplate(rule.templateBody, {
          customer_name: ship.fullName || "there",
          store_name: storeName,
          order_number: order.orderNumber,
          total: formatMoneyMinor(order.totalMinor, order.currencyCode),
          cod_due: formatMoneyMinor(order.codDueMinor, order.currencyCode),
          tracking_number: order.courierTrackingNumber || "",
          courier_name: order.courierProvider || "",
          tracking_url: `${appUrl}/track/${encodeURIComponent(order.orderNumber)}`,
          store_url: base,
          review_url: `${base}/products`,
        }),
        interactiveCodOrderNumber: job.triggerEvent === "order_placed_cod" ? order.orderNumber : undefined,
      },
    };
  }
}
