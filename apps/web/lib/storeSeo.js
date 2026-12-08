import { internalApiUrl } from "./internalApi.js";
import { getRealProductImages, isSampleProduct, resolveRealAssetUrl } from "./brandHelpers.js";
import { pageSettings } from "./storePages.js";
import { storeTitle } from "./storeTitle.js";

/*
 * What search engines and link previews read about a store (server side only). The rest of the site is noindex
 * (app/layout.js); store pages switch it back on here, unless the merchant turned it off in Online store → SEO.
 */
const NO_INDEX = { index: false, follow: false };
const INDEX = { index: true, follow: true, "max-image-preview": "large" };

/** Public API data of a store: an object, null when it does not exist, undefined when the API did not answer. */
async function read(slug, path) {
  try {
    const res = await fetch(`${internalApiUrl()}/api/v1/public/store/${encodeURIComponent(decode(slug))}/${path}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(12000),
    });
    if (res.status === 404 || res.status === 400) return null;
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  }
}
export function decode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return String(value);
  }
}
const pick = (json, key) => (json ? json[key] || null : json);
const itemPath = (kind, handle) => `${kind}/${encodeURIComponent(decode(handle))}`;

export const getSeo = async (slug) => pick(await read(slug, "seo"), "seo");
export const getProduct = async (slug, handle) => {
  const json = await read(slug, itemPath("product", handle));
  if (!json) return json;
  return json.product && !isSampleProduct(json.product) ? { ...json.product, showReviews: pageSettings(json.store, "product").showReviews } : null;
};
export const getCollection = async (slug, handle) => pick(await read(slug, itemPath("collections", handle)), "collection");
export const getPage = async (slug, handle) => pick(await read(slug, itemPath("pages", handle)), "page");
export const getPost = async (slug, handle) => pick(await read(slug, itemPath("blog", handle)), "post");

/** Plain text for a description tag: no markup, cut at a word. */
export function summary(value, max = 160) {
  const text = String(value || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

const absolute = (url, seo) => {
  const real = resolveRealAssetUrl(url);
  if (!real || real.startsWith("data:")) return "";
  try {
    return new URL(real, seo.canonicalBaseUrl).href;
  } catch {
    return "";
  }
};

/** Merchants often paste the whole <meta> tag Google shows them. */
const verificationCode = (raw) => (String(raw || "").match(/content=["']([^"']+)["']/i)?.[1] || String(raw || "")).trim();

/** Defaults for every page of a store. */
export function layoutMetadata(seo) {
  if (!seo) return { title: { absolute: "Online store", template: "%s" }, description: null, robots: seo === null ? NO_INDEX : INDEX };
  const code = verificationCode(seo.googleSiteVerification);
  const icon = absolute(seo.faviconUrl, seo);
  return {
    title: { absolute: storeTitle(seo), template: `%s | ${seo.brandName}` },
    description: summary(seo.homeDescription) || null,
    robots: seo.allowIndexing ? INDEX : NO_INDEX,
    ...(code ? { verification: { google: code } } : {}),
    ...(icon ? { icons: { icon } } : {}),
  };
}

/**
 * One page of a store. `item` is what the page shows: null = it does not exist, so it must stay out of Google;
 * undefined = the API did not answer, so nothing is claimed (a short outage must not remove the page from Google).
 */
export function pageMetadata(seo, item, { path = "", type = "website" } = {}) {
  if (item === null) return { title: "Not found", robots: NO_INDEX };
  if (!seo || !item) return {};
  const title = storeTitle({ ...seo, title: item.title });
  const description = summary(item.description) || summary(seo.homeDescription) || `${item.title || seo.brandName} – ${seo.brandName}`;
  const url = `${seo.canonicalBaseUrl}${path}`;
  const image = [item.image, seo.ogImageUrl, seo.logoUrl].map((u) => absolute(u, seo)).find(Boolean);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type, siteName: seo.brandName, ...(image ? { images: [image] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

/** schema.org data, so Google can show price, stock and stars next to the result. */
export function productJsonLd(seo, product) {
  if (!seo || !product) return null;
  const url = `${seo.canonicalBaseUrl}/products/${encodeURIComponent(product.slug)}`;
  // The variant the page opens with, so the price matches what the shopper sees.
  const variants = product.variants || [];
  const shown = variants.find((v) => v.inStock) || variants[0] || product;
  const price = Number(shown.price ?? product.price ?? 0);
  const rating = product.showReviews && Number(product.rating?.count || 0) > 0 ? product.rating : null;
  const images = getRealProductImages(product).map((u) => absolute(u, seo)).filter(Boolean);
  const description = summary(product.description || product.seoDescription, 5000);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    url,
    ...(images.length ? { image: images.slice(0, 10) } : {}),
    ...(description ? { description } : {}),
    ...(shown.sku || product.sku ? { sku: shown.sku || product.sku } : {}),
    brand: { "@type": "Brand", name: product.brand || seo.brandName },
    ...(price > 0
      ? {
          offers: {
            "@type": "Offer",
            url,
            price: String(price),
            priceCurrency: product.currencyCode,
            availability: `https://schema.org/${Number(shown.availableStock || 0) > 0 ? "InStock" : "OutOfStock"}`,
          },
        }
      : {}),
    ...(rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average, reviewCount: rating.count } } : {}),
  };
}

/** JSON for a <script> tag: text typed by a merchant must never be able to close the tag. */
export const scriptJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

/** robots.txt and sitemap.xml of a store, as built by the API. */
export async function storeFile(slug, file) {
  const type = file.endsWith(".xml") ? "application/xml; charset=utf-8" : "text/plain; charset=utf-8";
  try {
    const res = await fetch(`${internalApiUrl()}/api/v1/public/store/${encodeURIComponent(decode(slug))}/${file}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (res.ok) return new Response(await res.text(), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=3600" } });
    if (res.status === 404 || res.status === 400) return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain" } });
  } catch {
    // fall through: search engines come back later after a 503
  }
  return new Response("Temporarily unavailable\n", { status: 503, headers: { "Content-Type": "text/plain", "Retry-After": "600" } });
}
