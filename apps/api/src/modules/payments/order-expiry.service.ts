import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { and, asc, desc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import {
  giftCards,
  giftCardTransactions,
  inventoryLevels,
  inventoryLocations,
  inventoryMovements,
  notifications,
  orderItems,
  orders,
  paymentSessions,
  stores,
} from "../../db/schema";
import { PaymentsService } from "./payments.service";

/** Default minutes a shopper gets to finish an online payment (per store: paymentSettings.onlinePaymentTimeoutMinutes). */
export const DEFAULT_ONLINE_PAYMENT_TIMEOUT_MIN = 60;
const SWEEP_EVERY_MS = 5 * 60 * 1000;

export function storeTimeoutMinutes(settings: unknown): number {
  const raw = Number((settings as any)?.paymentSettings?.onlinePaymentTimeoutMinutes);
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_ONLINE_PAYMENT_TIMEOUT_MIN;
  return Math.min(7 * 24 * 60, Math.max(15, Math.round(raw)));
}

/**
 * Cancels online-payment orders the shopper never paid for, releases their reserved stock,
 * and gives back gift-card balance — so abandoned gateway checkouts don't lock inventory forever.
 */
@Injectable()
export class OrderExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderExpiryService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
    private readonly payments: PaymentsService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_ORDER_EXPIRY === "true") return;
    this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.warn(`Expiry sweep failed: ${e?.message || e}`)), SWEEP_EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** One pass. Safe to run on several API instances: a short Redis lock keeps one sweeper per window. */
  async sweep(now = new Date()): Promise<{ cancelled: number; recoveredPaid: number }> {
    if (this.running) return { cancelled: 0, recoveredPaid: 0 };
    const lock = await this.redis.checkRateLimit("order-expiry-sweep", "global", 1, 240).catch(() => null);
    if (lock && !lock.allowed) return { cancelled: 0, recoveredPaid: 0 };
    this.running = true;
    try {
      // Candidates older than the minimum timeout; the per-store timeout is applied below.
      const candidates = await this.dbService.withPlatformScope((tx) =>
        tx
          .select({ id: orders.id, workspaceId: orders.workspaceId, storeId: orders.storeId, createdAt: orders.createdAt, settings: stores.settings })
          .from(orders)
          .innerJoin(stores, eq(orders.storeId, stores.id))
          .where(
            and(
              or(inArray(orders.paymentMethod, ["card", "online"]), gt(orders.codAdvanceMinor, 0)),
              eq(orders.paymentStatus, "awaiting_payment"),
              eq(orders.orderStatus, "pending"),
              lt(orders.createdAt, new Date(now.getTime() - 15 * 60 * 1000)),
              sql`EXISTS (SELECT 1 FROM payment_sessions ps WHERE ps.order_id = ${orders.id})`,
            ),
          )
          .orderBy(asc(orders.createdAt))
          .limit(200),
      );

      let cancelled = 0;
      let recoveredPaid = 0;
      for (const c of candidates) {
        const deadline = c.createdAt.getTime() + storeTimeoutMinutes(c.settings) * 60 * 1000;
        if (deadline > now.getTime()) continue;

        // Last chance: ask gateways that support a server lookup (Stripe, Easypaisa) before cancelling.
        const [latest] = await this.dbService.withTenant(
          c.workspaceId,
          (tx) =>
            tx
              .select({ id: paymentSessions.id, status: paymentSessions.status })
              .from(paymentSessions)
              .where(eq(paymentSessions.orderId, c.id))
              .orderBy(desc(paymentSessions.createdAt))
              .limit(1),
          c.storeId,
        );
        if (latest?.status === "pending") {
          const r = await this.payments.handleReturn(latest.id, {}).catch(() => null);
          if (r?.status === "paid") {
            recoveredPaid++;
            continue;
          }
        }
        if (await this.cancelUnpaid(c.workspaceId, c.storeId, c.id)) cancelled++;
      }
      if (cancelled || recoveredPaid) this.logger.log(`Online payment expiry: ${cancelled} cancelled, ${recoveredPaid} found paid.`);
      return { cancelled, recoveredPaid };
    } finally {
      this.running = false;
    }
  }

  /** Cancels one unpaid online order. Returns false if it was paid or changed meanwhile. */
  async cancelUnpaid(workspaceId: string, storeId: string, orderId: string): Promise<boolean> {
    const done = await this.dbService.withTenant(
      workspaceId,
      async (tx) => {
        const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update").limit(1);
        if (!order || order.paymentStatus !== "awaiting_payment" || order.orderStatus !== "pending") return null;

        // 1. Release reserved stock (deterministic lock order).
        const items = (await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id)))
          .filter((i) => i.variantId && i.qtyReserved > 0)
          .sort((a, b) => String(a.variantId).localeCompare(String(b.variantId)));
        let [loc] = await tx
          .select()
          .from(inventoryLocations)
          .where(and(eq(inventoryLocations.storeId, storeId), eq(inventoryLocations.isDefault, true)))
          .limit(1);
        if (!loc) [loc] = await tx.select().from(inventoryLocations).where(eq(inventoryLocations.storeId, storeId)).limit(1);
        let released = 0;
        for (const it of items) {
          if (loc) {
            const [lv] = await tx
              .select()
              .from(inventoryLevels)
              .where(and(eq(inventoryLevels.variantId, it.variantId!), eq(inventoryLevels.locationId, loc.id)))
              .for("update")
              .limit(1);
            if (lv) {
              const qty = Math.min(lv.reserved, it.qtyReserved);
              const nextReserved = Math.max(0, lv.reserved - qty);
              await tx.update(inventoryLevels).set({ reserved: nextReserved, updatedAt: new Date() }).where(eq(inventoryLevels.id, lv.id));
              if (qty > 0) {
                released += qty;
                await tx.insert(inventoryMovements).values({
                  workspaceId,
                  storeId,
                  productId: it.productId,
                  variantId: it.variantId,
                  locationId: loc.id,
                  quantityChange: qty,
                  stockBefore: Math.max(0, lv.onHand - lv.reserved),
                  stockAfter: Math.max(0, lv.onHand - nextReserved),
                  reason: `Order ${order.orderNumber} cancelled: online payment not completed`,
                  referenceType: "order_release",
                  referenceId: order.id,
                });
              }
            }
          }
          await tx.update(orderItems).set({ qtyReserved: 0, qtyCancelled: it.quantity }).where(eq(orderItems.id, it.id));
        }

        // 2. Give back gift-card balance used on this order (once).
        const giftTx = await tx.select().from(giftCardTransactions).where(eq(giftCardTransactions.orderId, order.id));
        if (!giftTx.some((t) => t.kind === "refund")) {
          for (const t of giftTx.filter((x) => x.kind === "redeem" && x.amountMinor < 0)) {
            const [card] = await tx.select().from(giftCards).where(eq(giftCards.id, t.giftCardId)).for("update").limit(1);
            if (!card) continue;
            const balance = Number(card.balanceMinor) + Math.abs(Number(t.amountMinor));
            await tx.update(giftCards).set({ balanceMinor: balance, updatedAt: new Date() }).where(eq(giftCards.id, card.id));
            await tx.insert(giftCardTransactions).values({
              workspaceId,
              giftCardId: card.id,
              orderId: order.id,
              kind: "refund",
              amountMinor: Math.abs(Number(t.amountMinor)),
              balanceAfterMinor: balance,
              note: `Returned: order ${order.orderNumber} was not paid`,
            });
          }
        }

        // 3. Cancel the order and its open payment sessions.
        const now = new Date();
        await tx
          .update(orders)
          .set({
            orderStatus: "cancelled",
            paymentStatus: "expired",
            cancelledAt: now,
            cancelReason: "Online payment was not completed in time.",
            // The visitor details kept for the purchase event are not needed any more.
            paymentSnapshot: sql`${orders.paymentSnapshot} - 'tracking'`,
            version: order.version + 1,
            updatedAt: now,
          })
          .where(eq(orders.id, order.id));
        await tx
          .update(paymentSessions)
          .set({ status: "cancelled", failureReason: "Payment window expired.", updatedAt: now })
          .where(and(eq(paymentSessions.orderId, order.id), eq(paymentSessions.status, "pending")));
        await tx.insert(notifications).values({
          workspaceId,
          storeId,
          category: "order",
          severity: "info",
          title: `Unpaid order ${order.orderNumber} cancelled`,
          body: `The customer didn't finish the online payment, so the order was cancelled and ${released} reserved item${released === 1 ? "" : "s"} went back to stock.`,
          actionUrl: "/orders",
        });
        return { order, released };
      },
      storeId,
    );
    if (!done) return false;
    await this.redis
      .publishTenantEvent({
        id: done.order.id,
        type: "order.updated",
        workspaceId,
        storeId,
        payload: { orderId: done.order.id, orderNumber: done.order.orderNumber, status: "cancelled" },
        occurredAt: new Date().toISOString(),
      })
      .catch(() => {});
    return true;
  }
}
