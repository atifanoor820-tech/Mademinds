import test from "node:test";
import assert from "node:assert/strict";
import { publicStoreCard, publicStoreDesign, publicStoreMenu, publicStorePages, publicThemeContent } from "./store-content";
import { SubscribeSchema } from "../commerce/reviews.controller";
import { StoreAiRequestSchema, StoreAiService } from "./store-ai.service";

test("email sign-up takes one normalised address only", () => {
  assert.deepEqual(SubscribeSchema.parse({ email: " Sana@Example.TEST ", status: "x" }), { email: "sana@example.test", source: "storefront" });
  for (const email of ["", "x", "a@b", { $ne: 1 }]) assert.equal(SubscribeSchema.safeParse({ email }).success, false);
});

test("public store pages: only plain texts and switches get out", () => {
  assert.deepEqual(publicStorePages(null), {});
  assert.deepEqual(publicStorePages({ cart: { heading: "Bag", showCoupon: false, empty: " ", n: 3, o: {}, "a-b": "x" }, "__proto__x": { a: "b" }, checkout: "x" }), {
    cart: { heading: "Bag", showCoupon: false },
    checkout: {},
  });
  assert.equal(String(publicStorePages({ cart: { note: "x".repeat(5000) } }).cart.note).length, 1000);
});

test("public store content: only well-formed values of the active theme are exposed", () => {
  assert.deepEqual(publicStoreDesign({ headingFont: "playfair", bodyFont: "x;}body{", buttonShape: 4 }), { headingFont: "playfair", bodyFont: "", buttonShape: "" });
  assert.deepEqual(publicStoreMenu({ header: [{ label: " Shop ", href: "#catalog" }, { label: "", href: "/x" }, null] }), {
    header: [{ label: "Shop", href: "#catalog" }],
    footer: [],
  });
  const raw = { meva: { texts: { a: "Hi", b: 3, c: " " }, images: { i: "/p.jpg" }, hidden: ["faq", 1] }, nikey: { texts: { z: "other" } } };
  assert.deepEqual(publicThemeContent(raw, "meva", (u) => `https://cdn${u}`), { texts: { a: "Hi" }, images: { i: "https://cdn/p.jpg" }, hidden: ["faq"] });
  assert.deepEqual(publicThemeContent(raw, undefined, (u) => u), { texts: {}, images: {}, hidden: [] });
});

const request = StoreAiRequestSchema.parse({
  brief: "Ladies kurti brand in Lahore",
  themes: [
    {
      id: "meva",
      name: "Meva",
      about: "Food",
      palette: { background: "#f3eee5", text: "#171614", accent: "#c4532d" },
      texts: [{ key: "giftTitle", label: "Box title", default: "A box of *nine*" }],
      parts: [{ key: "faq", label: "FAQ" }],
      showsSections: true,
    },
  ],
  fonts: [{ id: "inter", label: "Inter" }],
  store: { name: "Test" },
  products: [{ title: "Kurti", image: "/kurti.jpg" }],
});
const answer = {
  themeId: "meva",
  colors: { background: "#FFFFFF", text: "black", accent: "#AA0000" },
  headingFont: "inter",
  bodyFont: "inter",
  buttonShape: "pill",
  announcement: "New kurtis are here",
  hero: { eyebrow: "New", heading: "Kurtis for *every* day", text: "Text", button: "Shop now" },
  sections: [
    { type: "split_feature", eyebrow: "", heading: "Made for you", text: "Body", button: "Shop", imageProduct: 1, items: [] },
    { type: "faq_preview", eyebrow: "", heading: "FAQ", text: "", button: "", imageProduct: 0, items: [{ title: "Q", text: "A" }] },
  ],
  themeTexts: [{ key: "giftTitle", value: "Your *set*" }, { key: "unknown", value: "x" }],
  hiddenParts: ["faq", "nope"],
};
const reply = (body: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;
const message = (text: string, stop_reason = "end_turn") => ({
  id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text }], stop_reason, usage: { input_tokens: 1, output_tokens: 1 },
});

test("AI store builder: turns the answer into editor values and drops unknown keys", async () => {
  const v = await StoreAiService.createForTest(reply(message(JSON.stringify(answer)))).design(request);
  assert.deepEqual(v.storeTheme, { id: "meva", colors: { background: "#ffffff", text: "#171614", accent: "#aa0000" } });
  assert.deepEqual(v.themeContent, { texts: { giftTitle: "Your *set*" }, hidden: ["faq"] });
  assert.equal(v.homepageSections.length, 2);
  assert.equal((v.homepageSections[0] as { imageUrl?: string }).imageUrl, "/kurti.jpg");
  assert.deepEqual((v.homepageSections[1] as { items?: unknown }).items, [{ q: "Q", a: "A" }]);
});

test("AI store builder: refusals, cut-off answers and API errors become clear messages", async () => {
  await assert.rejects(StoreAiService.createForTest(reply(message("", "refusal"))).design(request), /reword/);
  await assert.rejects(StoreAiService.createForTest(reply(message('{"themeId":"me', "max_tokens"))).design(request), /incomplete/);
  const error = { type: "error", error: { type: "rate_limit_error", message: "slow down" } };
  await assert.rejects(StoreAiService.createForTest(reply(error, 429)).design(request), /busy/);
});

test("own product card: only known parts and plain values get out", () => {
  const url = (u: string) => `https://cdn${u}`;
  for (const none of [null, "x", {}, { mode: "" , html: "<b>x</b>" }, { mode: "code", html: "  " }]) assert.equal(publicStoreCard(none, url), null);
  assert.deepEqual(publicStoreCard({ mode: "code", html: "<b>{{name}}</b>", css: 3, draw: { h: 1 } }, url), { mode: "code", html: "<b>{{name}}</b>", css: "" });
  const card = publicStoreCard(
    { mode: "draw", html: "x", draw: { h: 400, bg: "red;}", border: "#EEEEEE", layers: [null, { type: "script" }, { id: "a", type: "picture", x: 1, y: "2", src: "/a.png", color: "#000000", evil: 1 }, { type: "draw", points: [0, "x", 10] }] } },
    url,
  );
  assert.deepEqual(card, {
    mode: "draw",
    draw: {
      h: 400,
      bg: "",
      border: "#EEEEEE",
      shadow: false,
      layers: [
        { type: "picture", x: 1, color: "#000000", fill: "", src: "https://cdn/a.png" },
        { type: "draw", color: "", fill: "", points: [0, 10] },
      ],
    },
  });
});
