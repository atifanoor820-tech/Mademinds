import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from "@nestjs/common";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { CryptoService } from "../../common/crypto.service";
import { RedisService } from "../../common/redis.service";
import { getEnv } from "../../config/env";
import { DatabaseService } from "../../db";
import {
  notifications,
  orders,
  paymentSessions,
  storePaymentGateways,
  stores,
  users,
  workspaceMembers,
} from "../../db/schema";
import type { PaymentAction, PaymentProvider } from "../../db/schema/payments";
import { EmailTemplatesService } from "../commerce/email-templates.service";
import { TrackingService } from "../growth/tracking.service";
import { GATEWAYS, FetchLike, Creds, StartResult, VerifyResult, supportsCurrency } from "./gateway-adapters";

export const ONLINE_METHODS = new Set(["card", "online"]);

export interface PaymentHandoff {
  sessionId: string;
  provider: PaymentProvider;
  payUrl: string;
  action: PaymentAction | null;
  error?: string;
}

const appBase = () => getEnv().APP_BASE_URL.replace(/\/$/, "");
export const paymentPageUrl = (sessionId: string) => `${appBase()}/payment/${sessionId}`;
export const paymentReturnUrl = (sessionId: string) => `${appBase()}/api/v1/public/payments/${sessionId}/return`;
export const paymentWebhookUrl = (gatewayId: string) => `${appBase()}/api/v1/public/payments/webhook/${gatewayId}`;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  /** Overridable in tests. */
  fetchImpl: FetchLike = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });

  constructor(
    private readonly dbService: DatabaseService,
    private readonly crypto: CryptoService,
    private readonly redis: RedisService,
    @Optional() private readonly emailTemplates?: EmailTemplatesService,
    @Optional() private readonly tracking?: TrackingService,
  ) {}

  // ------------------------------------------------------------------ gateway lookup
  /** Active gateways that can charge this store's currency, best first. */
  async activeGateways(workspaceId: string, storeId: string, currencyCode: string) {
    const rows = await this.dbService.withTenant(
      workspaceId,
      (tx) =>
        tx
          .select()
          .from(storePaymentGateways)
          .where(and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.isActive, true)))
          .orderBy(asc(storePaymentGateways.position), asc(storePaymentGateways.createdAt)),
      storeId,
    );
    return rows.filter((g) => GATEWAYS[g.provider] && supportsCurrency(g.provider, currencyCode));
  }

  /** Throws a friendly error if the store can't take online payments (checked before the order is created). */
  async assertCanChargeOnline(workspaceId: string, storeId: string, currencyCode: string, provider?: string | null) {
    const list = await this.activeGateways(workspaceId, storeId, currencyCode);
    const pick = provider ? list.find((g) => g.provider === provider) : list[0];
    if (!pick) {
      throw new BadRequestException(
        provider
          ? `${GATEWAYS[provider as PaymentProvider]?.label || provider} is not available for this store.`
          : "Online payment is not available for this store yet. Please choose cash on delivery.",
      );
    }
    return pick;
  }

  // ------------------------------------------------------------------ start
  /** Creates a payment session for an unpaid order and asks the gateway for a checkout. */
  async startForOrder(params: { workspaceId: string; storeId: string; orderId: string; provider?: string | null }): Promise<PaymentHandoff> {
    const { workspaceId, storeId, orderId } = params;
    const { order, store } = await this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        const [order] = await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.storeId, storeId))).limit(1);
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        return { order, store };
      },
      storeId,
    );
    if (!order || !store) throw new NotFoundException("Order not found.");
    if (order.paymentStatus === "paid") throw new BadRequestException("This order is already paid.");
    if (order.orderStatus === "cancelled") throw new BadRequestException("This order was cancelled.");

    // A COD order only pays its advance online; the rest goes to the courier.
    const isAdvance = Number(order.codAdvanceMinor || 0) > 0 && order.paymentMethod === "cod";
    if (isAdvance && order.advanceVerifiedAt) throw new BadRequestException("The advance for this order is already paid.");
    const amountMinor = isAdvance ? Number(order.codAdvanceMinor) : Math.max(0, Number(order.totalMinor || 0) - Number(order.advancePaidMinor || 0));
    if (amountMinor <= 0) throw new BadRequestException("Nothing left to pay on this order.");

    const gateway = await this.assertCanChargeOnline(workspaceId, storeId, order.currencyCode, params.provider);
    const adapter = GATEWAYS[gateway.provider];
    const sessionId = randomUUID();

    await this.dbService.withTenant(
      workspaceId,
      (tx) =>
        tx.insert(paymentSessions).values({
          id: sessionId,
          workspaceId,
          storeId,
          orderId,
          gatewayId: gateway.id,
          provider: gateway.provider,
          mode: gateway.mode,
          amountMinor,
          currencyCode: order.currencyCode,
          purpose: isAdvance ? "cod_advance" : "order",
        }),
      storeId,
    );

    const snap = (order.shippingSnapshot || {}) as Record<string, any>;
    let result: StartResult;
    try {
      result = await adapter.start(this.crypto.decryptJson<Creds>(gateway.credentialsEncrypted), {
        sessionId,
        orderNumber: order.orderNumber,
        amountMinor,
        currencyCode: order.currencyCode,
        description: isAdvance ? `Advance for order ${order.orderNumber}` : `Order ${order.orderNumber}`,
        customer: { name: String(snap.fullName || ""), email: snap.email || null, phone: snap.phone || null },
        returnUrl: paymentReturnUrl(sessionId),
        cancelUrl: paymentPageUrl(sessionId),
        mode: gateway.mode,
        storeName: store.name,
      }, this.fetchImpl);
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Gateway error";
      this.logger.warn(`Payment start failed (${gateway.provider}) for order ${order.orderNumber}: ${reason}`);
      await this.dbService.withTenant(
        workspaceId,
        (tx) => tx.update(paymentSessions).set({ status: "failed", failureReason: reason.slice(0, 300), updatedAt: new Date() }).where(eq(paymentSessions.id, sessionId)),
        storeId,
      );
      return { sessionId, provider: gateway.provider, payUrl: paymentPageUrl(sessionId), action: null, error: "The payment page could not be opened. Please try again." };
    }

    await this.dbService.withTenant(
      workspaceId,
      (tx) =>
        tx
          .update(paymentSessions)
          .set({ providerRef: result.providerRef || null, action: result.action, updatedAt: new Date() })
          .where(eq(paymentSessions.id, sessionId)),
      storeId,
    );
    return { sessionId, provider: gateway.provider, payUrl: paymentPageUrl(sessionId), action: result.action };
  }

  // ------------------------------------------------------------------ public reads
  async loadSessionPublic(sessionId: string) {
    return this.dbService.withPlatformScope(async (tx) => {
      const [row] = await tx
        .select({ session: paymentSessions, order: orders, store: stores, gateway: storePaymentGateways })
        .from(paymentSessions)
        .innerJoin(orders, eq(paymentSessions.orderId, orders.id))
        .innerJoin(stores, eq(paymentSessions.storeId, stores.id))
        .leftJoin(storePaymentGateways, eq(paymentSessions.gatewayId, storePaymentGateways.id))
        .where(eq(paymentSessions.id, sessionId))
        .limit(1);
      return row || null;
    });
  }

  // ------------------------------------------------------------------ confirm
  async handleReturn(sessionId: string, params: Record<string, string>): Promise<VerifyResult> {
    const row = await this.loadSessionPublic(sessionId);
    if (!row) throw new NotFoundException("Payment not found.");
    const { session, gateway } = row;
    if (session.status === "paid") return { status: "paid" };
    if (!gateway) return { status: "failed", reason: "This payment method was removed by the store." };
    const adapter = GATEWAYS[session.provider];
    let result: VerifyResult;
    try {
      result = await adapter.verifyReturn(
        this.crypto.decryptJson<Creds>(gateway.credentialsEncrypted),
        { id: session.id, providerRef: session.providerRef, amountMinor: session.amountMinor, currencyCode: session.currencyCode, mode: session.mode },
        { ...params, __returnUrl: paymentReturnUrl(session.id) },
        this.fetchImpl,
      );
    } catch (err) {
      this.logger.warn(`Payment verify error (${session.provider}) session ${session.id}: ${err instanceof Error ? err.message : err}`);
      return { status: "pending" };
    }
    if (result.status === "paid") {
      await this.markPaid(session.workspaceId, session.id, result.providerPaymentId || null, result.raw || {});
    } else if (result.status === "failed") {
      await this.markFailed(session.workspaceId, session.storeId, session.id, result.reason, result.raw || {});
    }
    return result;
  }

  async handleWebhook(gatewayId: string, rawBody: string, headers: Record<string, string | undefined>) {
    const gateway = await this.dbService.withPlatformScope(async (tx) => {
      const [g] = await tx.select().from(storePaymentGateways).where(eq(storePaymentGateways.id, gatewayId)).limit(1);
      return g;
    });
    if (!gateway) throw new NotFoundException("Unknown gateway.");
    const adapter = GATEWAYS[gateway.provider];
    if (!adapter.verifyWebhook) throw new BadRequestException("This gateway does not use webhooks.");
    const event = adapter.verifyWebhook(this.crypto.decryptJson<Creds>(gateway.credentialsEncrypted), rawBody, headers);
    if (!event) return { received: true, handled: false };
    const session = await this.dbService.withTenant(gateway.workspaceId, async (tx) => {
      const [s] = await tx
        .select()
        .from(paymentSessions)
        .where(and(eq(paymentSessions.provider, gateway.provider), eq(paymentSessions.providerRef, event.providerRef), eq(paymentSessions.storeId, gateway.storeId)))
        .limit(1);
      return s;
    }, gateway.storeId);
    if (!session) return { received: true, handled: false };
    if (event.status === "paid") await this.markPaid(session.workspaceId, session.id, event.providerPaymentId || null, event.raw || {});
    else await this.markFailed(session.workspaceId, session.storeId, session.id, "Payment failed at the gateway.", event.raw || {});
    return { received: true, handled: true };
  }

  /** Idempotent: marks the session + order paid once, then tells the seller. */
  async markPaid(workspaceId: string, sessionId: string, providerPaymentId: string | null, raw: Record<string, unknown>) {
    const outcome = await this.dbService.withTenant(workspaceId, async (tx) => {
      const [session] = await tx.select().from(paymentSessions).where(eq(paymentSessions.id, sessionId)).for("update").limit(1);
      if (!session || session.status === "paid") return null;
      const now = new Date();
      await tx
        .update(paymentSessions)
        .set({ status: "paid", providerPaymentId, rawResult: raw, paidAt: now, failureReason: "", updatedAt: now })
        .where(eq(paymentSessions.id, sessionId));

      const [order] = await tx.select().from(orders).where(eq(orders.id, session.orderId)).for("update").limit(1);
      if (!order) return null;
      const paidMinor = Math.min(Number(order.totalMinor || 0), Number(order.advancePaidMinor || 0) + Number(session.amountMinor));
      const codLeft = session.purpose === "cod_advance" ? Math.max(0, Number(order.codDueMinor || 0) - Number(session.amountMinor)) : 0;
      const [updated] = await tx
        .update(orders)
        .set({
          paymentStatus: codLeft > 0 ? "partially_paid" : "paid",
          paymentProofStatus: "verified",
          advancePaidMinor: paidMinor,
          advanceVerifiedAt: now,
          codDueMinor: codLeft,
          // Paying the advance is the confirmation, so nobody has to call this customer.
          ...(session.purpose === "cod_advance" ? { codConfirmationStatus: "confirmed" } : {}),
          paymentReference: providerPaymentId || session.providerRef || order.paymentReference,
          orderStatus: order.orderStatus === "pending" || order.orderStatus === "awaiting_confirmation" ? "confirmed" : order.orderStatus,
          paymentSnapshot: {
            ...((order.paymentSnapshot || {}) as Record<string, unknown>),
            gateway: session.provider,
            gatewayMode: session.mode,
            gatewayPaymentId: providerPaymentId,
            paidAt: now.toISOString(),
          },
          updatedAt: now,
        })
        .where(eq(orders.id, order.id))
        .returning();

      if (session.gatewayId) {
        await tx.update(storePaymentGateways).set({ lastPaymentAt: now }).where(eq(storePaymentGateways.id, session.gatewayId));
      }

      const label = GATEWAYS[session.provider]?.label || session.provider;
      const amount = `${session.currencyCode} ${(Number(session.amountMinor) / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
      const customerName = String(((order.shippingSnapshot || {}) as Record<string, unknown>).fullName || "A customer");
      const [note] = await tx
        .insert(notifications)
        .values({
          workspaceId,
          storeId: session.storeId,
          category: "finance",
          severity: order.orderStatus === "cancelled" ? "warning" : "success",
          title:
            order.orderStatus === "cancelled"
              ? `Payment received for cancelled order ${order.orderNumber}`
              : `Payment received: ${amount}`,
          body:
            order.orderStatus === "cancelled"
              ? `${customerName} paid ${amount} via ${label} after the order was cancelled. Restore the order or refund the customer.`
              : `${customerName} paid ${amount} ${codLeft > 0 ? "in advance " : ""}for order ${order.orderNumber} via ${label}${session.mode === "test" ? " (test mode)" : ""}.${codLeft > 0 ? ` The courier collects ${session.currencyCode} ${(codLeft / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}.` : ""}`,
          actionUrl: "/orders",
        })
        .returning();
      return { session, order: updated, note, label, amount, customerName };
    }, undefined);

    if (!outcome) return;
    const { session, order, note, label, amount, customerName } = outcome;

    // Live toast in the seller's dashboard + order list refresh.
    const occurredAt = new Date().toISOString();
    await this.redis
      .publishTenantEvent({
        id: note.id,
        type: "notification.created",
        workspaceId,
        storeId: session.storeId,
        payload: { notification: { id: note.id, title: note.title, body: note.body, severity: note.severity, category: note.category } },
        occurredAt,
      })
      .catch(() => {});
    await this.redis
      .publishTenantEvent({
        id: order.id,
        type: "order.updated",
        workspaceId,
        storeId: session.storeId,
        payload: { orderId: order.id, orderNumber: order.orderNumber, paymentStatus: order.paymentStatus },
        occurredAt,
      })
      .catch(() => {});

    void this.emailSeller(workspaceId, session.storeId, session.gatewayId, {
      amount,
      label,
      customerName,
      orderNumber: order.orderNumber,
      testMode: session.mode === "test",
    }).catch(() => {});
    if (this.tracking && order.orderStatus !== "cancelled") void this.tracking.reportPurchase(workspaceId, session.storeId, order.id).catch(() => {});
    if (this.emailTemplates) {
      void this.emailTemplates.sendOrderEmail(workspaceId, session.storeId, "order_confirmation", order.id).catch(() => {});
    }
  }

  async markFailed(workspaceId: string, storeId: string, sessionId: string, reason: string, raw: Record<string, unknown>) {
    await this.dbService.withTenant(
      workspaceId,
      (tx) =>
        tx
          .update(paymentSessions)
          .set({ status: "failed", failureReason: reason.slice(0, 300), rawResult: raw, updatedAt: new Date() })
          .where(and(eq(paymentSessions.id, sessionId), eq(paymentSessions.status, "pending"))),
      storeId,
    );
  }

  private async emailSeller(
    workspaceId: string,
    storeId: string,
    gatewayId: string | null,
    info: { amount: string; label: string; customerName: string; orderNumber: string; testMode: boolean },
  ) {
    if (!this.emailTemplates) return;
    const to = await this.dbService.withTenant(workspaceId, async (tx) => {
      if (gatewayId) {
        const [g] = await tx.select({ alertEmail: storePaymentGateways.alertEmail }).from(storePaymentGateways).where(eq(storePaymentGateways.id, gatewayId)).limit(1);
        if (g?.alertEmail) return g.alertEmail;
      }
      const [store] = await tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1);
      const s = (store?.settings || {}) as Record<string, any>;
      if (s.supportEmail || s.contactEmail) return String(s.supportEmail || s.contactEmail);
      const [owner] = await tx
        .select({ email: users.email })
        .from(workspaceMembers)
        .innerJoin(users, eq(workspaceMembers.userId, users.id))
        .where(eq(workspaceMembers.workspaceId, workspaceId))
        .orderBy(asc(workspaceMembers.createdAt))
        .limit(1);
      return owner?.email || "";
    }, storeId);
    if (!to) return;
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    await this.emailTemplates.sendEvent({
      workspaceId,
      storeId,
      eventKey: "order_confirmation",
      to,
      ignoreDisabled: true,
      variables: {},
      overrideSubject: `💰 Payment received: ${info.amount} (${info.orderNumber})${info.testMode ? " [TEST]" : ""}`,
      overrideBodyHtml: `<h2>Payment received</h2><p><b>${esc(info.customerName)}</b> paid <b>${esc(info.amount)}</b> for order <b>${esc(info.orderNumber)}</b> via ${esc(info.label)}.</p>${info.testMode ? "<p><i>This was a test-mode payment — no real money moved.</i></p>" : ""}<p>The order is marked paid and confirmed in your dashboard.</p>`,
    });
  }

  // ------------------------------------------------------------------ admin helpers
  async recentSessions(workspaceId: string, storeId: string, limit = 30) {
    return this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        const rows = await tx
          .select({
            id: paymentSessions.id,
            provider: paymentSessions.provider,
            mode: paymentSessions.mode,
            status: paymentSessions.status,
            amountMinor: paymentSessions.amountMinor,
            currencyCode: paymentSessions.currencyCode,
            failureReason: paymentSessions.failureReason,
            providerPaymentId: paymentSessions.providerPaymentId,
            paidAt: paymentSessions.paidAt,
            createdAt: paymentSessions.createdAt,
            orderId: paymentSessions.orderId,
          })
          .from(paymentSessions)
          .where(eq(paymentSessions.storeId, storeId))
          .orderBy(desc(paymentSessions.createdAt))
          .limit(limit);
        const ids = [...new Set(rows.map((r) => r.orderId))];
        const nums = ids.length
          ? await tx.select({ id: orders.id, orderNumber: orders.orderNumber }).from(orders).where(inArray(orders.id, ids))
          : [];
        const map = new Map(nums.map((n) => [n.id, n.orderNumber]));
        return rows.map((r) => ({ ...r, orderNumber: map.get(r.orderId) || "" }));
      },
      storeId,
    );
  }
}
