/*
 * Ad pixels of a storefront. Each event is reported twice with one id: by the pixel in the browser and, through the
 * API, by the server (Meta and TikTok drop the double). Purchases are sent by the server from the saved order; the
 * browser adds its own copy on the thank-you or payment page. With the consent banner on, nothing loads before "yes".
 *
 * The same events also tell the store itself how far shoppers get (visit, product, cart, checkout). That needs no pixel
 * and leaves nothing in the browser; without consent it goes out without the visitor id.
 */
import { visitorId } from "./storeVisitor.js";

const GOOGLE = { PageView: "page_view", ViewContent: "view_item", Search: "search", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase" };
const TIKTOK = { Purchase: "CompletePayment" };

export const hasPixels = (p) => Boolean(p && (p.metaPixelId || p.analyticsMeasurementId || p.googleAdsId || p.tiktokPixelId));

const consentKey = (slug) => `mm-consent:${slug}`;
export function readConsent(slug) {
  try {
    return window.localStorage.getItem(consentKey(slug)) || "";
  } catch {
    return "";
  }
}
export function saveConsent(slug, value) {
  try {
    window.localStorage.setItem(consentKey(slug), value);
  } catch {
    // storage unavailable: asked again on the next page
  }
}

let live = null; // { slug, pixels, currency }
let waiting = []; // events from before the store was known or consent was given

function script(src) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}
/* eslint-disable */
function loadMeta(id) {
  if (window.fbq) return;
  const n = (window.fbq = function () {
    n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
  });
  window._fbq = window._fbq || n;
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  script("https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("init", id);
}
function loadGoogle(ids) {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`);
  window.gtag("js", new Date());
  for (const id of ids) window.gtag("config", id, { send_page_view: false });
}
function loadTikTok(id) {
  if (window.ttq) return;
  window.TiktokAnalyticsObject = "ttq";
  const ttq = (window.ttq = []);
  ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
  ttq.setAndDefer = (o, m) => {
    o[m] = function () {
      o.push([m].concat(Array.prototype.slice.call(arguments, 0)));
    };
  };
  for (const m of ttq.methods) ttq.setAndDefer(ttq, m);
  ttq.instance = (i) => {
    const e = ttq._i[i] || [];
    for (const m of ttq.methods) ttq.setAndDefer(e, m);
    return e;
  };
  const url = "https://analytics.tiktok.com/i18n/pixel/events.js";
  ttq._i = { [id]: [] };
  ttq._i[id]._u = url;
  ttq._t = { [id]: +new Date() };
  ttq._o = { [id]: {} };
  script(`${url}?sdkid=${encodeURIComponent(id)}&lib=ttq`);
}
/* eslint-enable */

// --------------------------------------------------------------------------- the store's own count
const STEPS = { PageView: "visit", ViewContent: "product", AddToCart: "cart", InitiateCheckout: "checkout" };
let shop = null; // { slug, pixels }
let early = []; // steps from before the store was known
const counted = new Set();

function countStep(name, contents = []) {
  const step = STEPS[name];
  if (!step) return;
  if (!shop) {
    if (early.length < 20) early.push([name, contents]);
    return;
  }
  const productIds = step === "visit" ? [] : [...new Set(contents.map((c) => c.id))].slice(0, 50);
  // The server counts a visitor once a day per step, so sending it again would change nothing.
  const key = [shop.slug, new Date().toISOString().slice(0, 10), step, ...productIds].join("|");
  if (counted.has(key)) return;
  counted.add(key);
  const known = !shop.pixels?.consentBanner || readConsent(shop.slug) === "yes";
  fetch(`/api/v1/public/store/${encodeURIComponent(shop.slug)}/visit`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step, productIds, ...(known ? { visitorId: visitorId() } : {}) }),
  }).catch(() => {});
}

/** Called on every store page; counts the visit and sends what came before the store was known. */
export function startCounting(slug, pixels) {
  if (typeof window === "undefined" || window.parent !== window) return;
  shop = { slug, pixels };
  countStep("PageView");
  const steps = early;
  early = [];
  for (const [name, contents] of steps) countStep(name, contents);
}

const cookie = (name) => document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) || "";
/** Click and browser ids of the ad platforms, so the server can match the shopper to an ad. */
export function trackingContext() {
  if (typeof document === "undefined") return {};
  const query = new URLSearchParams(window.location.search);
  const kept = (param, key) => {
    try {
      if (query.get(param)) window.sessionStorage.setItem(key, `${query.get(param)}|${Date.now()}`);
      return (window.sessionStorage.getItem(key) || "").split("|");
    } catch {
      return [query.get(param) || "", String(Date.now())];
    }
  };
  const [fbclid, at] = kept("fbclid", "mm-fbclid");
  const [ttclid] = kept("ttclid", "mm-ttclid");
  const gaSession = live?.pixels.analyticsMeasurementId ? cookie(`_ga_${live.pixels.analyticsMeasurementId.slice(2)}`) : "";
  const out = {
    fbp: cookie("_fbp"),
    fbc: cookie("_fbc") || (fbclid ? `fb.1.${at}.${fbclid}` : ""),
    ttp: cookie("_ttp"),
    ttclid,
    gaClientId: cookie("_ga").split(".").slice(-2).join("."),
    gaSessionId: gaSession.split(".")[2]?.replace(/^s(\d+).*/, "$1") || "",
    url: window.location.href.slice(0, 500),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}

/** Lines or products as the pixels want them. */
export const contentsOf = (lines) =>
  (lines || []).map((l) => ({ id: String(l.productId || l.id), title: String(l.title || "").slice(0, 200), quantity: Number(l.quantity || 1), priceMinor: Math.max(0, Math.round(Number(l.priceMinor || 0))) }));

/** What each platform is told about one event. Kept apart from sending it, so it can be tested. */
export function pixelCalls(pixels, name, { id, valueMinor = 0, currency = "", contents = [], search = "", orderNumber = "" }) {
  const value = Math.round(valueMinor) / 100;
  const major = (minor) => Math.round(minor) / 100;
  const money = currency ? { value, currency } : {};
  const calls = [];
  if (pixels.metaPixelId) {
    const data = name === "PageView" ? {} : { ...money, ...(contents.length ? { content_type: "product", content_ids: contents.map((c) => c.id), contents: contents.map((c) => ({ id: c.id, quantity: c.quantity })) } : {}), ...(search ? { search_string: search } : {}) };
    calls.push(["fbq", "track", name, data, { eventID: id }]);
  }
  if (pixels.analyticsMeasurementId || pixels.googleAdsId) {
    const items = contents.map((c) => ({ item_id: c.id, item_name: c.title, quantity: c.quantity, price: major(c.priceMinor) }));
    if (pixels.analyticsMeasurementId || name !== "Purchase") {
      calls.push(["gtag", "event", GOOGLE[name], { ...(name === "PageView" ? {} : { ...money, items }), ...(search ? { search_term: search } : {}), ...(orderNumber ? { transaction_id: orderNumber } : {}) }]);
    }
    if (name === "Purchase" && pixels.googleAdsId && pixels.googleAdsLabel) {
      calls.push(["gtag", "event", "conversion", { send_to: `${pixels.googleAdsId}/${pixels.googleAdsLabel}`, ...money, transaction_id: orderNumber }]);
    }
  }
  if (pixels.tiktokPixelId) {
    if (name === "PageView") calls.push(["ttq", "page"]);
    else calls.push(["ttq", "track", TIKTOK[name] || name, { ...money, contents: contents.map((c) => ({ content_id: c.id, content_type: "product", content_name: c.title, quantity: c.quantity, price: major(c.priceMinor) })), ...(search ? { query: search } : {}) }, { event_id: id }]);
  }
  return calls;
}

function send(name, event) {
  for (const [api, method, ...args] of pixelCalls(live.pixels, name, event)) {
    if (api === "fbq") window.fbq(method, ...args);
    else if (api === "gtag") window.gtag(method, ...args);
    else window.ttq[method](...args);
  }
  if (name === "Purchase") return; // the server reports the saved order itself
  const { id, valueMinor = 0, currency, contents = [], search } = event;
  fetch(`/api/v1/public/store/${encodeURIComponent(live.slug)}/events`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, id, valueMinor: Math.round(valueMinor), ...(currency ? { currencyCode: currency } : {}), contents, ...(search ? { search } : {}), consent: true, context: trackingContext() }),
  }).catch(() => {});
}

/** Loads the store's pixels. Called again when the shopper accepts the banner. */
export function startTracking(slug, pixels, currency) {
  if (typeof window === "undefined" || !hasPixels(pixels) || (pixels.consentBanner && readConsent(slug) !== "yes")) return;
  if (!live) {
    if (pixels.metaPixelId) loadMeta(pixels.metaPixelId);
    const google = [pixels.analyticsMeasurementId, pixels.googleAdsId].filter(Boolean);
    if (google.length) loadGoogle(google);
    if (pixels.tiktokPixelId) loadTikTok(pixels.tiktokPixelId);
  }
  live = { slug, pixels, currency };
  const events = waiting;
  waiting = [];
  for (const [name, event] of events) send(name, { currency, ...event });
}

/** track("AddToCart", { valueMinor, contents }). Kept back until the pixels may run; dropped if they never do. */
export function track(name, event = {}) {
  if (typeof window === "undefined" || window.parent !== window) return; // store editor preview
  countStep(name, event.contents);
  const full = { id: `${name}-${globalThis.crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now()}`, ...event };
  if (live) send(name, { currency: live.currency, ...full });
  else if (waiting.length < 20) waiting.push([name, full]);
}
export const trackAdd = (line, quantity) => track("AddToCart", { valueMinor: Number(line.priceMinor || 0) * quantity, contents: contentsOf([{ ...line, quantity }]) });
