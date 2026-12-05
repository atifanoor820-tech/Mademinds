/**
 * Phase 13 — checkout hooks for automatic discounts and gift-card payments.
 * All functions run inside the caller's tenant transaction.
 */
import { BadRequestException } from "@nestjs/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { automaticDiscounts, giftCards, giftCardTransactions } from "../../db/schema";
import {
  allocateGiftCards,
  AutomaticDiscountResult,
  AutomaticDiscountRule,
  CartLine,
  computeAutomaticDiscounts,
  giftCardUsableReason,
  normalizeGiftCardCode,
} from "./commerce-engine";
import { computeCollectionMembership, Tx } from "./commerce-data";

export const EMPTY_AUTOMATIC_RESULT: AutomaticDiscountResult = {
  discountMinor: 0,
  freeShipping: false,
  combinesWithCoupons: true,
  applied: [],
};

export function toAutomaticRule(row: typeof automaticDiscounts.$inferSelect): AutomaticDiscountRule {
  return {
    id: row.id,
    title: row.title,
    discountKind: row.discountKind,
    value: Number(row.value || 0),
    appliesTo: row.appliesTo,
    targetIds: (row.targetIds || []) as string[],
    minSubtotalMinor: Number(row.minSubtotalMinor || 0),
    minQuantity: Number(row.minQuantity || 0),
    buyQuantity: Number(row.buyQuantity || 0),
    getQuantity: Number(row.getQuantity || 0),
    getDiscountPercent: Number(row.getDiscountPercent ?? 100),
    maxUsesPerOrder: row.maxUsesPerOrder,
    combinesWithCoupons: row.combinesWithCoupons,
    isActive: row.isActive,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
  };
}

export async function computeCartAutomaticDiscounts(
  tx: Tx,
  storeId: string,
  items: Array<{ productId: string | null; variantId?: string | null; quantity: number; unitPriceMinor: number }>,
): Promise<AutomaticDiscountResult> {
  const rows = await tx
    .select()
    .from(automaticDiscounts)
    .where(and(eq(automaticDiscounts.storeId, storeId), eq(automaticDiscounts.isActive, true)));
  if (rows.length === 0) return EMPTY_AUTOMATIC_RESULT;
  const rules = rows.map(toAutomaticRule);

  const productIds = [...new Set(items.map((i) => i.productId).filter(Boolean))] as string[];
  const membership = rules.some((r: AutomaticDiscountRule) => r.appliesTo === "collections")
    ? await computeCollectionMembership(tx, storeId, productIds)
    : new Map<string, string[]>();

  const lines: CartLine[] = items.map((i) => ({
    productId: i.productId,
    variantId: i.variantId || null,
    quantity: i.quantity,
    unitPriceMinor: i.unitPriceMinor,
    collectionIds: i.productId ? membership.get(i.productId) || [] : [],
  }));
  return computeAutomaticDiscounts(rules, lines);
}

/**
 * Locks the requested gift cards (FOR UPDATE, deterministic order) and works out
 * how much of `amountDueMinor` they cover. Throws a 400 for unusable codes.
 */
export async function lockAndAllocateGiftCards(
  tx: Tx,
  storeId: string,
  rawCodes: string[],
  amountDueMinor: number,
  currencyCode: string,
) {
  const codes = [...new Set((rawCodes || []).map(normalizeGiftCardCode).filter((c) => c.length >= 4))].sort();
  if (codes.length === 0) return { appliedMinor: 0, allocations: [] as ReturnType<typeof allocateGiftCards>["allocations"] };

  const locked = await tx.execute(
    sql`SELECT id, code, balance_minor, status, expires_at, currency_code
        FROM gift_cards
        WHERE store_id = ${storeId} AND code IN (${sql.join(codes.map((c) => sql`${c}`), sql`, `)})
        ORDER BY id
        FOR UPDATE`,
  );
  const byCode = new Map<string, any>();
  for (const r of locked as any[]) byCode.set(String(r.code), r);

  const cards = codes.map((code) => {
    const r = byCode.get(code);
    if (!r) throw new BadRequestException(`Gift card ending in ${code.slice(-4)} was not found.`);
    const card = {
      id: String(r.id),
      code,
      balanceMinor: Number(r.balance_minor),
      status: String(r.status),
      expiresAt: r.expires_at ? new Date(r.expires_at) : null,
      currencyCode: String(r.currency_code),
    };
    const reason = giftCardUsableReason(card, currencyCode);
    if (reason) throw new BadRequestException(`Gift card ending in ${code.slice(-4)}: ${reason}`);
    return card;
  });
  return allocateGiftCards(cards, amountDueMinor);
}

export async function commitGiftCardRedemptions(
  tx: Tx,
  workspaceId: string,
  orderId: string,
  orderNumber: string,
  allocations: Array<{ id: string; amountMinor: number; balanceAfterMinor: number }>,
) {
  const now = new Date();
  for (const a of allocations) {
    await tx
      .update(giftCards)
      .set({ balanceMinor: a.balanceAfterMinor, lastUsedAt: now, updatedAt: now })
      .where(eq(giftCards.id, a.id));
    await tx.insert(giftCardTransactions).values({
      workspaceId,
      giftCardId: a.id,
      orderId,
      kind: "redeem",
      amountMinor: -a.amountMinor,
      balanceAfterMinor: a.balanceAfterMinor,
      note: `Redeemed on order ${orderNumber}`,
    });
  }
}

/** Read-only balance lookup used by the storefront cart. */
export async function lookupGiftCards(tx: Tx, storeId: string, rawCodes: string[]) {
  const codes = [...new Set((rawCodes || []).map(normalizeGiftCardCode).filter((c) => c.length >= 4))];
  if (codes.length === 0) return [];
  return tx
    .select()
    .from(giftCards)
    .where(and(eq(giftCards.storeId, storeId), inArray(giftCards.code, codes)));
}
