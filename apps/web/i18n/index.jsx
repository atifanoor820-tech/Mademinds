"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import en from "./en";
import es from "./es";
import ar from "./ar";
import ur from "./ur";
import hi from "./hi";
import extra from "./extra";

export const LANGS = [
  { code: "en", label: "English", short: "EN", dir: "ltr" },
  { code: "es", label: "Español", short: "ES", dir: "ltr" },
  { code: "ar", label: "العربية", short: "AR", dir: "rtl" },
  { code: "ur", label: "اردو", short: "UR", dir: "rtl" },
  { code: "hi", label: "हिन्दी", short: "HI", dir: "ltr" },
];

import service from "./service";
import compareCopy from "./compare";
import pagesCopy from "./pages";
import zCopy from "./zid";

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const deepMerge = (a, b) => {
  const out = { ...a };
  for (const k of Object.keys(b || {})) out[k] = isObj(a?.[k]) && isObj(b[k]) ? deepMerge(a[k], b[k]) : b[k];
  return out;
};

function build(base, x, s, cmp) {
  const { faqBuild, ctaLead, platform, story3, ...rest } = s;
  let d = deepMerge({ ...base, ...x, nav: { ...base.nav, links: x.navLinks } }, rest);
  const tabs = [platform.tab0, ...d.platform.tabs.slice(1)];
  d.platform = { ...d.platform, title: platform.title, lead: platform.lead, tabs };
  const items = [...d.faq.items];
  items.splice(1, 0, faqBuild);
  d.faq = { ...d.faq, items };
  d.cta = { ...d.cta, lead: ctaLead };
  const stories = [...d.stories.items];
  stories[3] = story3;
  d.stories = { ...d.stories, items: stories };
  d.compare = cmp.compare;
  d.integrations = { ...d.integrations, note: cmp.integrationsNote };
  return d;
}

function withPages(d, p, zz) {
  d.z = zz;
  d.menu = p.menu;
  d.pages = p.pages;
  return d;
}

const DICTS = {
  en: withPages(build(en, extra.en, service.en, compareCopy.en), pagesCopy.en, zCopy.en),
  es: withPages(build(es, extra.es, service.es, compareCopy.es), pagesCopy.es, zCopy.es),
  ar: withPages(build(ar, extra.ar, service.ar, compareCopy.ar), pagesCopy.ar, zCopy.ar),
  ur: withPages(build(ur, extra.ur, service.ur, compareCopy.ur), pagesCopy.ur, zCopy.ur),
  hi: withPages(build(hi, extra.hi, service.hi, compareCopy.hi), pagesCopy.hi, zCopy.hi),
};
const STORAGE_KEY = "mm-lang";

const LangContext = createContext({ lang: "en", t: DICTS.en, dir: "ltr", setLang: () => {} });

/** `lang`: the language chosen in the page's own header, when it has one. */
export function LangProvider({ lang: given, children }) {
  const [own, setLangState] = useState("en");
  const lang = DICTS[given] ? given : own;

  useEffect(() => {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {}
    if (saved && DICTS[saved]) setLangState(saved);
  }, []);

  const meta = LANGS.find((l) => l.code === lang) || LANGS[0];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = meta.dir;
  }, [lang, meta.dir]);

  const setLang = useCallback((code) => {
    if (!DICTS[code]) return;
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {}
  }, []);

  return (
    <LangContext.Provider value={{ lang, t: DICTS[lang], dir: meta.dir, setLang }}>{children}</LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);

/* Renders **bold** segments inside a translated string */
export function Rich({ text }) {
  return text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>));
}

/* Sample storefront copy for the language showcase — always shown in its own language */
export const STORE_SAMPLES = {
  en: {
    cc: "US",
    region: "United States (USD $)",
    regionLabel: "Country / region",
    languageLabel: "Language",
    update: "Update",
    was: "$55.00",
    reviews: "reviews",
    buy: "Buy it now",
    delivery: "Free delivery by Thursday, Dec 4",
    nav: ["New in", "Women", "Men", "Sale"],
    banner: "Summer edit",
    headline: "Linen, cut for long days.",
    product: "Linen kurta",
    desc: "Hand-finished, breathable cotton-linen.",
    size: "Size",
    add: "Add to cart",
    price: "$48.00",
    ship: "Free shipping over $100",
    cart: "Cart",
  },
  es: {
    cc: "ES",
    region: "España (EUR €)",
    regionLabel: "País / región",
    languageLabel: "Idioma",
    update: "Actualizar",
    was: "€50,00",
    reviews: "reseñas",
    buy: "Comprar ya",
    delivery: "Entrega gratis el jueves 4 de dic.",
    nav: ["Novedades", "Mujer", "Hombre", "Rebajas"],
    banner: "Colección de verano",
    headline: "Lino para los días largos.",
    product: "Kurta de lino",
    desc: "Algodón y lino transpirable, acabado a mano.",
    size: "Talla",
    add: "Añadir al carrito",
    price: "€44,00",
    ship: "Envío gratis desde €90",
    cart: "Carrito",
  },
  ar: {
    cc: "SA",
    region: "السعودية (SAR ر.س)",
    regionLabel: "الدولة / المنطقة",
    languageLabel: "اللغة",
    update: "تحديث",
    was: "207 ر.س",
    reviews: "تقييم",
    buy: "اشترِ الآن",
    delivery: "توصيل مجاني يوم الخميس 4 ديسمبر",
    nav: ["وصل حديثًا", "نساء", "رجال", "تخفيضات"],
    banner: "مجموعة الصيف",
    headline: "كتان مصمم للأيام الطويلة.",
    product: "قميص كتان",
    desc: "قطن وكتان يسمح بالتهوية، بلمسات يدوية.",
    size: "المقاس",
    add: "أضف إلى السلة",
    price: "180 ر.س",
    ship: "شحن مجاني للطلبات فوق 375 ر.س",
    cart: "السلة",
  },
  ur: {
    cc: "PK",
    region: "پاکستان (PKR Rs)",
    regionLabel: "ملک / خطہ",
    languageLabel: "زبان",
    update: "اپ ڈیٹ کریں",
    was: "Rs 5,200",
    reviews: "ریویوز",
    buy: "ابھی خریدیں",
    delivery: "جمعرات 4 دسمبر تک مفت ڈیلیوری",
    nav: ["نئی آمد", "خواتین", "مرد", "سیل"],
    banner: "سمر کلیکشن",
    headline: "لمبے دنوں کے لیے لینن۔",
    product: "لینن کرتا",
    desc: "ہاتھ سے تیار، ہوادار کاٹن لینن۔",
    size: "سائز",
    add: "کارٹ میں شامل کریں",
    price: "Rs 4,500",
    ship: "Rs 10,000 سے زائد پر مفت شپنگ",
    cart: "کارٹ",
  },
  hi: {
    cc: "IN",
    region: "भारत (INR ₹)",
    regionLabel: "देश / क्षेत्र",
    languageLabel: "भाषा",
    update: "अपडेट करें",
    was: "₹4,599",
    reviews: "रिव्यू",
    buy: "अभी ख़रीदें",
    delivery: "गुरुवार 4 दिसंबर तक मुफ़्त डिलीवरी",
    nav: ["नया", "महिलाएँ", "पुरुष", "सेल"],
    banner: "समर कलेक्शन",
    headline: "लंबे दिनों के लिए लिनन।",
    product: "लिनन कुर्ता",
    desc: "हाथ से तैयार, हवादार कॉटन-लिनन।",
    size: "साइज़",
    add: "कार्ट में डालें",
    price: "₹3,999",
    ship: "₹5,000 से ऊपर मुफ़्त शिपिंग",
    cart: "कार्ट",
  },
};
