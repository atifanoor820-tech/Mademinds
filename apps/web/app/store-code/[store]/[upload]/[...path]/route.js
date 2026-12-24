import { internalApiUrl } from "../../../../../lib/internalApi.js";
import { localizeStore, makeTranslator, pagePhrases } from "../../../../../lib/storeI18n.js";
import { CODE_SANDBOX, withStoreData } from "../../../../../lib/storeCode.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Files of a merchant's uploaded storefront: /store-code/<store id>/<upload id>/<path>. HTML pages get the store's
 * public data. Anyone can upload any script here and it is shown on this site's address, so every response is
 * sandboxed by its own header (not only by the frame around it): the code gets an origin of its own and cannot use the
 * dashboard's session, other stores or saved shopper data.
 */
const UUID = /^[0-9a-f-]{36}$/i;
const HEADERS = {
  "Content-Security-Policy": `sandbox ${CODE_SANDBOX}`,
  "X-Content-Type-Options": "nosniff",
  // Modules, fonts and fetch() from the sandbox count as another origin. These files are public anyway.
  "Access-Control-Allow-Origin": "*",
};
const text = (status, message) => new Response(message, { status, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request, context) {
  const { store, upload, path: parts } = await context.params;
  if (!UUID.test(store) || !UUID.test(upload)) return text(404, "Not found");
  const path = parts
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return "";
      }
    })
    .join("/");
  const api = `${internalApiUrl()}/api/v1/public`;
  const wanted = new URL(request.url).searchParams;
  const seen = new URLSearchParams(["lang", "market"].flatMap((k) => (/^[a-z0-9-]{1,40}$/i.test(wanted.get(k) || "") ? [[k, wanted.get(k)]] : [])));
  const isPage = /\.html?$/i.test(path);

  try {
    const [file, boot] = await Promise.all([
      fetch(`${api}/store-code/${store}/${upload}?path=${encodeURIComponent(path)}`, { cache: "no-store", signal: request.signal }),
      isPage ? fetch(`${api}/store/${store}/bootstrap?${seen}`, { cache: "no-store", signal: request.signal }) : null,
    ]);
    if (!file.ok) return text(file.status === 404 ? 404 : 502, file.status === 404 ? "Not found" : "Unavailable right now");
    const type = file.headers.get("content-type") || "application/octet-stream";
    if (!isPage) {
      return new Response(file.body, { headers: { ...HEADERS, "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
    }
    if (!boot.ok) return text(boot.status === 404 ? 404 : 502, "The store is unavailable right now. Please try again shortly.");
    const { store: info, products = [], categories = [] } = await boot.json();
    // base "": links are store paths such as /cart; the storefront around the frame adds the rest.
    const data = { slug: info.publicSlug || info.slug, base: "", store: localizeStore(info, makeTranslator(info.language)), products, categories, phrases: pagePhrases(info.language) };
    return new Response(withStoreData(await file.text(), data), {
      headers: {
        ...HEADERS,
        "Content-Type": type,
        "Cache-Control": "no-store",
        "X-Robots-Tag": info.seo?.allowIndexing === false ? "noindex" : "noindex, indexifembedded",
      },
    });
  } catch {
    return text(502, "The store is unavailable right now. Please try again shortly.");
  }
}
