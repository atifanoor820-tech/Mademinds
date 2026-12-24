import { PHRASES } from "./storePhrases.js";

/*
 * Language of the storefront. The API says which language a store is shown in and sends the merchant's own wording
 * (store.language.phrases, keyed by the English or original text). Everything else comes from storePhrases.js.
 */
export const LANGUAGE_NAMES = Object.fromEntries(
  [
    ["en", "English", "English"], ["ur", "Urdu", "اردو"], ["ar", "Arabic", "العربية"], ["hi", "Hindi", "हिन्दी"], ["bn", "Bengali", "বাংলা"],
    ["fa", "Persian", "فارسی"], ["tr", "Turkish", "Türkçe"], ["fr", "French", "Français"], ["de", "German", "Deutsch"], ["es", "Spanish", "Español"],
    ["pt", "Portuguese", "Português"], ["it", "Italian", "Italiano"], ["nl", "Dutch", "Nederlands"], ["ru", "Russian", "Русский"], ["id", "Indonesian", "Bahasa Indonesia"],
    ["ms", "Malay", "Bahasa Melayu"], ["zh", "Chinese", "中文"], ["ja", "Japanese", "日本語"], ["ko", "Korean", "한국어"], ["he", "Hebrew", "עברית"],
  ].map(([code, english, native]) => [code, { english, native }]),
);
export const RTL = new Set(["ar", "ur", "fa", "he"]);
export const STORE_PHRASES = PHRASES.map(([en]) => en);

const COLUMN = { ar: 1, ur: 2 };
// Themes write the same words with other capitals ("Add to Cart"), so built-in words are found regardless of case.
const BUILT_IN = Object.fromEntries(Object.entries(COLUMN).map(([lang, i]) => [lang, new Map(PHRASES.map((p) => [p[0].toLowerCase(), p[i]]))]));
export const hasBuiltIn = (lang) => lang in COLUMN;
export const builtIn = (lang, text) => BUILT_IN[lang]?.get(String(text).toLowerCase()) || "";

/** t("Save {n}%", { n: 10 }) in the given language of a store. */
export function makeTranslator(language) {
  const lang = language?.current || "en";
  const phrases = language?.phrases || {};
  return (text, vars) => {
    if (typeof text !== "string" || !text) return text;
    const key = text.trim();
    const own = Object.hasOwn(phrases, key) ? phrases[key] : "";
    const out = own || builtIn(lang, key) || text;
    return vars ? out.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole)) : out;
  };
}

/** Every text inside a value (settings of a section, a menu…) in the shopper's language. Links and ids stay as they are. */
export function translateAll(value, translate = t) {
  if (typeof value === "string") return translate(value);
  if (Array.isArray(value)) return value.map((v) => translateAll(v, translate));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, /(id|type|href|url|link|image)$/i.test(k) ? v : translateAll(v, translate)]));
  return value;
}

/** The merchant's own texts in the public store profile. Products, categories and pages already come translated. */
export function localizeStore(store, translate = t) {
  if (!store) return store;
  const out = { ...store };
  for (const k of ["hero", "homepageSections", "menu", "announcements", "payment", "shipping"]) if (store[k]) out[k] = translateAll(store[k], translate);
  if (store.branding?.tagline) out.branding = { ...store.branding, tagline: translate(store.branding.tagline) };
  if (store.themeContent?.texts) out.themeContent = { ...store.themeContent, texts: translateAll(store.themeContent.texts, translate) };
  return out;
}

/** Words the theme bridge replaces in a theme's own text, or null when nothing changes. */
export function pagePhrases(language) {
  const lang = language?.current || "en";
  const out = {};
  if (hasBuiltIn(lang)) for (const p of PHRASES) if (!p[0].includes("{")) out[p[0].toLowerCase()] = p[COLUMN[lang]];
  for (const [k, v] of Object.entries(language?.phrases || {})) if (v && !k.includes("{")) out[k.toLowerCase()] = v;
  return Object.keys(out).length ? out : null;
}

// One store is open per page load, and changing the language reloads the page. On the server this is never set.
let current = null;
let translator = makeTranslator(null);
export function setStoreLanguage(language) {
  current = language || null;
  translator = makeTranslator(language);
}
export const t = (text, vars) => translator(text, vars);
export const storeLang = () => current?.current || "en";
export const storeDate = (value) => {
  const lang = storeLang();
  // Arabic and Urdu shoppers read western digits next to the prices.
  return new Date(value).toLocaleDateString(lang === "en" ? undefined : `${lang}-u-nu-latn`, { year: "numeric", month: "short", day: "numeric" });
};
