import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { AppDb } from "../../db";
import { offerExperiments, offerExperimentVisitors, type ExperimentVariant } from "../../db/schema";

export const VISITOR_ID_RX = /^[A-Za-z0-9_-]{16,64}$/;

/** The same visitor always gets the same version, without storing anything first. */
export function pickVariant(experimentId: string, visitorId: string, variants: ExperimentVariant[]): ExperimentVariant {
  const total = variants.reduce((s, v) => s + Math.max(0, v.weight), 0);
  const hash = createHash("sha256").update(`${experimentId}:${visitorId}`).digest().readUInt32BE(0);
  let point = (hash / 2 ** 32) * (total || 1);
  for (const v of variants) {
    point -= Math.max(0, v.weight);
    if (point < 0) return v;
  }
  return variants[variants.length - 1];
}

export type ExperimentPick = { experimentId: string; variant: ExperimentVariant | null; hiddenOfferIds: string[] };

/** The running test of a store. Discounts that belong to another version are hidden from this visitor. */
export async function loadExperiment(tx: AppDb, storeId: string, visitorId?: string | null): Promise<ExperimentPick | null> {
  const [exp] = await tx.select().from(offerExperiments).where(and(eq(offerExperiments.storeId, storeId), eq(offerExperiments.status, "running"))).limit(1);
  if (!exp || exp.variants.length < 2) return null;
  // Visitors we cannot recognise (an old page, an API client) get none of the tested offers and are not counted.
  const variant = visitorId && VISITOR_ID_RX.test(visitorId) ? pickVariant(exp.id, visitorId, exp.variants) : null;
  return {
    experimentId: exp.id,
    variant,
    hiddenOfferIds: exp.variants.map((v) => v.offerId).filter((id): id is string => Boolean(id) && id !== variant?.offerId),
  };
}

export async function recordExposure(tx: AppDb, workspaceId: string, pick: ExperimentPick, visitorId: string) {
  if (!pick.variant) return;
  await tx
    .insert(offerExperimentVisitors)
    .values({ workspaceId, experimentId: pick.experimentId, visitorId, variantKey: pick.variant.key })
    .onConflictDoNothing();
}

export async function recordExperimentOrder(
  tx: AppDb,
  workspaceId: string,
  pick: ExperimentPick,
  visitorId: string,
  order: { revenueMinor: number; discountMinor: number },
) {
  if (!pick.variant) return;
  await tx
    .insert(offerExperimentVisitors)
    .values({ workspaceId, experimentId: pick.experimentId, visitorId, variantKey: pick.variant.key, ordersCount: 1, ...order })
    .onConflictDoUpdate({
      target: [offerExperimentVisitors.experimentId, offerExperimentVisitors.visitorId],
      set: {
        ordersCount: sql`${offerExperimentVisitors.ordersCount} + 1`,
        revenueMinor: sql`${offerExperimentVisitors.revenueMinor} + ${order.revenueMinor}`,
        discountMinor: sql`${offerExperimentVisitors.discountMinor} + ${order.discountMinor}`,
      },
    });
}

export type VariantStats = { key: string; visitors: number; buyers: number; orders: number; revenueMinor: number; discountMinor: number };

/** Chance (0..1) that a version's conversion really differs from the first version's, by a two-sided z-test. */
export function confidenceAgainst(control: VariantStats, other: VariantStats): number {
  if (!control.visitors || !other.visitors) return 0;
  const pooled = (control.buyers + other.buyers) / (control.visitors + other.visitors);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / control.visitors + 1 / other.visitors));
  if (!se) return 0;
  const z = Math.abs(control.buyers / control.visitors - other.buyers / other.visitors) / se;
  // Normal distribution, Abramowitz & Stegun 26.2.17.
  const t = 1 / (1 + 0.2316419 * z);
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return Math.max(0, Math.min(1, 1 - 2 * tail));
}
