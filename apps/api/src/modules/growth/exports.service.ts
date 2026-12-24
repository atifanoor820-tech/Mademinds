import { randomBytes } from "node:crypto";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from "@nestjs/common";
import { eq, sql, type SQL } from "drizzle-orm";
import { CryptoService } from "../../common/crypto.service";
import { loadEntitlements } from "../../common/plan-limits";
import { getEnv } from "../../config/env";
import { type AppDb, DatabaseService } from "../../db";
import { reportExports, reportSchedules, stores } from "../../db/schema";
import { csvCell } from "../commerce/commerce-engine";
import { EmailTemplatesService } from "../commerce/email-templates.service";

const SWEEP_EVERY_MS = 60_000;
const MAX_ROWS = 50_000;
const KEEP_DAYS = 30;
const LINK_DAYS = 7;

type Range = { from: Date; to: Date };
type Report = { label: string; period: boolean; query: (storeId: string, r: Range) => SQL };

const money = (column: SQL) => sql`round(${column}::numeric / 100, 2)`;
/** Orders in another currency are turned back into the store's currency with the rate they were placed at. */
const inStoreCurrency = (column: SQL) => sql`round(${column}::numeric / nullif(o.exchange_rate, 0) / 100, 2)`;
const isCancelled = sql`lower(o.order_status) IN ('cancelled', 'canceled')`;

/** The column names in the queries are the headings in the file. */
export const REPORTS: Record<string, Report> = {
  orders: {
    label: "Orders",
    period: true,
    query: (storeId, r) => sql`
      SELECT o.order_number AS "Order", to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS "Placed (UTC)",
             o.order_status AS "Status", o.payment_method AS "Payment method", o.payment_status AS "Payment status",
             o.shipping_snapshot->>'fullName' AS "Customer", o.shipping_snapshot->>'phone' AS "Phone", o.shipping_snapshot->>'email' AS "Email",
             o.shipping_snapshot->>'city' AS "City", o.shipping_snapshot->>'countryCode' AS "Country",
             o.currency_code AS "Currency", ${money(sql`o.subtotal_minor`)} AS "Subtotal", ${money(sql`o.discount_minor`)} AS "Discount",
             ${money(sql`o.shipping_minor`)} AS "Shipping", ${money(sql`o.total_minor`)} AS "Total", ${money(sql`o.advance_paid_minor`)} AS "Paid",
             ${money(sql`o.cod_due_minor`)} AS "COD to collect", ${inStoreCurrency(sql`o.total_minor`)} AS "Total in store currency",
             o.courier_provider AS "Courier", o.courier_tracking_number AS "Tracking number"
        FROM orders o WHERE o.store_id = ${storeId} AND o.created_at >= ${r.from.toISOString()}::timestamptz AND o.created_at < ${r.to.toISOString()}::timestamptz
       ORDER BY o.created_at`,
  },
  sales: {
    label: "Sales by day",
    period: true,
    query: (storeId, r) => sql`
      SELECT to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "Day (UTC)", count(*) AS "Orders",
             count(*) FILTER (WHERE ${isCancelled}) AS "Cancelled",
             coalesce(sum(${inStoreCurrency(sql`o.total_minor`)}) FILTER (WHERE NOT ${isCancelled}), 0) AS "Sales",
             coalesce(sum(${inStoreCurrency(sql`o.discount_minor`)}) FILTER (WHERE NOT ${isCancelled}), 0) AS "Discounts",
             coalesce(sum(${inStoreCurrency(sql`o.shipping_minor`)}) FILTER (WHERE NOT ${isCancelled}), 0) AS "Shipping"
        FROM orders o WHERE o.store_id = ${storeId} AND o.created_at >= ${r.from.toISOString()}::timestamptz AND o.created_at < ${r.to.toISOString()}::timestamptz
       GROUP BY 1 ORDER BY 1`,
  },
  products: {
    label: "Products sold",
    period: true,
    query: (storeId, r) => sql`
      SELECT i.title AS "Product", i.variant_label AS "Variant", i.sku AS "SKU", sum(i.quantity) AS "Units sold",
             count(DISTINCT o.id) AS "Orders", sum(${inStoreCurrency(sql`i.line_total_minor`)}) AS "Sales"
        FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE o.store_id = ${storeId} AND NOT ${isCancelled} AND o.created_at >= ${r.from.toISOString()}::timestamptz AND o.created_at < ${r.to.toISOString()}::timestamptz
       GROUP BY 1, 2, 3 ORDER BY 6 DESC`,
  },
  customers: {
    label: "New customers",
    period: true,
    query: (storeId, r) => sql`
      SELECT c.full_name AS "Name", c.email AS "Email", c.phone AS "Phone", c.city AS "City", c.country_code AS "Country",
             c.orders_count AS "Orders", c.marketing_opt_in AS "Accepts marketing", to_char(c.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "Added (UTC)"
        FROM customers c WHERE c.store_id = ${storeId} AND c.created_at >= ${r.from.toISOString()}::timestamptz AND c.created_at < ${r.to.toISOString()}::timestamptz
       ORDER BY c.created_at`,
  },
  inventory: {
    label: "Stock right now",
    period: false,
    query: (storeId) => sql`
      SELECT p.title AS "Product", v.title AS "Variant", v.sku AS "SKU", coalesce(sum(l.on_hand), 0) AS "On hand",
             coalesce(sum(l.reserved), 0) AS "Reserved", coalesce(sum(greatest(l.on_hand - l.reserved, 0)), 0) AS "Available"
        FROM product_variants v JOIN products p ON p.id = v.product_id LEFT JOIN inventory_levels l ON l.variant_id = v.id
       WHERE v.store_id = ${storeId} AND p.status <> 'archived'
       GROUP BY p.title, v.title, v.sku ORDER BY 1, 2`,
  },
};

// --------------------------------------------------------------------- time zones
const partsIn = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { year: n("year"), month: n("month"), day: n("day"), asUtc: Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) };
};
/** The moment a wall-clock time happens in a time zone. */
export function zonedTime(year: number, month: number, day: number, hour: number, timeZone: string): Date {
  const wall = Date.UTC(year, month - 1, day, hour);
  let guess = wall;
  // Twice, for the days on which the clocks change.
  for (let i = 0; i < 2; i += 1) guess = wall - (partsIn(new Date(guess), timeZone).asUtc - guess);
  return new Date(guess);
}
export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export type ScheduleTime = { frequency: "daily" | "weekly" | "monthly"; dayOfWeek: number; dayOfMonth: number; hour: number; timeZone: string };

export function nextRun(s: ScheduleTime, after: Date): Date {
  const start = partsIn(after, s.timeZone);
  for (let i = 0; i <= 62; i += 1) {
    const d = new Date(Date.UTC(start.year, start.month - 1, start.day + i));
    const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    if (s.frequency === "weekly" && d.getUTCDay() !== s.dayOfWeek) continue;
    // The 31st means the last day in shorter months.
    if (s.frequency === "monthly" && d.getUTCDate() !== Math.min(s.dayOfMonth, lastDay)) continue;
    const at = zonedTime(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), s.hour, s.timeZone);
    if (at > after) return at;
  }
  return new Date(after.getTime() + 24 * 3600_000);
}

/** The full days before the run: yesterday, the last 7 days, or the last month. */
export function periodFor(s: Pick<ScheduleTime, "frequency" | "timeZone">, now: Date): Range {
  const t = partsIn(now, s.timeZone);
  const back = { daily: [0, 1], weekly: [0, 7], monthly: [1, 0] }[s.frequency];
  const from = new Date(Date.UTC(t.year, t.month - 1 - back[0], t.day - back[1]));
  // One month before the 31st can be a day that does not exist; use the last day of that month.
  if (s.frequency === "monthly" && from.getUTCDate() !== t.day) from.setUTCDate(0);
  return {
    from: zonedTime(from.getUTCFullYear(), from.getUTCMonth() + 1, from.getUTCDate(), 0, s.timeZone),
    to: zonedTime(t.year, t.month, t.day, 0, s.timeZone),
  };
}

export async function buildReportCsv(tx: AppDb, report: string, storeId: string, range: Range) {
  const rows = (await tx.execute(sql`${REPORTS[report].query(storeId, range)} LIMIT ${MAX_ROWS}`)) as unknown as Array<Record<string, unknown>>;
  const columns: string[] = rows.length ? Object.keys(rows[0]) : ["No data in this period"];
  // The mark at the start makes Excel read Urdu and Arabic text correctly.
  const csv = `\uFEFF${[columns, ...rows.map((r) => columns.map((c) => r[c]))].map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`;
  return { csv, rowCount: rows.length };
}

@Injectable()
export class ExportsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ExportsService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly crypto: CryptoService,
    @Optional() private readonly emails?: EmailTemplatesService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_REPORT_EXPORTS === "true") return;
    this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.warn(`Export sweep failed: ${e?.message || e}`)), SWEEP_EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async sweep(now = new Date()): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      // The next time is saved before the work starts, so a crash or a second server never sends a report twice.
      const due = await this.dbService.withPlatformScope(async (tx) => {
        const rows = await tx
          .select()
          .from(reportSchedules)
          .where(sql`${reportSchedules.isActive} AND ${reportSchedules.nextRunAt} <= ${now.toISOString()}::timestamptz`)
          .limit(10)
          .for("update", { skipLocked: true });
        for (const s of rows) await tx.update(reportSchedules).set({ nextRunAt: nextRun(s, now), lastRunAt: now }).where(eq(reportSchedules.id, s.id));
        return rows;
      });
      for (const s of due) {
        const error = await this.run(s, now).then(
          () => "",
          (e: any) => String(e?.message || "The report could not be made.").slice(0, 300),
        );
        await this.dbService.withTenant(s.workspaceId, (tx) => tx.update(reportSchedules).set({ lastError: error }).where(eq(reportSchedules.id, s.id)), s.storeId);
      }
      return due.length;
    } finally {
      this.running = false;
    }
  }

  async run(schedule: typeof reportSchedules.$inferSelect, now = new Date()) {
    const { saved, token, store } = await this.dbService.withTenant(
      schedule.workspaceId,
      async (tx) => {
        const { entitlements } = await loadEntitlements(tx, schedule.workspaceId);
        if (!entitlements.scheduledExports) throw new Error("Scheduled exports are not part of your plan any more.");
        const range = periodFor(schedule, now);
        const { csv, rowCount } = await buildReportCsv(tx, schedule.report, schedule.storeId, range);
        const token = randomBytes(32).toString("base64url");
        const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: schedule.timeZone }).format(d);
        const lastDay = day(new Date(range.to.getTime() - 1));
        const [saved] = await tx
          .insert(reportExports)
          .values({
            workspaceId: schedule.workspaceId,
            storeId: schedule.storeId,
            scheduleId: schedule.id,
            report: schedule.report,
            fileName: `${schedule.report}-${REPORTS[schedule.report].period ? `${day(range.from)}-to-${lastDay}` : day(now)}.csv`,
            periodFrom: range.from,
            periodTo: range.to,
            rowCount,
            content: csv,
            tokenHash: this.crypto.sha256(token),
            tokenExpiresAt: new Date(now.getTime() + LINK_DAYS * 86400_000),
            expiresAt: new Date(now.getTime() + KEEP_DAYS * 86400_000),
          })
          .returning();
        const [store] = await tx.select({ name: stores.name }).from(stores).where(eq(stores.id, schedule.storeId)).limit(1);
        return { saved, token, store };
      },
      schedule.storeId,
    );
    const failed: string[] = [];
    for (const to of schedule.recipients) {
      const res = await this.emails?.sendEvent({
        workspaceId: schedule.workspaceId,
        storeId: schedule.storeId,
        eventKey: "report_ready",
        to,
        ignoreDisabled: true,
        variables: {
          store_name: store?.name || "",
          report_name: schedule.name,
          rows: saved.rowCount,
          file_name: saved.fileName,
          download_url: `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/api/v1/public/exports/${token}`,
          link_days: LINK_DAYS,
        },
      });
      if (!res?.sent) failed.push(to);
    }
    if (failed.length) throw new Error("The file was made, but the email could not be sent. Download it from the list below.");
    return saved;
  }

  async removeExpired() {
    await this.dbService.withPlatformScope((tx) => tx.delete(reportExports).where(sql`${reportExports.expiresAt} < now()`));
  }
}
