import { Injectable, Logger } from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import { QueuesService } from "../../common/queues.service";
import { DatabaseService } from "../../db";
import { emailTemplates, orderItems, orders, stores, workspaces } from "../../db/schema";
import {
  formatMoneyMinor,
  getEmailEvent,
  htmlToText,
  lineItemsHtml,
  renderEmailTemplate,
} from "./commerce-engine";
import { publicSlugFor, storefrontBaseUrl } from "./commerce-data";
import { getEnv } from "../../config/env";

const PAYMENT_LABELS: Record<string, string> = {
  cod: "Cash on Delivery",
  bank_transfer: "Bank Transfer",
  card: "Card",
};

@Injectable()
export class EmailTemplatesService {
  private readonly logger = new Logger(EmailTemplatesService.name);

  constructor(
    private readonly dbService: DatabaseService,
    private readonly queues: QueuesService,
  ) {}

  /** Template the merchant saved, else the built-in default. */
  async resolveTemplate(workspaceId: string, storeId: string, eventKey: string) {
    const def = getEmailEvent(eventKey);
    if (!def) return null;
    const [row] = await this.dbService.withTenant(
      workspaceId,
      (tx) =>
        tx
          .select()
          .from(emailTemplates)
          .where(and(eq(emailTemplates.storeId, storeId), eq(emailTemplates.eventKey, eventKey)))
          .limit(1),
      storeId,
    );
    return {
      def,
      row: row || null,
      subject: row?.subject || def.defaultSubject,
      bodyHtml: row?.bodyHtml || def.defaultBody,
      isEnabled: row ? row.isEnabled : true,
    };
  }

  async storeVariables(workspaceId: string, storeId: string) {
    return this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        const [row] = await tx
          .select({ store: stores, workspace: workspaces })
          .from(stores)
          .innerJoin(workspaces, eq(stores.workspaceId, workspaces.id))
          .where(eq(stores.id, storeId))
          .limit(1);
        if (!row) return null;
        const settings = (row.store.settings || {}) as Record<string, any>;
        const publicSlug = publicSlugFor(row.store, row.workspace);
        return {
          store: row.store,
          publicSlug,
          vars: {
            store_name: String(settings.branding?.brandName || row.store.name),
            support_email: String(settings.supportEmail || settings.contactEmail || ""),
            store_url: storefrontBaseUrl(row.store, publicSlug),
          } as Record<string, string>,
        };
      },
      storeId,
    );
  }

  /** Renders and queues one email. Returns false when disabled or no recipient. */
  async sendEvent(params: {
    workspaceId: string;
    storeId: string;
    eventKey: string;
    to: string;
    variables: Record<string, unknown>;
    overrideSubject?: string;
    overrideBodyHtml?: string;
    ignoreDisabled?: boolean;
  }): Promise<{ sent: boolean; reason?: string; subject?: string }> {
    const to = String(params.to || "").trim();
    if (!to || !to.includes("@")) return { sent: false, reason: "No valid recipient email." };
    const tpl = await this.resolveTemplate(params.workspaceId, params.storeId, params.eventKey);
    if (!tpl) return { sent: false, reason: "Unknown email event." };
    if (!tpl.isEnabled && !params.ignoreDisabled) return { sent: false, reason: "Template is turned off." };

    const subject = renderEmailTemplate(params.overrideSubject ?? tpl.subject, params.variables, false)
      .replace(/[\r\n]+/g, " ")
      .slice(0, 250);
    const html = renderEmailTemplate(params.overrideBodyHtml ?? tpl.bodyHtml, params.variables);
    const job = await this.queues.safeEnqueue(this.queues.notifications, "store-notification-email", {
      template: `store_${params.eventKey}`,
      workspaceId: params.workspaceId,
      to,
      subject,
      text: htmlToText(html),
      html,
    });
    if (!job) this.logger.warn(`Email queue unavailable; "${params.eventKey}" email to ${to.replace(/(.).+@/, "$1***@")} not queued.`);

    await this.dbService
      .withTenant(
        params.workspaceId,
        async (tx) => {
          if (tpl.row) {
            await tx
              .update(emailTemplates)
              .set({ sentCount: sql`${emailTemplates.sentCount} + 1`, lastSentAt: new Date() })
              .where(eq(emailTemplates.id, tpl.row.id));
          } else {
            await tx
              .insert(emailTemplates)
              .values({
                workspaceId: params.workspaceId,
                storeId: params.storeId,
                eventKey: params.eventKey,
                subject: "",
                bodyHtml: "",
                isEnabled: true,
                sentCount: 1,
                lastSentAt: new Date(),
              })
              .onConflictDoNothing();
          }
        },
        params.storeId,
      )
      .catch(() => {});
    return { sent: Boolean(job), reason: job ? undefined : "Email queue is not configured.", subject };
  }

  /** Builds the standard order variables and sends `eventKey` to the order's customer. */
  async sendOrderEmail(
    workspaceId: string,
    storeId: string,
    eventKey: string,
    orderId: string,
    extra: Record<string, unknown> = {},
  ) {
    const ctx = await this.storeVariables(workspaceId, storeId);
    if (!ctx) return { sent: false, reason: "Store not found." };
    const data = await this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
        if (!order) return null;
        const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
        return { order, lines };
      },
      storeId,
    );
    if (!data) return { sent: false, reason: "Order not found." };
    const { order, lines } = data;
    const snap = (order.shippingSnapshot || {}) as Record<string, any>;
    const cur = order.currencyCode;
    const trackingUrl = `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/track/${encodeURIComponent(order.orderNumber)}`;
    return this.sendEvent({
      workspaceId,
      storeId,
      eventKey,
      to: String(snap.email || ""),
      variables: {
        ...ctx.vars,
        customer_name: snap.fullName || "there",
        order_number: order.orderNumber,
        order_total: formatMoneyMinor(order.totalMinor, cur),
        subtotal: formatMoneyMinor(order.subtotalMinor, cur),
        discount: formatMoneyMinor(order.discountMinor, cur),
        shipping: formatMoneyMinor(order.shippingMinor, cur),
        payment_method: PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod,
        line_items_html: lineItemsHtml(
          lines.map((l) => ({ title: l.title, variantLabel: l.variantLabel, quantity: l.quantity, lineTotalMinor: l.lineTotalMinor })),
          cur,
        ),
        tracking_url: trackingUrl,
        tracking_number: order.courierTrackingNumber || "",
        courier_name: order.courierProvider || "our courier",
        review_url: `${ctx.vars.store_url}#reviews`,
        ...extra,
      },
    });
  }
}
