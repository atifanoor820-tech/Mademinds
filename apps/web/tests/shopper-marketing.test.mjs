import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTION_BY_TYPE } from "../components/commerce/storeSections.js";
import { errorText } from "../lib/apiError.js";
import { AUDIENCE_LABEL, BLOCKS, CAMPAIGN_TEMPLATES } from "../lib/campaignTemplates.js";
import { MARKET_CATEGORY, MARKET_THEMES, packageValues } from "../lib/marketplaceThemes.js";
import { POLICY_HANDLES, policyPages } from "../lib/policyPages.js";
import { POLICIES, policyDefaults, policyPage, policyProblem } from "../lib/policyTemplates.js";
import { BUTTON_SHAPES, contrast, FONTS, isHex } from "../lib/storeDesign.js";

const STORE = { name: "Zari & Co", countryCode: "PK", supportEmail: "hi@zari.pk", shipping: { estimatedDeliveryWindow: "2–4 days" }, trackingPixels: { metaPixelId: "12345", tiktokPixelId: "" } };

test("policy pages say what the merchant chose, and nothing else", () => {
  assert.deepEqual(POLICIES.map((p) => p.handle).sort(), [...POLICY_HANDLES].sort());
  const f = policyDefaults(STORE);
  assert.deepEqual([f.name, f.country, f.deliveryTime, f.trackers], ["Zari & Co", "Pakistan", "2–4 days", ["Meta (Facebook and Instagram)"]]);
  assert.equal(policyProblem(f), "");
  assert.match(policyProblem({ ...f, email: "" }), /reach you/);
  assert.match(policyProblem({ ...f, returnDays: "x" }), /number/);

  const text = (h, form = f, more = {}) => policyPage(h, form, more).bodyHtml;
  for (const h of POLICY_HANDLES) {
    const html = text(h);
    assert.ok(!/undefined|null|NaN|\[|\{\{/.test(html), h);
    assert.ok(!html.includes("Zari & Co"), "names are escaped");
    assert.equal((html.match(/<(p|ul|h2|li|a)\b/g) || []).length, (html.match(/<\/(p|ul|h2|li|a)>/g) || []).length, h);
  }
  assert.match(text("refund-policy"), /within 7 days after delivery/);
  assert.match(text("refund-policy", { ...f, returnDays: "1" }), /within 1 day after/);
  assert.match(text("refund-policy", { ...f, acceptsReturns: false }), /does not take back/);
  assert.match(text("refund-policy", { ...f, saleItems: false }), /Sale items cannot/);
  assert.ok(!text("refund-policy").includes("Sale items"));
  assert.ok(!text("privacy-policy").includes("TikTok") && text("privacy-policy").includes("Meta"));
  assert.ok(!text("privacy-policy", { ...f, trackers: [] }).includes("ads"));
  assert.ok(!text("privacy-policy").includes("card number") && text("privacy-policy", f, { payments: ["online"] }).includes("card number"));
  assert.match(text("terms-of-service", f, { payments: ["cod", "bank_transfer"] }), /cash on delivery and bank transfer/);
  assert.ok(!text("shipping-policy", { ...f, name: "<script>x</script>", address: "<img>" }).includes("<img>"));
  assert.deepEqual(policyPages([{ handle: "faqs" }, { handle: "privacy-policy" }, { handle: "refund-policy" }]).map((p) => p.handle), ["refund-policy", "privacy-policy"]);
});

test("campaign templates only use known blocks and audiences", () => {
  const types = new Set(BLOCKS.map((b) => b.type));
  for (const t of CAMPAIGN_TEMPLATES) {
    assert.ok(AUDIENCE_LABEL[t.audience], t.id);
    const blocks = t.blocks();
    assert.ok(blocks.length && blocks.every((b) => types.has(b.type)), t.id);
    assert.notEqual(blocks[0], t.blocks()[0], "a new copy each time");
    for (const v of `${t.subject}${JSON.stringify(blocks)}`.match(/\{\{\w+\}\}/g) || []) assert.ok(["{{customer_name}}", "{{store_name}}"].includes(v), v);
  }
});

test("marketplace themes are complete and readable", () => {
  assert.equal(new Set(MARKET_THEMES.map((t) => t.id)).size, MARKET_THEMES.length);
  for (const t of MARKET_THEMES) {
    assert.match(`mm:${t.id}`, /^mm:[a-z0-9-]{2,40}$/);
    assert.ok(MARKET_CATEGORY[t.category] && t.description.length > 10, t.id);
    const { storeTheme, storeDesign, accentColor, homepageSections } = t.values;
    for (const k of ["headingFont", "bodyFont"]) assert.ok(FONTS.some((f) => f.id === storeDesign[k]), `${t.id} ${k}`);
    assert.ok(BUTTON_SHAPES.some((b) => b.id === storeDesign.buttonShape), t.id);
    if (storeTheme) {
      assert.ok(contrast(storeTheme.colors.text, storeTheme.colors.background) >= 7, `${t.id} text`);
      assert.ok(contrast(storeTheme.colors.accent, storeTheme.colors.background) >= 4.5, `${t.id} accent`);
    } else assert.ok(isHex(accentColor) && contrast(accentColor, "#ffffff") >= 4.5, `${t.id} accent`);
    for (const s of homepageSections) assert.ok(SECTION_BY_TYPE[s.type], `${t.id} ${s.type}`);
  }
});

test("using a theme keeps the shop's own menus, announcement and notes", () => {
  const settings = {
    storeMenu: { header: [{ label: "Sale", href: "collections/sale" }], footer: [] },
    announcementEnabled: true,
    announcements: [{ text: "Closed on Friday" }],
    storePages: { product: { note: "Handmade", showReviews: false } },
    themeContent: { nikey: { texts: { a: "mine" } } },
    heroHeading: "Old heading",
    homepageSections: [{ id: "old", type: "gallery" }],
  };
  const v = packageValues(settings, { ...MARKET_THEMES[0].values, storePages: { product: { showReviews: true } } });
  assert.equal(v.storeMenu.header[0].label, "Sale");
  assert.deepEqual([v.announcementEnabled, v.announcements[0].text], [true, "Closed on Friday"]);
  assert.deepEqual(v.storePages.product, { note: "Handmade", showReviews: true });
  assert.deepEqual(v.themeContent.nikey, { texts: { a: "mine" } });
  assert.equal(v.heroHeading, "", "the old home page is not mixed in");
  assert.ok(v.homepageSections.every((s) => s.id && s.id !== "old"));
  assert.equal(v.storeTheme.id, "bustaniya");
  assert.equal(packageValues({}, {}).homepageSections.length, 0);
});

test("server messages reach the shopper in every form they come in", () => {
  assert.equal(errorText({ error: "Sold out" }, "x"), "Sold out");
  assert.equal(errorText({ error: { message: "Old form" } }, "x"), "Old form");
  assert.equal(errorText({}, "x"), "x");
});
