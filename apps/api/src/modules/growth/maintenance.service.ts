import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { isUnlimited } from "@commerce-os/shared";
import { and, eq, gte, sql } from "drizzle-orm";
import { countSince, loadEntitlements, monthStartUtc } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { notifications, orders, subscriptions } from "../../db/schema";
import { GUEST_WISHLIST_DAYS } from "../marketing/marketing-shared";
import { ExportsService } from "./exports.service";
import { VISIT_DAYS_KEPT } from "./store-funnel";

const EVERY_MS = 60 * 60 * 1000;
const PIXEL_EVENT_DAYS = 90;

/** Hourly: tells sellers when they get close to their monthly orders, and clears old data. */
@Injectable()
export class GrowthMaintenanceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GrowthMaintenanceService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly exportsService: ExportsService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_GROWTH_MAINTENANCE === "true") return;
    this.timer = setInterval(() => void this.run().catch((e) => this.logger.warn(`Maintenance failed: ${e?.message || e}`)), EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run(now = new Date()) {
    await this.exportsService.removeExpired();
    await this.dbService.withPlatformScope(async (tx) => {
      await tx.execute(sql`DELETE FROM pixel_events WHERE created_at < now() - make_interval(days => ${PIXEL_EVENT_DAYS}::int)`);
      await tx.execute(sql`DELETE FROM storefront_visits WHERE created_at < now() - make_interval(days => ${VISIT_DAYS_KEPT}::int)`);
      await tx.execute(sql`DELETE FROM order_lifecycle_events WHERE processed_at < now() - interval '30 days'`);
      await tx.execute(sql`DELETE FROM wishlist_items w WHERE w.account_id IS NULL AND NOT EXISTS (
        SELECT 1 FROM wishlist_items n WHERE n.store_id = w.store_id AND n.owner_key = w.owner_key AND n.created_at > now() - make_interval(days => ${GUEST_WISHLIST_DAYS}::int))`);
      await tx.execute(sql`DELETE FROM stock_alerts WHERE status IN ('sent', 'failed') AND updated_at < now() - interval '180 days'`);
      // Contact details of carts that were never ordered are not kept for long.
      await tx.execute(sql`DELETE FROM abandoned_checkouts WHERE status IN ('open', 'expired') AND last_activity_at < now() - interval '90 days'`);
    });
    await this.warnAboutOrderLimit(now);
  }

  async warnAboutOrderLimit(now = new Date()): Promise<number> {
    const since = monthStartUtc(now);
    const busy = await this.dbService.withPlatformScope((tx) =>
      tx
        .select({ workspaceId: orders.workspaceId })
        .from(orders)
        .innerJoin(subscriptions, eq(subscriptions.workspaceId, orders.workspaceId))
        .where(gte(orders.createdAt, since))
        .groupBy(orders.workspaceId, subscriptions.maxMonthlyOrders)
        .having(sql`count(*) >= ${subscriptions.maxMonthlyOrders} * 0.8`),
    );
    let sent = 0;
    for (const { workspaceId } of busy) {
      await this.dbService.withTenant(workspaceId, async (tx) => {
        const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.workspaceId, workspaceId)).limit(1);
        const limit = Number(sub?.maxMonthlyOrders || 0);
        if (!limit || isUnlimited(limit)) return;
        const used = await countSince(tx, orders, workspaceId, since);
        const { planName } = await loadEntitlements(tx, workspaceId);
        const full = used >= limit;
        const title = full ? "You have used all orders of this month" : "80% of this month's orders used";
        const [told] = await tx
          .select({ id: notifications.id })
          .from(notifications)
          .where(and(eq(notifications.workspaceId, workspaceId), eq(notifications.title, title), gte(notifications.createdAt, since)))
          .limit(1);
        if (told) return;
        await tx.insert(notifications).values({
          workspaceId,
          category: "billing",
          severity: "warning",
          title,
          body: `${used.toLocaleString("en-US")} of ${limit.toLocaleString("en-US")} orders on the ${planName} plan. Your store keeps taking orders. Upgrade for a higher limit.`,
          actionUrl: "/settings/billing",
        });
        sent += 1;
      });
    }
    return sent;
  }
}
