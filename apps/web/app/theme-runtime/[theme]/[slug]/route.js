import { internalApiUrl } from "../../../../lib/internalApi.js";
import { THEMES } from "../../../../components/landing/themesData.js";
import { localizeStore, makeTranslator, pagePhrases } from "../../../../lib/storeI18n.js";
import { safeJson } from "../../../../lib/storeCode.js";
import { themeDesign } from "../../../../lib/storeDesign.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * A store theme (built into /theme-runtime/<theme>/ by `npm run build:themes`) served as a merchant's
 * storefront: the theme's own HTML, with the store's public data injected as window.__MM_DATA__ and
 * /theme-runtime/mm-bridge.js loaded first, so the theme shows the store's products, name, logo and
 * prices and its cart/checkout lead to the store's real cart. The storefront home page embeds this.
 *
 * Texts, images, sections, menu and fonts from the store editor are applied by the bridge. With ?preview=1 the
 * page also follows the editor's unpublished draft (read from the same-origin parent window, never from the URL).
 *
 * Served at /theme-runtime/<theme>/<slug>, next to the built files, so the theme's relative paths
 * (app.js, img/…, #anchors) resolve exactly as they do in the theme itself.
 */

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

  // Name of the shopper's cart: the store's own domain when it is open there, so the cart page finds the same cart.
  const cart = /^[a-z0-9.-]{1,200}$/i.test(url.searchParams.get("cart") || "") ? url.searchParams.get("cart") : slug;

  // The shopper's language and currency, already settled by the page around this one.
  const seen = new URLSearchParams(["lang", "market"].flatMap((k) => (/^[a-z0-9-]{1,40}$/i.test(url.searchParams.get(k) || "") ? [[k, url.searchParams.get(k)]] : [])));

  let bootstrap;
  try {
    const res = await fetch(`${internalApiUrl()}/api/v1/public/store/${encodeURIComponent(slug)}/bootstrap?${seen}`, {
      cache: "no-store",
      signal: request.signal,
    });
    if (res.status === 404) return errorPage(404, "This store was not found.");
    if (!res.ok) return errorPage(502, "The store is unavailable right now. Please try again shortly.");
    bootstrap = await res.json();
  } catch {
    return errorPage(502, "The store is unavailable right now. Please try again shortly.");
  }

  // Texts of the theme that the merchant kept as they are, but translated.
  const language = bootstrap.store?.language;
  const phrases = language?.phrases || {};
  if (Object.keys(phrases).length) {
    const slots = await fetch(new URL("/theme-runtime/theme-slots.json", url.origin), { signal: request.signal })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
    const own = bootstrap.store.themeContent?.texts || {};
    const texts = Object.fromEntries((slots[theme.id]?.texts || []).filter((s) => phrases[s.default] && !own[s.key]).map((s) => [s.key, phrases[s.default]]));
    bootstrap.store.themeContent = { ...bootstrap.store.themeContent, texts: { ...own, ...texts } };
  }

  let html;
  try {
    const res = await fetch(new URL(`/theme-runtime/${theme.id}/index.html`, url.origin), { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    html = await res.text();
  } catch {
    return errorPage(500, "This theme has not been built yet. Run npm run build:themes.");
  }

  const store = localizeStore(bootstrap.store || {}, makeTranslator(language));
  if (language) html = html.replace(/<html\b[^>]*>/i, `<html lang="${language.current}" dir="${language.dir === "rtl" ? "rtl" : "ltr"}">`);
  const preview = url.searchParams.get("preview") === "1";
  const data = { slug, cart, base, store, preview, products: bootstrap.products || [], categories: bootstrap.categories || [], phrases: preview ? null : pagePhrases(language) };
  const design = themeDesign(theme, store.theme?.id === theme.id ? store.theme.colors : null, store.design);
  const head = [
    `<link rel="stylesheet" href="/theme-runtime/mm-sections.css">`,
    `<link id="mm-theme-fonts" rel="stylesheet"${design.fontHref ? ` href="${design.fontHref.replace(/&/g, "&amp;")}"` : ""}>`,
    `<style id="mm-theme-design">${design.css}</style>`,
    `<script>window.__MM_DATA__=${safeJson(data)};</script>`,
    `<script src="/theme-runtime/mm-components.js"></script>`,
    `<script src="/theme-runtime/mm-bridge.js"></script>`,
  ].join("\n");
  const apply = "<script>window.MM&&window.MM.applyContent()</script>\n";
  // End of <head>: the design beats the theme's CSS, and the bridge still runs before the theme's scripts
  // (module scripts are deferred, plain ones sit at the end of <body>). The merchant's content is written into
  // the markup right before the theme's first body script, so the theme animates the final text.
  const headEnd = html.search(/<\/head>/i);
  const body = html.slice(headEnd);
  const at = body.search(/<script[\s>]|<\/body>/i);
  const page = `${html.slice(0, headEnd)}${head}\n${body.slice(0, at)}${apply}${body.slice(at)}`;

  return new Response(page, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // Shown inside the store's home page: Google may read it as part of that page, not as a page of its own.
      "X-Robots-Tag": preview || store.seo?.allowIndexing === false ? "noindex" : "noindex, indexifembedded",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
