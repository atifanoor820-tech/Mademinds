import "reflect-metadata";
import test from "node:test";
import assert from "node:assert/strict";
import { PATH_METADATA } from "@nestjs/common/constants";
import {
  allocateGiftCards,
  buildCatalogCsv,
  buildGoogleFeedXml,
  buildRobotsTxt,
  buildSitemapXml,
  coerceMetafieldValue,
  computeAutomaticDiscounts,
  computeDraftTotals,
  EMAIL_EVENTS,
  FeedItem,
  feedItemIssues,
  generateGiftCardCode,
  giftCardUsableReason,
  maskGiftCardCode,
  normalizeGiftCardCode,
  normalizeRedirectPath,
  productMatchesSmartCollection,
  renderEmailTemplate,
  searchProducts,
  sortCollectionProducts,
  toHandle,
} from "./modules/commerce/commerce-engine";
import { storefrontBaseUrl } from "./modules/commerce/commerce-data";
import { sanitizeRichHtml, ContentController } from "./modules/commerce/content.controller";
import { summarizeRatings, ReviewsController } from "./modules/commerce/reviews.controller";
import { CollectionsController } from "./modules/commerce/collections.controller";
import { GiftCardsController } from "./modules/commerce/gift-cards.controller";
import { DiscountsController } from "./modules/commerce/discounts.controller";
import { DraftOrdersController } from "./modules/commerce/draft-orders.controller";
import { MetafieldsController } from "./modules/commerce/metafields.controller";
import { SalesChannelsController } from "./modules/commerce/sales-channels.controller";
import { EmailTemplatesController } from "./modules/commerce/email-templates.controller";
import { StorefrontSearchController } from "./modules/commerce/storefront-search.controller";
import { IS_PUBLIC_ROUTE_KEY, PERMISSIONS_METADATA_KEY } from "./common/decorators/permissions.decorator";

const rule = (over: Partial<Parameters<typeof computeAutomaticDiscounts>[0][number]> = {}) => ({
  id: "r1",
  title: "Rule",
  discountKind: "percentage",
  value: 10,
  appliesTo: "all",
  targetIds: [] as string[],
  minSubtotalMinor: 0,
  minQuantity: 0,
  buyQuantity: 0,
  getQuantity: 0,
  getDiscountPercent: 100,
  maxUsesPerOrder: null,
  combinesWithCoupons: true,
  isActive: true,
  startsAt: null,
  endsAt: null,
  ...over,
});

test("Phase 13 / automatic discounts: best rule wins, minimums, scheduling, targeting", () => {
  const lines = [
    { productId: "p1", quantity: 2, unitPriceMinor: 100000, collectionIds: ["summer"] },
    { productId: "p2", quantity: 1, unitPriceMinor: 50000, collectionIds: [] },
  ];
  // 10% of 2500.00 = 250.00 vs fixed 300.00 -> fixed wins
  const res = computeAutomaticDiscounts([rule(), rule({ id: "r2", title: "Flat", discountKind: "fixed", value: 30000 })], lines);
  assert.equal(res.discountMinor, 30000);
  assert.equal(res.applied[0].id, "r2");

  // minimum subtotal not met
  assert.equal(computeAutomaticDiscounts([rule({ minSubtotalMinor: 999999 })], lines).discountMinor, 0);
  // not started yet / already ended / paused
  assert.equal(computeAutomaticDiscounts([rule({ startsAt: new Date(Date.now() + 86400000) })], lines).discountMinor, 0);
  assert.equal(computeAutomaticDiscounts([rule({ endsAt: new Date(Date.now() - 1000) })], lines).discountMinor, 0);
  assert.equal(computeAutomaticDiscounts([rule({ isActive: false })], lines).discountMinor, 0);

  // collection-targeted: only the summer line (2 x 1000.00) gets 10%
  assert.equal(computeAutomaticDiscounts([rule({ appliesTo: "collections", targetIds: ["summer"] })], lines).discountMinor, 20000);
  // product-targeted
  assert.equal(computeAutomaticDiscounts([rule({ appliesTo: "products", targetIds: ["p2"] })], lines).discountMinor, 5000);

  // free shipping combines with the best monetary discount
  const fs = computeAutomaticDiscounts([rule(), rule({ id: "fs", discountKind: "free_shipping", minSubtotalMinor: 200000 })], lines);
  assert.equal(fs.freeShipping, true);
  assert.equal(fs.discountMinor, 25000);
  assert.equal(fs.applied.length, 2);
});

test("Phase 13 / Buy X Get Y gives the cheapest eligible units, capped per order", () => {
  const lines = [
    { productId: "a", quantity: 3, unitPriceMinor: 3000 },
    { productId: "b", quantity: 3, unitPriceMinor: 1000 },
  ];
  // Buy 2 get 1 free on 6 units -> 2 sets -> two cheapest units (10.00 each) free
  const r = computeAutomaticDiscounts([rule({ discountKind: "buy_x_get_y", buyQuantity: 2, getQuantity: 1 })], lines);
  assert.equal(r.discountMinor, 2000);
  // capped to 1 use per order
  const capped = computeAutomaticDiscounts([rule({ discountKind: "buy_x_get_y", buyQuantity: 2, getQuantity: 1, maxUsesPerOrder: 1 })], lines);
  assert.equal(capped.discountMinor, 1000);
  // 50% off the "get" item
  const half = computeAutomaticDiscounts([rule({ discountKind: "buy_x_get_y", buyQuantity: 1, getQuantity: 1, getDiscountPercent: 50 })], [{ productId: "a", quantity: 2, unitPriceMinor: 4000 }]);
  assert.equal(half.discountMinor, 2000);
  // not enough items
  assert.equal(computeAutomaticDiscounts([rule({ discountKind: "buy_x_get_y", buyQuantity: 2, getQuantity: 1 })], [{ productId: "a", quantity: 2, unitPriceMinor: 4000 }]).discountMinor, 0);
});

test("Phase 13 / smart collection rules (all/any, tags, price in major units, stock)", () => {
  const p = {
    id: "p1",
    title: "Embroidered Lawn Suit",
    tags: ["Summer", "Eid"],
    brand: "Bustaniya",
    categoryId: "c1",
    categoryName: "Unstitched",
    productType: "variable",
    priceMinor: 450000,
    compareAtMinor: 550000,
    stock: 12,
    isNew: true,
    isBestseller: false,
  };
  assert.equal(productMatchesSmartCollection(p, [{ field: "tag", operator: "equals", value: "summer" }], "all"), true);
  assert.equal(productMatchesSmartCollection(p, [{ field: "price", operator: "less_than", value: "5000" }, { field: "title", operator: "contains", value: "lawn" }], "all"), true);
  assert.equal(productMatchesSmartCollection(p, [{ field: "price", operator: "greater_than", value: "5000" }, { field: "brand", operator: "equals", value: "bustaniya" }], "all"), false);
  assert.equal(productMatchesSmartCollection(p, [{ field: "price", operator: "greater_than", value: "5000" }, { field: "brand", operator: "equals", value: "bustaniya" }], "any"), true);
  assert.equal(productMatchesSmartCollection(p, [{ field: "tag", operator: "not_equals", value: "eid" }], "all"), false);
  assert.equal(productMatchesSmartCollection(p, [{ field: "inventory_stock", operator: "greater_than", value: "0" }], "all"), true);
  assert.equal(productMatchesSmartCollection(p, [], "all"), false, "no rules never matches everything by accident");

  const sorted = sortCollectionProducts(
    [
      { id: "a", title: "B", priceMinor: 300 },
      { id: "b", title: "A", priceMinor: 100 },
    ],
    "manual",
    new Map([["a", 0], ["b", 1]]),
  );
  assert.deepEqual(sorted.map((s) => s.id), ["a", "b"]);
  assert.deepEqual(sortCollectionProducts(sorted, "price_asc").map((s) => s.id), ["b", "a"]);
});

test("Phase 13 / gift cards: codes, masking, usability and allocation", () => {
  const code = generateGiftCardCode();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(normalizeGiftCardCode(" abcd efgh-jklm npqr "), "ABCD-EFGH-JKLM-NPQR");
  assert.equal(maskGiftCardCode("ABCD-EFGH-JKLM-NPQR"), "••••-••••-••••-NPQR");

  const card = { id: "g1", code: "X", balanceMinor: 5000, status: "active", expiresAt: null, currencyCode: "PKR" };
  assert.equal(giftCardUsableReason(card, "PKR"), null);
  assert.match(String(giftCardUsableReason({ ...card, status: "disabled" }, "PKR")), /disabled/);
  assert.match(String(giftCardUsableReason({ ...card, expiresAt: new Date(Date.now() - 1000) }, "PKR")), /expired/);
  assert.match(String(giftCardUsableReason({ ...card, balanceMinor: 0 }, "PKR")), /no remaining/);
  assert.match(String(giftCardUsableReason(card, "USD")), /PKR/);

  const alloc = allocateGiftCards([card, { ...card, id: "g2", balanceMinor: 10000 }], 12000);
  assert.equal(alloc.appliedMinor, 12000);
  assert.deepEqual(alloc.allocations.map((a) => [a.id, a.amountMinor, a.balanceAfterMinor]), [["g1", 5000, 0], ["g2", 7000, 3000]]);
  assert.equal(allocateGiftCards([card], 2000).allocations[0].balanceAfterMinor, 3000);
});

test("Phase 13 / draft order totals", () => {
  const items = [{ quantity: 2, unitPriceMinor: 150000 }, { quantity: 1, unitPriceMinor: 50000 }];
  assert.deepEqual(computeDraftTotals({ items, discountType: "percentage", discountValue: 10, shippingMinor: 25000 }), {
    subtotalMinor: 350000,
    discountMinor: 35000,
    shippingMinor: 25000,
    taxMinor: 0,
    totalMinor: 340000,
  });
  assert.equal(computeDraftTotals({ items, discountType: "fixed", discountValue: 9999999, shippingMinor: 0 }).totalMinor, 0);
  assert.equal(computeDraftTotals({ items, discountType: "none", discountValue: 50, shippingMinor: 0 }).discountMinor, 0);
});

test("Phase 13 / metafield value validation per type", () => {
  assert.deepEqual(coerceMetafieldValue("number_integer", "42"), { ok: true, value: 42 });
  assert.equal(coerceMetafieldValue("number_integer", "4.2").ok, false);
  assert.equal(coerceMetafieldValue("number_decimal", "9", { max: 5 }).ok, false);
  assert.deepEqual(coerceMetafieldValue("boolean", "true"), { ok: true, value: true });
  assert.equal(coerceMetafieldValue("date", "2026-13-40").ok, false);
  assert.equal(coerceMetafieldValue("url", "javascript:alert(1)").ok, false);
  assert.deepEqual(coerceMetafieldValue("color", "#AABBCC"), { ok: true, value: "#aabbcc" });
  assert.deepEqual(coerceMetafieldValue("list.single_line_text", "Lawn, Cotton\nSilk"), { ok: true, value: ["Lawn", "Cotton", "Silk"] });
  assert.equal(coerceMetafieldValue("single_line_text", "Silk", { choices: ["Lawn", "Cotton"] }).ok, false);
  assert.equal(coerceMetafieldValue("single_line_text", "a\nb").ok, false);
  assert.equal(coerceMetafieldValue("json", "{bad").ok, false);
  assert.deepEqual(coerceMetafieldValue("single_line_text", ""), { ok: true, value: null });
});

test("Phase 13 / storefront search filters, sorts and returns facet counts", () => {
  const mk = (id: string, title: string, price: number, opts: Array<Record<string, string>>, extra: Record<string, unknown> = {}) => ({
    id,
    title,
    slug: id,
    description: "",
    brand: "Brand",
    tags: [],
    categoryId: null,
    productType: "variable",
    basePriceMinor: price,
    compareAtMinor: null,
    variants: opts.map((o) => ({ options: o, priceMinor: price, availableStock: 5 })),
    ...extra,
  });
  const all = [
    mk("1", "Red Lawn Kurta", 300000, [{ Size: "S", Color: "Red" }, { Size: "M", Color: "Red" }]),
    mk("2", "Blue Lawn Shirt", 200000, [{ Size: "M", Color: "Blue" }], { compareAtMinor: 250000 }),
    mk("3", "Silk Dupatta", 150000, [{ Color: "Red" }]),
  ];
  const lawn = searchProducts(all, { q: "lawn" });
  assert.equal(lawn.total, 2);
  assert.deepEqual(lawn.facets.sizes, [{ value: "M", count: 2 }, { value: "S", count: 1 }]);
  assert.equal(searchProducts(all, { colors: ["red"] }).total, 2);
  assert.equal(searchProducts(all, { q: "lawn", sizes: ["s"] }).total, 1);
  assert.equal(searchProducts(all, { maxPriceMinor: 200000 }).total, 2);
  assert.equal(searchProducts(all, { onSale: true }).products[0].id, "2");
  assert.deepEqual(searchProducts(all, { sort: "price_asc" }).products.map((p) => p.id), ["3", "2", "1"]);
  assert.equal(searchProducts(all, { q: "lawn kurta" }).total, 1, "every term must match");
  assert.equal(searchProducts(all, { pageSize: 2, page: 2 }).products.length, 1);
});

test("Phase 13 / product feeds escape XML and neutralise CSV formulas", () => {
  const item: FeedItem = {
    id: "SKU-1",
    itemGroupId: "G1",
    title: 'Kurta "Deluxe" <b>& Co</b>',
    description: "<p>Soft lawn</p>",
    link: "https://shop.example.com/products/kurta?variant=1&x=2",
    imageLink: "https://cdn.example.com/a.jpg",
    additionalImages: [],
    priceMinor: 450000,
    salePriceMinor: 399900,
    currencyCode: "PKR",
    availability: "in stock",
    brand: "=HYPERLINK(\"evil\")",
    condition: "new",
    mpn: "SKU-1",
    quantity: 3,
  };
  const xml = buildGoogleFeedXml({ name: "Shop & Co", url: "https://shop.example.com" }, [item]);
  assert.match(xml, /<g:price>4500\.00 PKR<\/g:price>/);
  assert.match(xml, /<g:sale_price>3999\.00 PKR<\/g:sale_price>/);
  assert.match(xml, /&amp;x=2/);
  assert.ok(!xml.includes("<b>"), "raw HTML must be escaped in XML");
  assert.match(xml, /<g:identifier_exists>no<\/g:identifier_exists>/);
  const csv = buildCatalogCsv([item]);
  assert.ok(csv.includes(`"'=HYPERLINK(""evil"")"`), "formula injection must be neutralised");
  assert.deepEqual(feedItemIssues({ ...item, imageLink: "", priceMinor: 0 }), ["Missing image", "Price must be greater than zero"]);
});

test("Phase 13 / SEO helpers: sitemap, robots, redirects, handles, HTML sanitising", () => {
  const xml = buildSitemapXml([{ loc: "https://s.example.com/products/a&b", lastmod: "2026-01-02T10:00:00Z", priority: 0.7 }]);
  assert.match(xml, /<loc>https:\/\/s\.example\.com\/products\/a&amp;b<\/loc><lastmod>2026-01-02<\/lastmod><priority>0\.7<\/priority>/);
  const robots = buildRobotsTxt("https://s.example.com/", "Disallow: /secret\nrm -rf /", true);
  assert.match(robots, /Disallow: \/secret/);
  assert.ok(!robots.includes("rm -rf"), "only robots directives are kept");
  assert.match(robots, /Sitemap: https:\/\/s\.example\.com\/sitemap\.xml/);
  assert.match(buildRobotsTxt("https://s.example.com", "", false), /Disallow: \/\n/);

  assert.equal(normalizeRedirectPath("https://old.example.com/Products/Red-Kurta/?a=1"), "/products/red-kurta?a=1");
  assert.equal(normalizeRedirectPath("old-page/"), "/old-page");
  assert.equal(toHandle("Eid Collection 2026 — Ñew!"), "eid-collection-2026-new");

  const dirty = `<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(2)">x</a><iframe src="//e"></iframe>`;
  const clean = sanitizeRichHtml(dirty);
  assert.ok(!/script|onclick|javascript:|iframe/i.test(clean), clean);
  assert.match(clean, /<p>Hi<\/p>/);
});

test("Phase 13 / email templates escape customer data but allow trusted blocks", () => {
  const html = renderEmailTemplate("<p>Hi {{customer_name}}</p>{{{line_items_html}}}", {
    customer_name: "<img src=x onerror=alert(1)>",
    line_items_html: "<table></table>",
  });
  assert.equal(html, "<p>Hi &lt;img src=x onerror=alert(1)&gt;</p><table></table>");
  const keys = EMAIL_EVENTS.map((e) => e.key);
  for (const k of ["order_confirmation", "order_shipped", "order_delivered", "gift_card_issued", "draft_order_invoice"]) assert.ok(keys.includes(k), k);
  for (const e of EMAIL_EVENTS) {
    for (const m of e.defaultBody.matchAll(/\{\{\{?\s*([a-z_]+)/g)) {
      assert.ok(e.variables.includes(m[1]), `${e.key} default uses undeclared variable ${m[1]}`);
    }
  }
  assert.deepEqual(summarizeRatings([{ rating: 5 }, { rating: 4 }, { rating: 4 }]), { count: 3, average: 4.3, distribution: { "1": 0, "2": 0, "3": 0, "4": 2, "5": 1 } });
});

test("Phase 13 / new controllers: public storefront routes are public, admin routes need permissions", () => {
  for (const C of [CollectionsController, ReviewsController, GiftCardsController, DiscountsController, ContentController, DraftOrdersController, MetafieldsController, SalesChannelsController, EmailTemplatesController, StorefrontSearchController]) {
    assert.equal(Reflect.getMetadata(PATH_METADATA, C), "api/v1");
    for (const name of Object.getOwnPropertyNames(C.prototype)) {
      if (name === "constructor") continue;
      const fn = (C.prototype as any)[name];
      const route = Reflect.getMetadata(PATH_METADATA, fn);
      if (route === undefined) continue; // private helper
      const isPublic = Reflect.getMetadata(IS_PUBLIC_ROUTE_KEY, fn) === true;
      const perms = Reflect.getMetadata(PERMISSIONS_METADATA_KEY, fn);
      if (String(route).startsWith("public/")) {
        assert.equal(isPublic, true, `${C.name}.${name} (${route}) should be public`);
      } else {
        assert.equal(isPublic, false, `${C.name}.${name} (${route}) must not be public`);
        assert.ok(Array.isArray(perms) && perms.length > 0, `${C.name}.${name} (${route}) needs RequirePermissions`);
      }
    }
  }
});

test("storefront address: only a verified domain is used", () => {
  const store = (verified: boolean) => ({ domain: "zari.pk", settings: { branding: { domainVerified: verified } } }) as never;
  assert.equal(storefrontBaseUrl(store(true), "zari"), "https://zari.pk");
  assert.match(storefrontBaseUrl(store(false), "zari"), /\/store\/zari$/);
});
