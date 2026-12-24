import assert from "node:assert/strict";
import test from "node:test";
import { neutralText, themeLook, themePackage } from "./theme-package";
import { campaignLink, campaignText, personalize, renderCampaign } from "./email-render";

test("a shared theme keeps the look and leaves the shop behind", () => {
  const p: any = themePackage(
    {
      storeTheme: { id: "nikey", colors: { accent: "#112233", text: "red;}" } },
      branding: { accentColor: "#112233", brandName: "Zari House" },
      storeMenu: { header: [{ label: "x", href: "y" }] },
      announcements: [{ text: "Free delivery" }],
      supportEmail: "a@b.pk",
      heroHeading: "Welcome to Zari House",
      heroSupportingText: "Call +92 300 1234567 or mail us at shop@zari.pk",
      heroPrimaryButtonLink: "javascript:alert(1)",
      heroDesktopImage: "https://cdn.example.com/a.jpg",
      homepageSections: [
        { id: "a", type: "contact", heading: "Contact", whatsapp: "+923001234567", floating: true },
        { type: "testimonials", source: "own", items: [{ text: "Great", name: "Ali" }] },
        { type: "gallery", items: [{ image: "javascript:x", href: "https://other.example" }, { image: "/workspaces/a.jpg", href: "#catalog" }] },
        { type: "featured_products", productIds: ["1"], limit: 4, visible: false },
        { type: "<script>" },
      ],
      storePages: { product: { trustText: "7-day exchange", showReviews: false, addText: "Get it" } },
      storeCard: { mode: "code", html: "<script>1</script>" },
      themeContent: { nikey: { texts: { t1: "Zari House rocks" }, images: { i1: "https://x.example/a.png", i2: "javascript:1" }, hidden: ["h1"] }, meva: { texts: { a: "b" } } },
    },
    ["Zari House"],
  );
  const text = JSON.stringify(p);
  for (const gone of ["Zari", "1234567", "shop@", "javascript", "script", "Free delivery", "7-day", "other.example", "Great", "productIds", "storeMenu", "supportEmail", "meva"]) assert.ok(!text.includes(gone), gone);
  assert.deepEqual(p.storeTheme, { id: "nikey", colors: { accent: "#112233" } });
  assert.equal(p.heroHeading, "Welcome to our store");
  assert.equal(p.heroDesktopImage, "https://cdn.example.com/a.jpg");
  assert.equal(p.storeCard, null);
  assert.deepEqual(p.storePages, { product: { showReviews: false, addText: "Get it" } });
  assert.deepEqual(p.homepageSections.map((s: any) => s.type), ["contact", "testimonials", "gallery", "featured_products"]);
  assert.deepEqual(p.homepageSections[2].items, [{ image: "", href: "products" }, { image: "/workspaces/a.jpg", href: "#catalog" }]);
  assert.deepEqual(p.themeContent, { nikey: { texts: { t1: "our store rocks" }, images: { i1: "https://x.example/a.png" }, hidden: ["h1"] } });
  assert.deepEqual(themeLook(p).sections, ["contact", "testimonials", "gallery"]);
  assert.equal(neutralText("Sale 2025 - 2026, sizes 36 38 40"), "Sale 2025 - 2026, sizes 36 38 40");
  assert.deepEqual(themePackage(null).homepageSections, []);
});

test("campaign emails escape what was typed and count each link once", () => {
  const store = { name: "A & B", url: "https://shop.example.com", accent: "#ffee00" };
  const { html, links } = renderCampaign({
    store,
    products: [{ id: "1", title: "<Shirt>", url: "https://shop.example.com/products/s", imageUrl: "", price: "Rs 5" }],
    campaignKey: "eid",
    blocks: [
      { type: "text", text: "Hi {{customer_name}}\n<script>" },
      { type: "button", label: "Go", href: "products" },
      { type: "button", label: "Again", href: "/products" },
      { type: "button", label: "Bad", href: "javascript:alert(1)" },
      { type: "products", productIds: ["1", "gone"] },
    ],
  });
  assert.ok(!html.includes("<script>") && html.includes("&lt;Shirt&gt;") && html.includes("A &amp; B"));
  assert.ok(html.includes("color:#111111;text-decoration:none"), "dark text on a light button");
  assert.deepEqual(links.map((l) => new URL(l).pathname), ["/", "/products", "/products/s"]);
  assert.equal(new URL(links[1]).searchParams.get("utm_campaign"), "eid");
  const out = personalize(html, { name: '"<b>Ali</b> Khan', storeName: "A & B", unsubscribeUrl: "https://u", pixelUrl: "https://p", clickUrl: (i) => `https://c/${i}` });
  assert.ok(!out.includes("{{") && !out.includes("<b>Ali"));
  assert.match(campaignText(out), /Go \(https:\/\/c\/1\)/);
  assert.equal(campaignLink("wa.me/92300", store.url), "https://wa.me/92300");
  assert.equal(campaignLink("collections/sale", store.url), "https://shop.example.com/collections/sale");
});
