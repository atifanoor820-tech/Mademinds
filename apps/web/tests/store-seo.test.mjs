import test from "node:test";
import assert from "node:assert/strict";
import { layoutMetadata, pageMetadata, productJsonLd, scriptJson, storeFile, summary } from "../lib/storeSeo.js";
import { storeTitle } from "../lib/storeTitle.js";

const seo = { brandName: "Zari", homeTitle: "Zari Kurtis", homeDescription: "Cotton kurtis.", titleSuffix: "", allowIndexing: true, googleSiteVerification: "", canonicalBaseUrl: "https://zari.pk", ogImageUrl: "", logoUrl: "/brand-mark.svg" };

test("a store page is indexable only when the merchant allows it and the store exists", () => {
  assert.equal(layoutMetadata(seo).robots.index, true);
  assert.equal(layoutMetadata({ ...seo, allowIndexing: false }).robots.index, false);
  assert.equal(layoutMetadata(null).robots.index, false);
  assert.equal(layoutMetadata(undefined).robots.index, true, "an API outage must not remove stores from Google");
  assert.equal(pageMetadata(seo, null).robots.index, false);
  assert.deepEqual(pageMetadata(seo, undefined), {});
});

test("titles, canonical links and the Google code", () => {
  assert.equal(storeTitle(seo), "Zari Kurtis");
  assert.equal(storeTitle({ ...seo, title: "Red  kurti", titleSuffix: " – Lahore" }), "Red kurti | Zari – Lahore");
  assert.equal(storeTitle({ ...seo, titleSuffix: "| Lahore" }), "Zari Kurtis | Lahore");
  assert.equal(storeTitle({ ...seo, titleSuffix: "| Zari" }), "Zari Kurtis");
  assert.equal(storeTitle({ ...seo, title: "Red kurti by Zari" }), "Red kurti by Zari");
  const m = pageMetadata(seo, { title: "Red", description: "<p>Soft&nbsp;cotton</p>", image: "/a.webp" }, { path: "/products/red" });
  assert.equal(m.alternates.canonical, "https://zari.pk/products/red");
  assert.equal(m.description, "Soft cotton");
  assert.deepEqual(m.openGraph.images, ["https://zari.pk/a.webp"]);
  assert.equal(layoutMetadata({ ...seo, googleSiteVerification: '<meta name="google-site-verification" content="abc123" />' }).verification.google, "abc123");
  assert.ok(summary("word ".repeat(100)).length <= 160);
});

test("product data for Google matches the page and cannot break out of its script tag", () => {
  const product = { title: "</script><b>Red", slug: "red", price: 10, currencyCode: "PKR", showReviews: true, rating: { average: 4.5, count: 2 }, variants: [{ price: 20, inStock: false, availableStock: 0 }, { price: 30, inStock: true, availableStock: 2 }] };
  const data = productJsonLd(seo, product);
  assert.equal(data.offers.price, "30");
  assert.match(data.offers.availability, /InStock$/);
  assert.equal(data.aggregateRating.reviewCount, 2);
  assert.ok(!scriptJson(data).includes("<"));
  assert.equal(productJsonLd(seo, { ...product, showReviews: false }).aggregateRating, undefined);
  assert.equal(productJsonLd(seo, { ...product, rating: { average: 0, count: 0 } }).aggregateRating, undefined);
});

test("robots.txt: missing store is 404, unreachable API is 503", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 404 }));
  assert.equal((await storeFile("x", "robots.txt")).status, 404);
  globalThis.fetch.mock.mockImplementation(async () => { throw new Error("down"); });
  assert.equal((await storeFile("x", "robots.txt")).status, 503);
});
