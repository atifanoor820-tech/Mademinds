import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewStore, publishPatch, valuesFromSettings, withPreview, MAX_VERSIONS } from "../lib/storeDraft.js";
import { FONTS, shellDesign, themeDesign } from "../lib/storeDesign.js";
import { pageSettings, STORE_PAGES } from "../lib/storePages.js";
import { createSection, dropTarget, placeSection, SECTION_GROUPS, SECTION_TYPES } from "../components/commerce/storeSections.js";
import { THEMES } from "../components/landing/themesData.js";

const slots = JSON.parse(readFileSync(new URL("../public/theme-runtime/theme-slots.json", import.meta.url), "utf8"));

test("valuesFromSettings copes with an empty or untidy store", () => {
  const v = valuesFromSettings(null);
  assert.equal(v.storeTheme, null);
  assert.deepEqual(v.storeMenu, { header: [], footer: [] });
  const untidy = valuesFromSettings({ announcements: ["Sale", null, { text: "New" }], homepageSections: [null, { type: "rich_text" }, { id: "a", type: "pillars" }] });
  assert.deepEqual(untidy.announcements, [{ text: "Sale" }, { text: "New" }]);
  assert.deepEqual(untidy.homepageSections.map((s) => s.id), ["sec-1", "a"]);
});

test("publishing puts the draft live, keeps the replaced version and can be undone", () => {
  let settings = { heroHeading: "Old", branding: { brandName: "Zari", accentColor: "#111111" }, storeDraft: { values: {} }, unrelated: 1 };
  const values = { ...valuesFromSettings(settings), heroHeading: "New", announcementEnabled: true, announcements: [{ text: " " }], storeTheme: { id: "meva", colors: { accent: "#aa0000" } } };
  const patch = publishPatch(settings, values, "2026-01-01T00:00:00.000Z");
  assert.equal(patch.storeDraft, null);
  assert.equal(patch.announcementEnabled, false);
  assert.deepEqual(patch.branding, { brandName: "Zari", accentColor: "#aa0000" });
  assert.ok(!("unrelated" in patch));
  settings = { ...settings, ...patch };
  const back = publishPatch(settings, valuesFromSettings(settings.storeVersions[0].values));
  assert.equal(back.heroHeading, "Old");
  assert.equal(back.storeTheme, null);
  assert.equal(back.branding.accentColor, "#111111");
  for (let i = 0; i < 8; i++) settings = { ...settings, ...publishPatch(settings, values) };
  assert.equal(settings.storeVersions.length, MAX_VERSIONS);
});

test("the preview only carries the active theme's content and no half-written links", () => {
  const values = {
    ...valuesFromSettings({}),
    storeTheme: { id: "meva", colors: { accent: "#aa0000" } },
    themeContent: { meva: { texts: { a: "x" } }, holey: { texts: { b: "y" } } },
    storeMenu: { header: [{ label: "", href: "blog" }, { label: "Blog", href: "blog" }], footer: [] },
  };
  const p = previewStore(values);
  assert.deepEqual(p.themeContent, { texts: { a: "x" }, images: {}, hidden: [] });
  assert.deepEqual(p.menu.header, [{ label: "Blog", href: "blog" }]);
  const store = withPreview({ name: "Zari", branding: { brandName: "Zari", accentColor: "#000000" } }, p);
  assert.deepEqual(store.branding, { brandName: "Zari", accentColor: "#aa0000" });
  assert.equal(store.name, "Zari");
});

test("theme design ignores colours and fonts that are not valid", () => {
  for (const theme of THEMES) {
    const { css, fontHref } = themeDesign(theme, { accent: "red;}</style><script>" }, { headingFont: "</style>", bodyFont: "", buttonShape: "x" });
    assert.ok(!/[<>]/.test(css), theme.id);
    assert.equal(fontHref, "");
    assert.ok(themeDesign(theme, theme.palette, { headingFont: FONTS[0].id }).css.length > css.length, theme.id);
  }
});

test("every theme has described, unique slots", () => {
  for (const { id } of THEMES) {
    const s = slots[id];
    assert.ok(s, id);
    for (const group of [s.texts, s.images, s.blocks]) {
      assert.equal(new Set(group.map((x) => x.key)).size, group.length, id);
      assert.ok(group.every((x) => x.key && x.label), id);
    }
    assert.ok(s.texts.every((t) => typeof t.default === "string"), id);
  }
});

test("store pages fall back to defaults and travel through draft, preview and publish", () => {
  for (const page of STORE_PAGES) {
    assert.equal(new Set(page.fields.map((f) => f.key)).size, page.fields.length, page.id);
    assert.deepEqual(pageSettings(null, page.id), Object.fromEntries(page.fields.map((f) => [f.key, f.default])), page.id);
  }
  const storePages = { products: { heading: "Our kurtis", columns: "9", showSort: false, showSearch: "no" } };
  const values = { ...valuesFromSettings({}), storePages };
  assert.deepEqual(publishPatch({}, values).storePages, storePages);
  const page = pageSettings(withPreview({ name: "Zari", branding: {} }, previewStore(values)), "products");
  assert.deepEqual([page.heading, page.columns, page.showSort, page.showSearch], ["Our kurtis", "4", false, true]);
});

test("product and checkout pages take the theme's fonts, and the merchant's own choice wins", () => {
  for (const theme of THEMES) assert.ok(shellDesign({}, theme.id).headingFont, theme.id);
  const own = shellDesign({ headingFont: FONTS[0].id }, THEMES[0].id);
  assert.equal(own.headingFont, shellDesign({ headingFont: FONTS[0].id }, THEMES[1].id).headingFont);
});

test("every component of the editor can be rendered by the shared library, in every theme", () => {
  const code = readFileSync(new URL("../public/theme-runtime/mm-components.js", import.meta.url), "utf8");
  const win = {};
  new Function("window", "location", code)(win, { origin: "https://shop.test" });
  const { types, videoSource, whatsappNumber } = win.MMComponents;
  assert.deepEqual([...types].sort(), SECTION_TYPES.map((t) => t.type).sort());
  for (const t of SECTION_TYPES) {
    assert.ok(SECTION_GROUPS.includes(t.group), t.type);
    const keys = new Set([...t.fields.map((f) => f.key), "items", "id", "type", "visible"]);
    for (const key of Object.keys(createSection(t.type))) assert.ok(keys.has(key), `${t.type}.${key}`);
  }
  for (const theme of THEMES) assert.equal(slots[theme.id].sections, true, theme.id);

  assert.equal(videoSource("https://youtu.be/dQw4w9WgXcQ?t=3").frame, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(videoSource("https://www.youtube.com/shorts/dQw4w9WgXcQ").tall, true);
  assert.equal(videoSource("https://vimeo.com/123456789").frame, "https://player.vimeo.com/video/123456789");
  assert.ok(videoSource("https://cdn.test/a.mp4").file);
  for (const bad of ["", "javascript:alert(1)//a.mp4", "https://evil.test/embed", "https://notvimeo.com/123456789"]) assert.equal(videoSource(bad), null, bad);
  assert.equal(whatsappNumber("0300 1234567", "PK"), "923001234567");
  assert.equal(whatsappNumber("+92 300 1234567", ""), "923001234567");
});

test("drag and drop puts a section where the line was shown", () => {
  const boxes = [{ id: "a", top: 0, bottom: 100 }, { id: "b", top: 110, bottom: 210 }];
  assert.deepEqual(dropTarget(boxes, 20), { before: "a", y: 0 });
  assert.deepEqual(dropTarget(boxes, 90), { before: "b", y: 105 });
  assert.deepEqual(dropTarget(boxes, 900), { before: null, y: 210 });
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const ids = (l) => l.map((s) => s.id).join("");
  assert.equal(ids(placeSection(list, list[2], "a")), "cab");
  assert.equal(ids(placeSection(list, list[0], "c")), "bac");
  assert.equal(ids(placeSection(list, list[0], null)), "bca");
  assert.equal(ids(placeSection(list, { id: "n" }, "b")), "anbc");
  for (const before of ["a", "b"]) assert.equal(placeSection(list, list[0], before), list, "dropped where it was");
  assert.equal(placeSection(list, list[2], null), list);
});
