import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { DatabaseService } from "../../db";
import { products, productVariants, stockAlerts } from "../../db/schema";
import { EmailTemplatesService } from "../commerce/email-templates.service";
import { MessagingService } from "../messaging/messaging.service";
import { resolveMediaUrl } from "../storefront/storefront.controller";
import { alertPhoneAccount } from "./marketing-shared";

const SWEEP_EVERY_MS = 60_000;
/** With growing pauses this is about two and a half days. */
const MAX_ATTEMPTS = 12;
type Alert = typeof stockAlerts.$inferSelect;

/** Tells shoppers when the product they asked for can be ordered again. Works without Redis; several servers can run it. */
@Injectable()
export class StockAlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StockAlertsService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly emails: EmailTemplatesService,
    private readonly messaging: MessagingService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_AUTOMATION_JOBS === "true") return;
    this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.warn(`Stock alerts failed: ${e?.message || e}`)), SWEEP_EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async sweep(): Promise<{ sent: number; failed: number }> {
    const result = { sent: 0, failed: 0 };
    if (this.running) return result;
    this.running = true;
    try {
      for (const alert of await this.claim()) result[await this.notify(alert)] += 1;
      return result;
    } finally {
      this.running = false;
    }
  }

  private claim(): Promise<Alert[]> {
    return this.dbService.withPlatformScope(async (tx) => {
      // Cut off while sending (server restart): it may have gone out, so it is not sent again.
      await tx
        .update(stockAlerts)
        .set({ status: "failed", note: "Interrupted while sending." })
        .where(and(eq(stockAlerts.status, "sending"), sql`${stockAlerts.updatedAt} < now() - interval '10 minutes'`));
      return tx
        .update(stockAlerts)
        .set({ status: "sending", attempts: sql`${stockAlerts.attempts} + 1` })
        .where(
          inArray(
            stockAlerts.id,
            sql`(SELECT a.id FROM stock_alerts a
                   JOIN products p ON p.id = a.product_id AND p.status = 'active'
                   JOIN product_variants v ON v.id = a.variant_id AND v.is_active
                   JOIN stores s ON s.id = a.store_id AND s.status = 'active'
                   JOIN workspaces w ON w.id = a.workspace_id AND w.status = 'active'
                  WHERE a.status = 'waiting' AND a.next_try_at <= now()
                    AND (SELECT coalesce(sum(greatest(l.on_hand - l.reserved, 0)), 0) FROM inventory_levels l WHERE l.variant_id = a.variant_id) > 0
                  ORDER BY a.created_at LIMIT 100 FOR UPDATE OF a SKIP LOCKED)`,
          ),
        )
        .returning();
    });
  }

  private async notify(alert: Alert): Promise<"sent" | "failed"> {
    let problem = "";
    try {
      problem = await this.send(alert);
    } catch (err: any) {
      problem = err?.message || "Could not be sent.";
    }
    const giveUp = alert.attempts >= MAX_ATTEMPTS;
    await this.dbService.withPlatformScope((tx) =>
      tx
        .update(stockAlerts)
        .set(
          problem
            ? { status: giveUp ? "failed" : "waiting", note: problem.slice(0, 300), nextTryAt: new Date(Date.now() + Math.min(alert.attempts * 30, 360) * 60_000) }
            : { status: "sent", note: "", notifiedAt: new Date() },
        )
        .where(eq(stockAlerts.id, alert.id)),
    );
    return problem ? "failed" : "sent";
  }

  /** "" when the message is on its way, otherwise what went wrong. */
  private async send(alert: Alert): Promise<string> {
    const { workspaceId, storeId } = alert;
    const ctx = await this.emails.storeVariables(workspaceId, storeId);
    const found = await this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        const [row] = await tx
          .select({ product: products, variant: productVariants })
          .from(productVariants)
          .innerJoin(products, eq(products.id, productVariants.productId))
          .where(and(eq(productVariants.id, alert.variantId), eq(productVariants.workspaceId, workspaceId)))
          .limit(1);
        const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(productVariants).where(and(eq(productVariants.productId, alert.productId), eq(productVariants.isActive, true)));
        return { row, many: Number(n) > 1, phone: alert.channel === "email" ? null : await alertPhoneAccount(tx, workspaceId) };
      },
      storeId,
    );
    if (!ctx || !found.row) return "The product no longer exists.";
    const { product, variant } = found.row;
    const title = found.many && variant.title ? `${product.title} (${variant.title})` : product.title;
    const url = `${ctx.vars.store_url}/products/${encodeURIComponent(product.slug)}`;

    if (alert.channel === "email") {
      const res = await this.emails.sendEvent({
        workspaceId,
        storeId,
        eventKey: "back_in_stock",
        to: alert.contact,
        variables: { ...ctx.vars, product_title: title, product_url: url, product_image: resolveMediaUrl(variant.imageUrl || product.mediaUrls?.[0]) },
      });
      return res.sent ? "" : res.reason || "Could not be sent.";
    }
    if (!found.phone) return "Connect an SMS or WhatsApp account to send this.";
    const res = await this.messaging.sendChannelMessage({
      workspaceId,
      storeId,
      messagingAccountId: found.phone.id,
      channel: found.phone.channel,
      recipient: alert.contact,
      body: `${ctx.vars.store_name}: ${title} is back in stock. Order here: ${url}`,
    });
    return res.success ? "" : res.error || "Could not be sent.";
  }
}
