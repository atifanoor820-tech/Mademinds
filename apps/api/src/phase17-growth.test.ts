import "reflect-metadata";
import test from "node:test";
import assert from "node:assert/strict";
import { computeAutomaticDiscounts } from "./modules/commerce/commerce-engine";
import { codAdvanceMinor } from "./modules/growth/cod-advance";
import { confidenceAgainst, pickVariant } from "./modules/growth/experiments";
import { nextRun, periodFor, zonedTime } from "./modules/growth/exports.service";
import { computeOffers, mergeOffers, type Offer } from "./modules/growth/offers";
import { basePricing, convertPrice, type Market, type PriceList, priceLines, readMarkets, resolveMarket, toBaseAmount } from "./modules/growth/pricing-context";
import { ga4Payload, internationalDigits, metaPayload, publicPixels, type ServerEvent, tiktokPayload } from "./modules/growth/tracking.service";
import { isStopReply, parseCodReplyIntent } from "./modules/messaging/messaging.service";

const line = (productId: string, quantity: number, unitPriceMinor: number, variantId: string | null = null) => ({ productId, variantId, quantity, unitPriceMinor });
const offer = (o: Partial<Offer>): Offer => ({ id: "o1", kind: "bundle", title: "Offer", subtitle: "", config: {}, discountKind: "percentage", discountValue: 10, isActive: true, startsAt: null, endsAt: null, ...o });
const gulf: Market = { id: "gulf", name: "Gulf", currency: "AED", countries: ["AE", "SA"], rate: 0.0132, adjustPercent: 10, rounding: "99" };

test("markets: the shopper chooses while browsing, the delivery country decides at checkout", () => {
  const markets = readMarkets({ markets: { autoDetect: true, items: [gulf, { id: "usd", name: "World", currency: "USD", countries: [], rate: 0.0036 }, { id: "bad", currency: "XXX", rate: 1 }, { id: "zero", currency: "EUR", rate: 0 }] } });
  assert.deepEqual(markets.items.map((m) => m.id), ["gulf", "usd"]);
  const pick = (q: any, shipping = false) => resolveMarket(markets, q, shipping)?.id || "base";
  assert.equal(pick({}), "base");
  assert.equal(pick({ countryCode: "AE" }), "gulf");
  assert.equal(pick({ countryCode: "AE", marketId: "base" }), "base");
  assert.equal(pick({ countryCode: "AE", marketId: "base" }, true), "gulf");
  assert.equal(pick({ countryCode: "PK", marketId: "gulf" }, true), "base", "Gulf prices are only for orders to the Gulf");
  assert.equal(pick({ countryCode: "PK", marketId: "usd" }, true), "usd");
  assert.equal(resolveMarket({ ...markets, autoDetect: false }, { countryCode: "AE" }), null);
});

test("markets: prices get the rate, the price change and the rounding", () => {
  const p = { ...basePricing("PKR"), currency: "AED", rate: gulf.rate, market: gulf };
  // 5,000 PKR x 0.0132 x 1.10 = 72.60 AED -> 72.99
  assert.equal(convertPrice(p, 500000), 7299);
  assert.equal(convertPrice(p, 0), 0);
  assert.equal(convertPrice(basePricing("PKR"), 499900), 499900);
  assert.equal(toBaseAmount(p, 1320), 100000);
});

test("wholesale: exact variant price, quantity steps, percentage and minimum order", () => {
  const list: PriceList = {
    id: "l", name: "Shops", percentOff: 20, minOrderMinor: 0,
    items: [
      { productId: "a", variantId: null, minQuantity: 1, priceMinor: 800 },
      { productId: "a", variantId: null, minQuantity: 10, priceMinor: 700 },
      { productId: "a", variantId: "a-red", minQuantity: 1, priceMinor: 650 },
    ],
  };
  const prices = (lines: any[], l = list) => priceLines({ ...basePricing("PKR"), priceList: l }, lines).map((x) => x.unitPriceMinor);
  assert.deepEqual(prices([line("a", 1, 1000)]), [800]);
  assert.deepEqual(prices([line("a", 6, 1000, "s"), line("a", 4, 1000, "m")]), [700, 700], "sizes of one product count together");
  assert.deepEqual(prices([line("a", 20, 1000, "a-red")]), [650]);
  assert.deepEqual(prices([line("b", 1, 1000)]), [800], "20% off what has no price of its own");
  assert.deepEqual(prices([line("b", 1, 1000)], { ...list, minOrderMinor: 5000 }), [1000]);
  assert.deepEqual(prices([line("b", 5, 1000)], { ...list, minOrderMinor: 5000 }), [800]);
});

test("offers: bundles count full sets only and an item is used once", () => {
  const set = offer({ config: { items: [{ productId: "a", quantity: 1 }, { productId: "b", quantity: 2 }] }, discountKind: "fixed_price", discountValue: 2000 });
  assert.equal(computeOffers([set], [line("a", 1, 1000), line("b", 1, 800)]).discountMinor, 0);
  assert.equal(computeOffers([set], [line("a", 1, 1000), line("b", 2, 800)]).discountMinor, 600);
  assert.equal(computeOffers([set], [line("a", 2, 1000), line("b", 4, 800)]).discountMinor, 1200);
  const other = offer({ id: "o2", config: { items: [{ productId: "a", quantity: 1 }, { productId: "c", quantity: 1 }] }, discountValue: 50 });
  const both = computeOffers([set, other], [line("a", 1, 1000), line("b", 2, 800), line("c", 1, 1000)]);
  assert.deepEqual(both.applied.map((x) => x.id), ["o2"], "the better one wins, both need the same item");
  assert.equal(computeOffers([{ ...set, isActive: false }], [line("a", 1, 1000), line("b", 2, 800)]).discountMinor, 0);
  assert.equal(computeOffers([{ ...set, endsAt: new Date(0) }], [line("a", 1, 1000), line("b", 2, 800)]).discountMinor, 0);
});

test("offers: bundle builder and cart upsell", () => {
  const mix = offer({ kind: "mix_match", config: { productIds: ["a", "b"], pick: 3 }, discountValue: 20 });
  assert.equal(computeOffers([mix], [line("a", 2, 1000), line("b", 1, 500)]).discountMinor, 500);
  assert.equal(computeOffers([mix], [line("a", 2, 1000), line("x", 1, 500)]).discountMinor, 0);
  const upsell = offer({ kind: "cart_upsell", config: { offerProductIds: ["cap"], triggerProductIds: ["shirt"] }, discountValue: 50 });
  assert.equal(computeOffers([upsell], [line("cap", 2, 600)]).discountMinor, 0, "not on its own");
  assert.equal(computeOffers([upsell], [line("cap", 2, 600), line("shirt", 1, 2000)]).discountMinor, 300, "one per cart");
});

test("offers: whichever saves more, bundle or automatic discount, and free shipping stays", () => {
  const lines = [line("a", 1, 1000), line("b", 1, 1000)];
  const rule = (id: string, kind: any, value: number): any => ({ id, title: id, discountKind: kind, value, buyQuantity: 0, getQuantity: 0, getDiscountPercent: 100, appliesTo: "all", targetIds: [], minSubtotalMinor: 0, minQuantity: 0, combinesWithCoupons: false, isActive: true });
  const auto = computeAutomaticDiscounts([rule("ten", "percentage", 10), rule("ship", "free_shipping", 0)], lines);
  const bundle = (pct: number) => computeOffers([offer({ config: { items: [{ productId: "a", quantity: 1 }, { productId: "b", quantity: 1 }] }, discountValue: pct })], lines);
  const better = mergeOffers(auto, bundle(25));
  assert.equal(better.discountMinor, 500);
  assert.equal(better.freeShipping, true);
  assert.deepEqual(better.applied.map((a) => a.id), ["o1", "ship"]);
  assert.equal(mergeOffers(auto, bundle(5)), auto);
});

test("offer tests: a visitor keeps the same version and the split follows the weights", () => {
  const variants = [{ key: "a", weight: 50 }, { key: "b", weight: 50 }].map((v) => ({ ...v, name: v.key, offerType: "none" as const, offerId: null, message: "" }));
  const picks = Array.from({ length: 4000 }, (_, i) => pickVariant("exp", `visitor-${i}-0123456789`, variants).key);
  const share = picks.filter((k) => k === "a").length / picks.length;
  assert.ok(share > 0.46 && share < 0.54, `share ${share}`);
  assert.equal(pickVariant("exp", "visitor-7-0123456789", variants).key, picks[7]);
  const stats = (visitors: number, buyers: number) => ({ key: "", visitors, buyers, orders: buyers, revenueMinor: 0, discountMinor: 0 });
  assert.ok(confidenceAgainst(stats(1000, 50), stats(1000, 80)) > 0.95);
  assert.ok(confidenceAgainst(stats(1000, 50), stats(1000, 52)) < 0.5);
  assert.equal(confidenceAgainst(stats(0, 0), stats(10, 1)), 0);
});

test("COD advance: first matching rule by city and order value", () => {
  const config = {
    enabled: true,
    rules: [
      { id: "1", cities: ["Karachi"], minTotalMinor: 0, kind: "fixed" as const, value: 20000 },
      { id: "2", cities: [], minTotalMinor: 500000, kind: "percentage" as const, value: 10 },
    ],
  };
  assert.equal(codAdvanceMinor(config, { city: " karachi ", dueMinor: 300000 }), 20000);
  assert.equal(codAdvanceMinor(config, { city: "Lahore", dueMinor: 300000 }), 0);
  assert.equal(codAdvanceMinor(config, { city: "Lahore", dueMinor: 512345 }), 51300, "rounded up to a whole rupee");
  assert.equal(codAdvanceMinor(config, { city: "Karachi", dueMinor: 15000 }), 15000, "never more than the order");
  assert.equal(codAdvanceMinor({ ...config, enabled: false }, { city: "Karachi", dueMinor: 300000 }), 0);
});

test("scheduled reports: next run and period in the store's time zone", () => {
  const base = { dayOfWeek: 1, dayOfMonth: 31, hour: 8, timeZone: "Asia/Karachi" };
  const after = new Date("2026-02-10T04:00:00Z"); // 09:00 on a Tuesday in Karachi
  assert.equal(nextRun({ ...base, frequency: "daily" }, after).toISOString(), "2026-02-11T03:00:00.000Z");
  assert.equal(nextRun({ ...base, frequency: "weekly" }, after).toISOString(), "2026-02-16T03:00:00.000Z");
  assert.equal(nextRun({ ...base, frequency: "monthly" }, after).toISOString(), "2026-02-28T03:00:00.000Z");
  // The day the clocks go forward in New York.
  assert.equal(zonedTime(2026, 3, 8, 8, "America/New_York").toISOString(), "2026-03-08T12:00:00.000Z");
  assert.equal(zonedTime(2026, 3, 7, 8, "America/New_York").toISOString(), "2026-03-07T13:00:00.000Z");
  const day = periodFor({ frequency: "daily", timeZone: "Asia/Karachi" }, after);
  assert.deepEqual([day.from.toISOString(), day.to.toISOString()], ["2026-02-08T19:00:00.000Z", "2026-02-09T19:00:00.000Z"]);
  const month = periodFor({ frequency: "monthly", timeZone: "UTC" }, new Date("2026-03-31T08:00:00Z"));
  assert.deepEqual([month.from.toISOString().slice(0, 10), month.to.toISOString().slice(0, 10)], ["2026-02-28", "2026-03-31"]);
});

test("tracking: contact details are hashed, ids are checked, all platforms get the same event id", () => {
  const event: ServerEvent = {
    name: "Purchase", id: "order-1", at: new Date(0), valueMinor: 123450, currency: "PKR", orderNumber: "ORD-1",
    contents: [{ id: "p1", title: "Shirt", quantity: 2, priceMinor: 61725 }],
    user: { email: " Ali@Example.com ", phone: "0300 1234567", country: "PK", gaClientId: "1.2" },
  };
  const meta = JSON.stringify(metaPayload(event));
  const tiktok = JSON.stringify(tiktokPayload(event, "PIXEL"));
  for (const body of [meta, tiktok]) {
    assert.ok(!/ali@example|1234567/i.test(body));
    assert.ok(body.includes('"event_id":"order-1"'));
    assert.ok(body.includes("1234.5"));
  }
  assert.equal(ga4Payload(event).events[0].params.transaction_id, "ORD-1");
  assert.equal(internationalDigits("0300 1234567", "PK"), "923001234567");
  assert.equal(internationalDigits("3001234567", "PK"), "923001234567");
  assert.equal(internationalDigits("+971 50 123 4567", "PK"), "971501234567");
  const pixels = publicPixels({ domainSettings: { metaPixelId: "1');alert(1)//", analyticsMeasurementId: "G-ABC123", tiktokPixelId: "C4ABCDEFGH12" } });
  assert.deepEqual([pixels.metaPixelId, pixels.analyticsMeasurementId, pixels.tiktokPixelId], ["", "G-ABC123", "C4ABCDEFGH12"]);
});

test("STOP ends reminders and is not mistaken for a COD answer", () => {
  assert.ok(isStopReply(" Stop! "));
  assert.ok(!isStopReply("cancel"));
  assert.ok(!isStopReply("don't stop"));
  assert.equal(parseCodReplyIntent("stop"), "unknown");
});
