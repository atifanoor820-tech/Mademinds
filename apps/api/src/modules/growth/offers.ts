/** Bundles, "pick any N" bundle builder and cart upsell offers: what they take off a cart. */
import type { OfferConfig, OfferKind } from "../../db/schema";
import type { AutomaticDiscountResult } from "../commerce/commerce-engine";

export type Offer = {
  id: string;
  kind: OfferKind;
  title: string;
  subtitle: string;
  config: OfferConfig;
  /** Products of config.collectionId, looked up by the caller. */
  collectionProductIds?: string[];
  discountKind: "percentage" | "fixed" | "fixed_price" | "none";
  discountValue: number;
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
};
export type OfferLine = { productId: string | null; variantId?: string | null; quantity: number; unitPriceMinor: number };

export const offerIsLive = (o: Pick<Offer, "isActive" | "startsAt" | "endsAt">, now = new Date()) =>
  o.isActive && (!o.startsAt || o.startsAt <= now) && (!o.endsAt || o.endsAt >= now);

export const mixProducts = (o: Pick<Offer, "config" | "collectionProductIds">) => new Set([...(o.config.productIds || []), ...(o.collectionProductIds || [])]);

type Unit = { line: number; price: number };

/** One set's saving for the items in it. */
function saving(o: Offer, prices: number[]): number {
  const total = prices.reduce((s, p) => s + p, 0);
  if (o.discountKind === "percentage") return Math.round((total * Math.min(100, Math.max(0, o.discountValue))) / 100);
  if (o.discountKind === "fixed") return Math.min(total, Math.max(0, o.discountValue));
  if (o.discountKind === "fixed_price") return Math.max(0, total - Math.max(0, o.discountValue));
  return 0;
}

/**
 * Takes as many full sets of the offer as the cart holds. An item counts for one set only, also across
 * offers: `left` holds how many of each line are still free.
 */
function applyOffer(o: Offer, lines: OfferLine[], left: number[]): number {
  const take = (picks: Unit[]) => {
    const amount = saving(o, picks.map((u) => u.price));
    if (amount <= 0) return 0;
    for (const u of picks) left[u.line] -= 1;
    return amount;
  };
  let total = 0;

  if (o.kind === "bundle") {
    const parts = (o.config.items || []).filter((i) => i.quantity > 0);
    if (!parts.length) return 0;
    for (;;) {
      const used = [...left];
      const picks: Unit[] = [];
      for (const part of parts) {
        for (let n = 0; n < part.quantity; n += 1) {
          const i = lines.findIndex((l, k) => used[k] > 0 && l.productId === part.productId && (!part.variantId || l.variantId === part.variantId));
          if (i < 0) return total;
          used[i] -= 1;
          picks.push({ line: i, price: lines[i].unitPriceMinor });
        }
      }
      const amount = take(picks);
      if (!amount) return total;
      total += amount;
    }
  }

  if (o.kind === "mix_match") {
    const pick = Math.max(2, Math.floor(o.config.pick || 0));
    const allowed = mixProducts(o);
    for (;;) {
      const units: Unit[] = [];
      lines.forEach((l, i) => {
        if (l.productId && allowed.has(l.productId)) for (let n = 0; n < Math.min(left[i], pick); n += 1) units.push({ line: i, price: l.unitPriceMinor });
      });
      if (units.length < pick) return total;
      // Dearest first: the best set for the shopper.
      units.sort((a, b) => b.price - a.price);
      const amount = take(units.slice(0, pick));
      if (!amount) return total;
      total += amount;
    }
  }

  // cart_upsell: one of each offered product is cheaper while the cart holds something else that triggers it.
  const offered = o.config.offerProductIds || [];
  const triggers = o.config.triggerProductIds || [];
  const triggered = lines.some((l) => l.productId && !offered.includes(l.productId) && (!triggers.length || triggers.includes(l.productId)));
  if (!triggered) return 0;
  for (const productId of offered) {
    const i = lines.findIndex((l, k) => left[k] > 0 && l.productId === productId);
    if (i >= 0) total += take([{ line: i, price: lines[i].unitPriceMinor }]);
  }
  return total;
}

/** Every live offer that fits, the biggest saving first. */
export function computeOffers(offers: Offer[], lines: OfferLine[], now = new Date()) {
  const live = offers.filter((o) => offerIsLive(o, now));
  const ranked = live
    .map((o) => ({ o, alone: applyOffer(o, lines, lines.map((l) => l.quantity)) }))
    .filter((r) => r.alone > 0)
    .sort((a, b) => b.alone - a.alone);
  const left = lines.map((l) => l.quantity);
  const applied: AutomaticDiscountResult["applied"] = [];
  for (const { o } of ranked) {
    const amountMinor = applyOffer(o, lines, left);
    if (amountMinor > 0) applied.push({ id: o.id, title: o.title, kind: o.kind, amountMinor });
  }
  return { discountMinor: applied.reduce((s, a) => s + a.amountMinor, 0), applied };
}

/** Bundles and automatic discounts do not stack: the shopper gets whichever saves more. Free shipping always stays. */
export function mergeOffers(auto: AutomaticDiscountResult, offers: ReturnType<typeof computeOffers>): AutomaticDiscountResult {
  if (offers.discountMinor <= auto.discountMinor) return auto;
  return {
    ...auto,
    discountMinor: offers.discountMinor,
    combinesWithCoupons: true,
    applied: [...offers.applied, ...auto.applied.filter((a) => a.kind === "free_shipping")],
  };
}
