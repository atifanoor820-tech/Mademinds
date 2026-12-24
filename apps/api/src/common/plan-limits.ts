import { BadRequestException } from "@nestjs/common";
import { and, eq, gte, sql, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import {
  computeNextPeriodEnd,
  FULL_ENTITLEMENTS,
  getSaasPlan,
  PLAN_IDS,
  resolveEntitlements,
  type PlanEntitlements,
  type PlanId,
} from "@commerce-os/shared";
import type { AppDb } from "../db";
import { subscriptions, workspaces } from "../db/schema";

type Subscription = typeof subscriptions.$inferSelect;
type NumericLimit = { [K in keyof PlanEntitlements]: PlanEntitlements[K] extends number ? K : never }[keyof PlanEntitlements];
type FeatureFlag = { [K in keyof PlanEntitlements]: PlanEntitlements[K] extends boolean ? K : never }[keyof PlanEntitlements];

/** New workspaces try Growth for this long; without a paid plan they then get the Launch limits. */
export const TRIAL_DAYS = 14;

/** Values for a brand-new workspace's subscription row. */
export function trialSubscription(workspaceId: string): typeof subscriptions.$inferInsert {
  const plan = getSaasPlan("growth");
  return {
    workspaceId,
    planCode: plan.code,
    billingCycle: "monthly",
    paymentMethod: "card",
    status: "trialing",
    maxStores: plan.limits.maxStores,
    maxMembers: plan.limits.maxMembers,
    maxMonthlyOrders: plan.limits.maxMonthlyOrders,
    trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400 * 1000),
  };
}

/** The plan whose limits apply right now. A finished trial or a cancelled plan falls back to Launch. */
export function effectivePlanCode(sub: Pick<Subscription, "planCode" | "status" | "trialEndsAt">, now = new Date()): string {
  if (sub.status === "cancelled") return "launch";
  if (sub.status === "trialing" && sub.trialEndsAt && sub.trialEndsAt < now) return "launch";
  return getSaasPlan(sub.planCode).code;
}

export function subscriptionEntitlements(sub?: Subscription | null): { planCode: string; planName: string; entitlements: PlanEntitlements } {
  // Every new workspace gets a subscription row, so one without it is from before plans existed.
  if (!sub) return { planCode: "", planName: "current", entitlements: FULL_ENTITLEMENTS };
  const planCode = effectivePlanCode(sub);
  return { planCode, planName: getSaasPlan(planCode).name, entitlements: resolveEntitlements(planCode, sub.planLimits) };
}

export async function loadEntitlements(tx: AppDb, workspaceId: string) {
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.workspaceId, workspaceId)).limit(1);
  return subscriptionEntitlements(sub);
}

const count = async (tx: AppDb, table: PgTable, where: SQL | undefined) => {
  const [row] = await tx.select({ n: sql<number>`count(*)::int` }).from(table).where(where);
  return Number(row?.n || 0);
};

/**
 * Stops a merchant from adding more of something than the plan allows. Limits only apply to adding:
 * whatever a workspace already has keeps working, also after moving to a smaller plan.
 */
export async function assertPlanRoom(
  tx: AppDb,
  workspaceId: string,
  key: NumericLimit,
  params: { table: PgTable & { workspaceId: PgColumn }; label: string; where?: SQL; adding?: number },
) {
  const { planName, entitlements } = await loadEntitlements(tx, workspaceId);
  const limit = entitlements[key];
  const used = await count(tx, params.table, and(eq(params.table.workspaceId, workspaceId), params.where));
  if (used + (params.adding ?? 1) > limit) throw planLimitError(planName, limit, params.label);
}

export function planLimitError(planName: string, limit: number, label: string) {
  return new BadRequestException(
    limit === 0
      ? `Your ${planName} plan does not include ${label}. Upgrade your plan to use this.`
      : `Your ${planName} plan allows up to ${limit.toLocaleString("en-US")} ${label}. Upgrade your plan or take an add-on to add more.`,
  );
}

export async function assertPlanFeature(tx: AppDb, workspaceId: string, key: FeatureFlag, label: string) {
  const { planName, entitlements } = await loadEntitlements(tx, workspaceId);
  if (!entitlements[key]) throw planLimitError(planName, 0, label);
}

/** Turns a plan on after payment, or by the platform team. Shared by billing and the platform console. */
export async function activatePlan(
  tx: AppDb,
  params: {
    workspaceId: string;
    planCode: string;
    billingCycle: "monthly" | "yearly";
    paymentMethod: string;
    provider: string;
    region?: string;
    externalCustomerId?: string | null;
    externalSubscriptionId?: string | null;
    now?: Date;
  },
) {
  const plan = getSaasPlan(params.planCode);
  const now = params.now || new Date();
  const [existing] = await tx.select().from(subscriptions).where(eq(subscriptions.workspaceId, params.workspaceId)).limit(1);

  // Paying again before the period ends adds to it instead of losing the days left.
  const stillPaid = existing?.status === "active" && existing.planCode === plan.code && existing.currentPeriodEnd && existing.currentPeriodEnd > now;
  const periodStart = stillPaid ? existing.currentPeriodEnd! : now;
  const periodEnd = computeNextPeriodEnd(periodStart, params.billingCycle);

  // Add-ons stay; the "joined before limits" exception ends once a plan is taken.
  const { grandfathered: _ended, ...planLimits } = (existing?.planLimits || {}) as Record<string, unknown>;
  const rank = (code?: string) => PLAN_IDS.indexOf(code as PlanId);
  const setupPaidPlan = rank(plan.code) > rank(existing?.setupPaidPlan) ? plan.code : existing?.setupPaidPlan || "";

  const values = {
    planCode: plan.code,
    billingCycle: params.billingCycle,
    paymentMethod: params.paymentMethod,
    provider: params.provider,
    status: "active",
    maxStores: plan.limits.maxStores,
    maxMembers: plan.limits.maxMembers,
    maxMonthlyOrders: plan.limits.maxMonthlyOrders,
    planLimits,
    setupPaidPlan,
    cancelAtPeriodEnd: false,
    lastPaymentAt: now,
    currentPeriodEnd: periodEnd,
    gracePeriodEndsAt: null,
    ...(params.region ? { billingRegion: params.region } : {}),
    ...(params.externalCustomerId ? { externalCustomerId: params.externalCustomerId } : {}),
    ...(params.externalSubscriptionId ? { externalSubscriptionId: params.externalSubscriptionId } : {}),
  };
  const [subscription] = existing
    ? await tx.update(subscriptions).set({ ...values, updatedAt: now }).where(eq(subscriptions.id, existing.id)).returning()
    : await tx.insert(subscriptions).values({ ...values, workspaceId: params.workspaceId }).returning();

  const [workspace] = await tx.select().from(workspaces).where(eq(workspaces.id, params.workspaceId)).limit(1);
  if (workspace) {
    await tx
      .update(workspaces)
      .set({
        planTier: plan.code,
        featureFlags: {
          ...(workspace.featureFlags || {}),
          ...(plan.featureFlags.manufacturingEnabled ? { manufacturingEnabled: true } : {}),
        },
        updatedAt: now,
      })
      .where(eq(workspaces.id, params.workspaceId));
  }
  return { subscription, periodStart, periodEnd };
}

export function monthStartUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export const countSince = (tx: AppDb, table: PgTable & { workspaceId: PgColumn; createdAt: PgColumn }, workspaceId: string, since: Date) =>
  count(tx, table, and(eq(table.workspaceId, workspaceId), gte(table.createdAt, since)));

export const countRows = (tx: AppDb, table: PgTable & { workspaceId: PgColumn }, workspaceId: string, where?: SQL) =>
  count(tx, table, and(eq(table.workspaceId, workspaceId), where));
