/**
 * What a theme takes along when it is shared: colours, fonts, layout, pictures and texts. Left behind is what belongs to the
 * shop (menus, contact details, links, products), what only that shop may promise or claim (offers, badges, reviews, numbers)
 * and anything that is code, because it runs in somebody else's store.
 */
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const HEX = /^#[0-9a-f]{6}$/i;
const NAME = /^[a-z0-9_-]{1,40}$/i;
const KEY = /^(?!(?:__proto__|constructor|prototype)$)[^<>]{1,120}$/;
const IMAGE = /^(https:\/\/[^\s"'<>()]+|\/(?!\/)[^\s"'<>()]+|data:image\/(png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=]+)$/i;
/** Pages every store has. Links to anything else go to the products page. */
const PAGES = /^(#[\w-]*|products|blog|cart|account|wishlist)?$/;

const HERO = ["heroEyebrow", "heroHeading", "heroSupportingText", "heroDesktopImage", "heroPrimaryButtonText", "heroPrimaryButtonLink", "heroSecondaryButtonText", "heroSecondaryButtonLink"];
export const MAX_PACKAGE_BYTES = 600_000;

/** Text without the shop's name, email addresses, web addresses and phone numbers. */
export function neutralText(text: string, shopNames: string[] = []): string {
  let out = text
    .replace(/[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}/gi, "")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "" : m));
  for (const name of shopNames.map((n) => n.trim()).filter((n) => n.length >= 3)) out = out.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "our store");
  return out.slice(0, 5000);
}

function clean(value: unknown, key: string, names: string[], depth = 0): unknown {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    if (/video/i.test(key)) return /^https:\/\/[^\s"'<>]+$/i.test(value) ? value : "";
    if (/image|photo|^src$|logo/i.test(key) && !/position|shape|side/i.test(key)) return IMAGE.test(value) ? value : "";
    if (/href|link$|url$/i.test(key)) return PAGES.test(value.trim()) ? value.trim() : "products";
    return neutralText(value, names);
  }
  if (depth > 6) return null;
  if (Array.isArray(value)) return value.slice(0, 1000).map((v) => clean(v, key, names, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([k]) => KEY.test(k)).slice(0, 400).map(([k, v]) => [k, clean(v, k, names, depth + 1)]));
  }
  return null;
}

function section(raw: unknown, i: number, names: string[]): Rec | null {
  const s = rec(raw);
  const type = String(s.type || "");
  if (!NAME.test(type)) return null;
  const { productIds: _products, ...rest } = s;
  const out: Rec = { ...(clean(rest, "", names) as Rec), id: `sec-${i + 1}`, type, visible: s.visible !== false };
  if (type === "contact") Object.assign(out, { whatsapp: "", message: "", phone: "", email: "", address: "", hours: "", floating: false });
  if (type === "testimonials") Object.assign(out, { source: "store", items: [] });
  if (type === "stats") out.items = [{ title: "", text: "" }];
  if (type === "logos") out.items = [{ image: "", text: "", href: "" }];
  if (type === "countdown") out.endsAt = "";
  if (type === "product_row" && !["newest", "sale", "all"].includes(String(out.source))) out.source = "newest";
  return out;
}

/** `raw` is a store's settings, or the `values` of one of its unpublished themes: they use the same names. */
export function themePackage(raw: unknown, shopNames: string[] = []): Rec {
  const s = rec(raw);
  const theme = rec(s.storeTheme);
  const themeId = NAME.test(String(theme.id || "")) ? String(theme.id) : "";
  const hexes = Object.fromEntries(Object.entries(rec(theme.colors)).filter(([k, v]) => NAME.test(k) && HEX.test(String(v))));
  const content = rec(rec(s.themeContent)[themeId]);
  const design = rec(s.storeDesign);
  const card = rec(s.storeCard);
  const accent = [rec(s.branding).accentColor, s.accentColor].map(String).find((c) => HEX.test(c));
  const pages = Object.fromEntries(
    Object.entries(rec(s.storePages))
      .filter(([k]) => NAME.test(k))
      .map(([k, v]) => [k, Object.fromEntries(Object.entries(rec(clean(v, "", shopNames))).filter(([f]) => !/note|trustText|sizeChartText/.test(f)))]),
  );
  return {
    storeTheme: themeId ? { id: themeId, colors: hexes } : null,
    ...(accent ? { accentColor: accent } : {}),
    storeDesign: Object.fromEntries(["headingFont", "bodyFont", "buttonShape"].map((k) => [k, NAME.test(String(design[k] || "")) ? design[k] : ""])),
    heroEnabled: s.heroEnabled !== false,
    homeAuto: s.homeAuto !== false,
    heroTextAlignment: s.heroTextAlignment === "center" ? "center" : "left",
    heroOverlayIntensity: Math.min(100, Math.max(0, Number(s.heroOverlayIntensity ?? 35) || 0)),
    ...Object.fromEntries(HERO.map((k) => [k, clean(String(s[k] ?? ""), k, shopNames)])),
    homepageSections: (Array.isArray(s.homepageSections) ? s.homepageSections : []).slice(0, 60).map((x, i) => section(x, i, shopNames)).filter(Boolean),
    themeContent: themeId
      ? { [themeId]: { texts: clean(rec(content.texts), "", shopNames), images: Object.fromEntries(Object.entries(rec(content.images)).filter(([k, v]) => KEY.test(k) && IMAGE.test(String(v)))), hidden: (Array.isArray(content.hidden) ? content.hidden : []).filter((h) => typeof h === "string" && KEY.test(h)).slice(0, 200) } }
      : {},
    storePages: pages,
    storeCard: card.mode === "draw" && card.draw ? { mode: "draw", draw: clean(card.draw, "", shopNames), html: "", css: "" } : null,
  };
}

/** The little that the overview needs to draw a sketch. */
export function themeLook(values: unknown) {
  const v = rec(values);
  const theme = rec(v.storeTheme);
  return {
    storeTheme: v.storeTheme || null,
    colors: rec(theme.colors),
    accentColor: String(v.accentColor || ""),
    storeDesign: rec(v.storeDesign),
    heroEnabled: v.heroEnabled !== false,
    heroHeading: String(v.heroHeading || ""),
    heroImage: String(v.heroDesktopImage || "").startsWith("data:") ? "" : String(v.heroDesktopImage || ""),
    sections: (Array.isArray(v.homepageSections) ? v.homepageSections : []).filter((s) => rec(s).visible !== false).map((s) => String(rec(s).type)).slice(0, 12),
  };
}
