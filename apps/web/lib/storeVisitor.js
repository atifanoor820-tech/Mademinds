/*
 * What the browser remembers about a shopper of one store: chosen language and market, an anonymous visitor id
 * (so an offer test always shows them the same version) and the id of the cart they are filling.
 */
const KEYS = { prefs: "mm-prefs", token: "mm-customer-token", cart: "mm-cart-token" };
function read(key) {
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}
function write(key, value) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // storage unavailable
  }
}
const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`);
/** An id that stays the same; when storage is blocked it lasts until the page is left. */
const memory = {};
function keptId(key) {
  const saved = read(key);
  if (/^[A-Za-z0-9_-]{16,64}$/.test(saved)) return saved;
  memory[key] ||= newId();
  write(key, memory[key]);
  return memory[key];
}

export function readPrefs(slug) {
  try {
    const p = JSON.parse(read(`${KEYS.prefs}:${slug}`) || "{}");
    return { lang: String(p.lang || ""), market: String(p.market || "") };
  } catch {
    return { lang: "", market: "" };
  }
}
export const savePrefs = (slug, patch) => write(`${KEYS.prefs}:${slug}`, JSON.stringify({ ...readPrefs(slug), ...patch }));
export const readCustomerToken = (slug) => read(`${KEYS.token}:${slug}`);
export const saveCustomerToken = (slug, token) => write(`${KEYS.token}:${slug}`, token);
export const visitorId = () => keptId("mm-visitor");
export const cartToken = (slug) => keptId(`${KEYS.cart}:${slug}`);
export const setCartToken = (slug, token) => {
  delete memory[`${KEYS.cart}:${slug}`];
  write(`${KEYS.cart}:${slug}`, token || "");
};

// Country of the visitor as the hosting edge reports it, set by the storefront layout.
let country = "";
export const setVisitorCountry = (code) => {
  country = /^[A-Z]{2}$/.test(code || "") ? code : "";
};
export const visitorCountry = () => country;

/** "market=…&country=…&lang=…" for the public store API. */
export function visitorParams(slug) {
  const { lang, market } = readPrefs(slug);
  return new URLSearchParams(Object.entries({ market, country, lang }).filter(([, v]) => v)).toString();
}

/** GET from the public API of a store, in the shopper's language, currency and (when signed in) price list. */
export function storeGet(slug, path, params) {
  const token = readCustomerToken(slug);
  const query = [visitorParams(slug), params ? new URLSearchParams(params).toString() : ""].filter(Boolean).join("&");
  return fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/${path}${query ? `?${query}` : ""}`, { cache: "no-store", headers: token ? { "X-Customer-Token": token } : {} });
}

/** The first of the browser's languages this store has, when the shopper has not chosen one. */
export function detectedLanguage(slug, language, browser = globalThis.navigator?.languages || []) {
  if (!language?.autoDetect || readPrefs(slug).lang) return "";
  const found = browser.map((l) => String(l).toLowerCase().split("-")[0]).find((l) => (language.options || []).includes(l));
  return found && found !== language.current ? found : "";
}
