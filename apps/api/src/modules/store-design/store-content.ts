/**
 * Public (storefront) form of what the merchant set in the store editor. Settings are free-form JSON, so only
 * well-formed values leave the API.
 */
const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

function stringMap(raw: unknown, maxLength: number): Record<string, string> {
  return Object.fromEntries(
    Object.entries(asRecord(raw))
      .filter(([, v]) => typeof v === "string" && v.trim())
      .slice(0, 120)
      .map(([k, v]) => [k, String(v).slice(0, maxLength)]),
  );
}

export function publicStoreDesign(raw: unknown) {
  const d = asRecord(raw);
  const id = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v) ? v : "");
  return { headingFont: id(d.headingFont), bodyFont: id(d.bodyFont), buttonShape: id(d.buttonShape) };
}

export function publicStoreMenu(raw: unknown) {
  const links = (v: unknown) =>
    (Array.isArray(v) ? v : [])
      .map((l) => ({ label: String(l?.label ?? "").trim().slice(0, 60), href: String(l?.href ?? "").trim().slice(0, 500) }))
      .filter((l) => l.label)
      .slice(0, 12);
  const m = asRecord(raw);
  return { header: links(m.header), footer: links(m.footer) };
}

/** Texts and switches of the products, product, cart and checkout pages: { page: { field: text | on/off } }. */
export function publicStorePages(raw: unknown) {
  const name = /^[a-zA-Z]{1,40}$/;
  const fields = (v: unknown) =>
    Object.fromEntries(
      Object.entries(asRecord(v))
        .filter(([k, x]) => name.test(k) && (typeof x === "boolean" || (typeof x === "string" && x.trim())))
        .slice(0, 40)
        .map(([k, x]) => [k, typeof x === "string" ? x.slice(0, 1000) : x]),
    );
  return Object.fromEntries(
    Object.entries(asRecord(raw))
      .filter(([k]) => name.test(k))
      .slice(0, 12)
      .map(([k, v]) => [k, fields(v)]),
  );
}

/** Texts, images and hidden parts of the active theme only. */
export function publicThemeContent(raw: unknown, themeId: string | undefined, resolveUrl: (url: string) => string) {
  const c = asRecord(themeId ? asRecord(raw)[themeId] : null);
  const images = stringMap(c.images, 2000);
  return {
    texts: stringMap(c.texts, 2000),
    images: Object.fromEntries(Object.entries(images).map(([k, v]) => [k, resolveUrl(v)])),
    hidden: (Array.isArray(c.hidden) ? c.hidden : []).filter((k): k is string => typeof k === "string").slice(0, 60),
  };
}

const CARD_LAYERS = new Set(["photo", "picture", "name", "price", "oldPrice", "category", "stock", "text", "badge", "button", "rect", "ellipse", "line", "draw"]);

/** The merchant's own product card: a drawing or HTML (which mm-components.js rebuilds from an allow-list). Null = standard card. */
export function publicStoreCard(raw: unknown, resolveUrl: (url: string) => string) {
  const c = asRecord(raw);
  if (c.mode === "code") {
    const html = typeof c.html === "string" ? c.html.slice(0, 30_000) : "";
    return html.trim() ? { mode: "code", html, css: typeof c.css === "string" ? c.css.slice(0, 30_000) : "" } : null;
  }
  if (c.mode !== "draw") return null;
  const d = asRecord(c.draw);
  const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "");
  const numbers = (r: Record<string, unknown>, keys: string[]) =>
    Object.fromEntries(keys.filter((k) => typeof r[k] === "number" && Number.isFinite(r[k])).map((k) => [k, r[k] as number]));
  const layers = (Array.isArray(d.layers) ? d.layers : [])
    .map(asRecord)
    .filter((l) => CARD_LAYERS.has(String(l.type)))
    .slice(0, 150)
    .map((l) => ({
      type: String(l.type),
      ...numbers(l, ["x", "y", "w", "h", "size", "line", "round", "opacity"]),
      color: hex(l.color),
      fill: hex(l.fill),
      ...(l.bold ? { bold: true } : {}),
      ...(typeof l.align === "string" && /^(left|center|right)$/.test(l.align) ? { align: l.align } : {}),
      ...(l.fit === "contain" ? { fit: "contain" } : {}),
      ...(typeof l.text === "string" ? { text: l.text.slice(0, 500) } : {}),
      ...(l.type === "picture" && typeof l.src === "string" ? { src: resolveUrl(l.src.slice(0, 2000)) } : {}),
      ...(Array.isArray(l.points) ? { points: l.points.filter((n) => typeof n === "number" && Number.isFinite(n)).slice(0, 800) } : {}),
    }));
  return { mode: "draw", draw: { ...numbers(d, ["h", "radius"]), bg: hex(d.bg), border: hex(d.border), shadow: Boolean(d.shadow), layers } };
}
