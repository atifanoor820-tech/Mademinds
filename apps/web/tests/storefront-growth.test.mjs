import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { builtIn, localizeStore, makeTranslator, pagePhrases, STORE_PHRASES } from "../lib/storeI18n.js";
import { PHRASES } from "../lib/storePhrases.js";
import { STORE_PAGES } from "../lib/storePages.js";
import { detectedLanguage } from "../lib/storeVisitor.js";
import { contentsOf, pixelCalls } from "../lib/tracking.js";

const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test("every phrase has Arabic and Urdu with the same placeholders", () => {
  assert.equal(new Set(STORE_PHRASES).size, STORE_PHRASES.length, "a phrase is listed twice");
  for (const [en, ar, ur] of PHRASES) {
    assert.ok(ar && ur, en);
    assert.equal(vars(ar), vars(en), `Arabic of "${en}"`);
    assert.equal(vars(ur), vars(en), `Urdu of "${en}"`);
  }
});

test("every text the storefront passes to t() is in the dictionary", () => {
  const dir = new URL("../components/storefront/", import.meta.url);
  const known = new Set(STORE_PHRASES);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), "utf8");
    for (const m of code.matchAll(/(?<![\w.])t\(\s*("(?:[^"\\]|\\.)*")/g)) assert.ok(known.has(JSON.parse(m[1])), `${file}: ${m[1]}`);
  }
});

test("the standard texts of the store pages are in the dictionary", () => {
  const known = new Set(STORE_PHRASES.map((p) => p.toLowerCase()));
  for (const page of STORE_PAGES) for (const f of page.fields) if (!f.kind && f.default) assert.ok(known.has(f.default.toLowerCase()), `${page.id}: ${f.default}`);
});

test("the merchant's wording wins, then the built-in one, then the original", () => {
  const t = makeTranslator({ current: "ur", phrases: { Shop: "دکان", "Summer sale": "گرمی کی سیل" } });
  assert.equal(t("Shop"), "دکان");
  assert.equal(t("Summer sale"), "گرمی کی سیل");
  assert.equal(t("Add to Cart"), builtIn("ur", "Add to cart"));
  assert.equal(t("My own text"), "My own text");
  assert.equal(makeTranslator(null)("Save {n}%", { n: 5 }), "Save 5%");
});

test("a localized store keeps links, ids and types", () => {
  const store = localizeStore({ menu: { header: [{ id: "Shop", label: "Shop", href: "/Shop" }] }, homepageSections: [{ type: "faq", heading: "Shop" }] }, makeTranslator({ current: "ar" }));
  assert.deepEqual(store.menu.header[0], { id: "Shop", label: "المتجر", href: "/Shop" });
  assert.deepEqual(store.homepageSections[0], { type: "faq", heading: "المتجر" });
  assert.equal(pagePhrases({ current: "en", phrases: {} }), null);
  assert.equal(pagePhrases({ current: "ar", phrases: {} })["add to bag"], builtIn("ar", "Add to bag"));
});

test("the browser's language is used only when the store has it and allows it", () => {
  const language = { current: "en", options: ["en", "ar"], autoDetect: true };
  assert.equal(detectedLanguage("s", language, ["fr-FR", "ar-AE", "en"]), "ar");
  assert.equal(detectedLanguage("s", language, ["en-GB", "ar"]), "");
  assert.equal(detectedLanguage("s", { ...language, autoDetect: false }, ["ar"]), "");
});

test("each platform gets the purchase in its own format with the shared id", () => {
  const all = { metaPixelId: "1", analyticsMeasurementId: "G-1", googleAdsId: "AW-1", googleAdsLabel: "L", tiktokPixelId: "T" };
  const event = { id: "order-9", orderNumber: "1009", valueMinor: 250050, currency: "PKR", contents: contentsOf([{ productId: "p1", title: "Kurta", quantity: 2, priceMinor: 125025 }]) };
  const [meta, ga, ads, tiktok] = pixelCalls(all, "Purchase", event);
  assert.deepEqual([meta[2], meta[3].value, meta[3].content_ids, meta[4].eventID], ["Purchase", 2500.5, ["p1"], "order-9"]);
  assert.deepEqual([ga[2], ga[3].transaction_id, ga[3].items[0].price], ["purchase", "1009", 1250.25]);
  assert.deepEqual([ads[2], ads[3].send_to], ["conversion", "AW-1/L"]);
  assert.deepEqual([tiktok[2], tiktok[4].event_id], ["CompletePayment", "order-9"]);
  assert.equal(pixelCalls({}, "Purchase", event).length, 0);
});
