/**
 * How far shoppers get on a store: visit → product → cart → checkout → order. Counted by the store itself, so it
 * works without any ad pixel. A visitor counts once a day per step.
 */
import { createHmac } from "node:crypto";
import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { TenantContext } from "../../common/decorators/current-tenant.decorator";
import { buildStoreScopeCondition } from "../../common/tenant-scope";
import { getEnv } from "../../config/env";
import type { AppDb } from "../../db";
import { products, storefrontVisits } from "../../db/schema";

export const VISIT_STEPS = ["visit", "product", "cart", "checkout", "order"] as const;
export type VisitStep = (typeof VISIT_STEPS)[number];
export const VISIT_DAYS_KEPT = 400;

const BOT_RX = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|curl|wget|python|monitor/i;
const UUID_RX = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export type Visitor = { visitorId?: string | null; ip?: string; userAgent?: string };
export const isBot = (userAgent?: string) => !userAgent || BOT_RX.test(userAgent);
export const deviceOf = (userAgent = ""): "mobile" | "desktop" => (/Mobi|Android|iPhone|iPad|iPod/i.test(userAgent) ? "mobile" : "desktop");

/** Same visitor, store and day → same key. Without a browser id (no consent, storage off): address and browser. */
export function visitorKey(storeId: string, day: string, v: Visitor, secret = getEnv().AUTH_SECRET): string {
  const who = v.visitorId ? `id:${v.visitorId}` : `net:${v.ip || ""}:${v.userAgent || ""}`;
  return createHmac("sha256", secret).update(`store-visit:${storeId}:${day}:${who}`).digest("hex").slice(0, 32);
}

export async function recordVisit(tx: AppDb, at: { workspaceId: string; storeId: string }, visitor: Visitor, step: VisitStep, productIds: string[] = [], now = new Date()) {
  if (isBot(visitor.userAgent)) return false;
  const day = now.toISOString().slice(0, 10);
  const wanted = [...new Set(productIds)].filter((id) => UUID_RX.test(id)).slice(0, 50);
  const real = wanted.length
    ? (await tx.select({ id: products.id }).from(products).where(and(eq(products.storeId, at.storeId), inArray(products.id, wanted)))).map((p) => p.id)
    : [];
  if (step === "product" && !real.length) return false;
  const row = { ...at, day, visitorKey: visitorKey(at.storeId, day, visitor), step, device: deviceOf(visitor.userAgent) };
  await tx
    .insert(storefrontVisits)
    .values((real.length ? real : [""]).map((productKey) => ({ ...row, productKey })))
    .onConflictDoNothing();
  return true;
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
export type FunnelCounts = Record<VisitStep, number>;

/** Steps with how many of the visitors, and of those in the step before, got there. */
export function funnelSteps(counts: FunnelCounts) {
  return VISIT_STEPS.map((step, i) => ({
    step,
    count: counts[step],
    ofVisitsPct: i ? pct(counts[step], counts.visit) : counts.visit ? 100 : 0,
    ofPreviousPct: i ? pct(counts[step], counts[VISIT_STEPS[i - 1]]) : counts.visit ? 100 : 0,
  }));
}

type Period = { from: Date | null; to: Date; priorFrom?: Date | null; priorTo?: Date | null };
type Scope = Pick<TenantContext, "workspaceId" | "storeId" | "allowedStoreIds">;

export async function loadFunnelCounts(tx: AppDb, tenant: Scope, from: Date | null, to: Date) {
  const rows = await tx
    .select({
      step: storefrontVisits.step,
      device: storefrontVisits.device,
      count: sql<number>`count(DISTINCT (${storefrontVisits.storeId}, ${storefrontVisits.day}, ${storefrontVisits.visitorKey}))`.mapWith(Number),
    })
    .from(storefrontVisits)
    .where(and(buildStoreScopeCondition(storefrontVisits.workspaceId, storefrontVisits.storeId, tenant), from ? gte(storefrontVisits.createdAt, from) : undefined, lte(storefrontVisits.createdAt, to)))
    .groupBy(storefrontVisits.step, storefrontVisits.device);
  const of = (device?: string) =>
    Object.fromEntries(VISIT_STEPS.map((s) => [s, rows.filter((r) => r.step === s && (!device || r.device === device)).reduce((n, r) => n + r.count, 0)])) as FunnelCounts;
  return { all: of(), mobile: of("mobile"), desktop: of("desktop") };
}

export async function loadStoreFunnel(tx: AppDb, tenant: Scope, period: Period) {
  const counts = await loadFunnelCounts(tx, tenant, period.from, period.to);
  const prior = period.priorFrom && period.priorTo ? (await loadFunnelCounts(tx, tenant, period.priorFrom, period.priorTo)).all : null;
  const n = (step: VisitStep) => sql<number>`count(*) FILTER (WHERE ${storefrontVisits.step} = ${step})`.mapWith(Number);
  const views = n("product");
  const rows = await tx
    .select({ id: products.id, title: products.title, views, carts: n("cart"), orders: n("order") })
    .from(storefrontVisits)
    .innerJoin(products, sql`${products.id}::text = ${storefrontVisits.productKey}`)
    .where(and(buildStoreScopeCondition(storefrontVisits.workspaceId, storefrontVisits.storeId, tenant), period.from ? gte(storefrontVisits.createdAt, period.from) : undefined, lte(storefrontVisits.createdAt, period.to)))
    .groupBy(products.id, products.title)
    .orderBy(sql`count(*) FILTER (WHERE ${storefrontVisits.step} = 'product') DESC`, products.title)
    .limit(25);
  return {
    steps: funnelSteps(counts.all),
    conversionPct: pct(counts.all.order, counts.all.visit),
    priorConversionPct: prior?.visit ? pct(prior.order, prior.visit) : null,
    devices: (["mobile", "desktop"] as const).map((device) => ({ device, ...counts[device], conversionPct: pct(counts[device].order, counts[device].visit) })),
    products: rows.map((r) => ({ ...r, cartPct: pct(r.carts, r.views), orderPct: pct(r.orders, r.views) })),
  };
}
