import { internalApiUrl } from "../../../../lib/internalApi.js";
import { THEMES } from "../../../../components/landing/themesData.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * A store theme (built into /theme-runtime/<theme>/ by `npm run build:themes`) served as a merchant's
 * storefront: the theme's own HTML, with the store's public data injected as window.__MM_DATA__ and
 * /theme-runtime/mm-bridge.js loaded first, so the theme shows the store's products, name, logo and
 * prices and its cart/checkout lead to the store's real cart. The storefront home page embeds this.
 *
 * Served at /theme-runtime/<theme>/<slug>, next to the built files, so the theme's relative paths
 * (app.js, img/…, #anchors) resolve exactly as they do in the theme itself.
 */

const HEX = /^#[0-9a-fA-F]{6}$/;

function onColour(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.62 ? "#111111" : "#ffffff";
}

/** CSS that recolours a theme. Only roles the merchant changed from the theme's own palette are touched. */
function themeColourCss(themeId, colors, palette) {
  const changed = (k) => HEX.test(colors?.[k] || "") && colors[k].toLowerCase() !== palette[k].toLowerCase();
  const bg = changed("background") ? colors.background : null;
  const text = changed("text") ? colors.text : null;
  const acc = changed("accent") ? colors.accent : null;
  const on = acc ? onColour(acc) : null;
  const css = [];
  if (themeId === "nikey") {
    if (bg) css.push(`body{background:${bg}}`, `.header{background:${bg}f5}`);
    if (text) css.push(`:root{--ink:${text}}`);
    if (acc)
      css.push(
        `.btn-black,.cart-count,.scene__progress span,.orbit__bar i{background:${acc}!important;color:${on}!important}`,
        `.card__add:hover,.btn-pill:hover,.orbit__sizes button.is-active,.orbit__sizes button:hover,.qv__sizes button.is-active{background:${acc}!important;border-color:${acc}!important;color:${on}!important}`,
      );
  } else if (themeId === "bustaniya") {
    const v = [];
    if (bg) v.push(`--cream:${bg}`);
    if (text) v.push(`--green:${text}`);
    if (acc) v.push(`--pink:${acc}`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
  } else if (themeId === "vitrine") {
    const v = [];
    if (bg) v.push(`--vs-wall:${bg}`);
    if (text) v.push(`--vs-ink:${text}`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
    if (acc)
      css.push(
        `.vs-add,.vs-menu button[aria-current="true"],.vs-vals button.is-on{background:${acc}!important;border-color:${acc}!important;color:${on}!important}`,
      );
  } else if (themeId === "holey") {
    const v = [];
    if (bg) v.push(`--blue:${bg};--blue-deep:color-mix(in srgb,${bg} 78%,#000)`);
    if (acc) v.push(`--yellow:${acc}`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
    if (text) css.push(`body{color:${text}}`);
  } else if (themeId === "meva") {
    const v = [];
    if (bg) v.push(`--paper:${bg};--card:color-mix(in srgb,${bg},#fff 45%)`);
    if (text) v.push(`--ink:${text}`);
    if (acc) v.push(`--terra:${acc};--terra-d:color-mix(in srgb,${acc} 80%,#000)`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
  }
  return css.join("\n");
}

// JSON inside <script>: never let data close the tag or open a comment.
const safeJson = (value) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/\u2028|\u2029/g, " ");

function errorPage(status, message) {
  return new Response(`<!doctype html><meta charset="utf-8"><title>Store</title><p style="font:15px system-ui;padding:40px">${message}</p>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request, context) {
  const { theme: themeId, slug } = await context.params;
  const theme = THEMES.find((t) => t.id === themeId);
  if (!theme || !/^[a-z0-9-]{1,120}$/i.test(slug || "")) return errorPage(404, "This store theme was not found.");

  const url = new URL(request.url);
  const baseParam = url.searchParams.get("base");
  // Storefront links: /store/<slug>/… normally, "" on the store's own domain.
  const base = baseParam === "" ? "" : baseParam && /^\/store\/[a-z0-9-]{1,120}$/i.test(baseParam) ? baseParam : `/store/${encodeURIComponent(slug)}`;

  let bootstrap;
  try {
    const res = await fetch(`${internalApiUrl()}/api/v1/public/store/${encodeURIComponent(slug)}/bootstrap`, {
      cache: "no-store",
      signal: request.signal,
    });
    if (res.status === 404) return errorPage(404, "This store was not found.");
    if (!res.ok) return errorPage(502, "The store is unavailable right now. Please try again shortly.");
    bootstrap = await res.json();
  } catch {
    return errorPage(502, "The store is unavailable right now. Please try again shortly.");
  }

  let html;
  try {
    const res = await fetch(new URL(`/theme-runtime/${theme.id}/index.html`, url.origin), { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    html = await res.text();
  } catch {
    return errorPage(500, "This theme has not been built yet. Run npm run build:themes.");
  }

  const store = bootstrap.store || {};
  const data = { slug, base, store, products: bootstrap.products || [], categories: bootstrap.categories || [] };
  const colourCss = themeColourCss(theme.id, store.theme?.colors, theme.palette);
  const inject = [
    `<script>window.__MM_DATA__=${safeJson(data)};</script>`,
    `<script src="/theme-runtime/mm-bridge.js"></script>`,
    `<style>.mm-wordmark{font-weight:700;font-size:20px;letter-spacing:-.02em;white-space:nowrap}</style>`,
  ].join("\n");
  // Data + bridge go first (the theme's scripts read them); colours go last so they beat the theme's CSS.
  const colours = colourCss ? `<style id="mm-theme-colours">${colourCss}</style>\n` : "";
  const page = html
    .replace(/<head([^>]*)>/i, (m) => `${m}\n${inject}`)
    .replace(/<\/head>/i, (m) => `${colours}${m}`);

  return new Response(page, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
