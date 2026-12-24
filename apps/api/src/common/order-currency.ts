import type { orderItems, orders } from "../db/schema";

type Order = typeof orders.$inferSelect;
type OrderItem = typeof orderItems.$inferSelect;

/**
 * Orders from a store's other markets are saved in the shopper's currency. Reports add orders up, so they
 * use the amounts in the store's own currency. Costs are always in the store's currency already.
 */
const rateOf = (o: Pick<Order, "currencyCode" | "baseCurrencyCode" | "exchangeRate">) => {
  const rate = Number(o.exchangeRate);
  return o.baseCurrencyCode && o.baseCurrencyCode !== o.currencyCode && rate > 0 ? rate : 1;
};

export function toStoreCurrency(o: Pick<Order, "currencyCode" | "baseCurrencyCode" | "exchangeRate">, minor: number): number {
  return Math.round(Number(minor || 0) / rateOf(o));
}

const MONEY = [
  "subtotalMinor",
  "shippingMinor",
  "discountMinor",
  "automaticDiscountMinor",
  "giftCardAppliedMinor",
  "taxMinor",
  "totalMinor",
  "advancePaidMinor",
  "codDueMinor",
  "codAdvanceMinor",
] as const;

export function orderInStoreCurrency<T extends Order>(o: T): T {
  if (rateOf(o) === 1) return o;
  const out = { ...o, currencyCode: o.baseCurrencyCode };
  for (const key of MONEY) out[key] = toStoreCurrency(o, o[key]);
  return out;
}

/** `list` are the orders as saved, before orderInStoreCurrency. */
export function itemsInStoreCurrency<T extends OrderItem>(items: T[], list: Order[]): T[] {
  const foreign = new Map(list.filter((o) => rateOf(o) !== 1).map((o) => [o.id, o]));
  if (!foreign.size) return items;
  return items.map((i) => {
    const o = foreign.get(i.orderId);
    return o ? { ...i, unitPriceMinor: toStoreCurrency(o, i.unitPriceMinor), lineTotalMinor: toStoreCurrency(o, i.lineTotalMinor) } : i;
  });
}
