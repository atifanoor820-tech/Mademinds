"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { PALETTE, DEFAULT_THEME, applyTheme, savedTheme } from "./theme";
import { useLang } from "@/i18n";

export const THEME_COPY = {
  en: {
    eyebrow: "Your brand colours",
    title: "Built in your colours, not ours.",
    lead: "Every store we build uses your brand palette. Try it — pick a colour and this whole page re-themes instantly.",
    current: "Current colour",
    reset: "Reset to default",
    sample: ["Add to cart", "Sale", "Free delivery"],
    names: {
      terracotta: "Terracotta", crimson: "Crimson", rose: "Rose", magenta: "Magenta", plum: "Plum",
      indigo: "Indigo", royal: "Royal blue", ocean: "Ocean", teal: "Teal", emerald: "Emerald",
      olive: "Olive", mustard: "Mustard", amber: "Amber", cocoa: "Cocoa", charcoal: "Charcoal",
    },
  },
  es: {
    eyebrow: "Los colores de tu marca",
    title: "Hecha con tus colores, no los nuestros.",
    lead: "Cada tienda que construimos usa la paleta de tu marca. Pruébalo: elige un color y toda esta página cambia al instante.",
    current: "Color actual",
    reset: "Restablecer",
    sample: ["Añadir al carrito", "Oferta", "Envío gratis"],
    names: {
      terracotta: "Terracota", crimson: "Carmesí", rose: "Rosa", magenta: "Magenta", plum: "Ciruela",
      indigo: "Índigo", royal: "Azul real", ocean: "Océano", teal: "Verde azulado", emerald: "Esmeralda",
      olive: "Oliva", mustard: "Mostaza", amber: "Ámbar", cocoa: "Cacao", charcoal: "Carbón",
    },
  },
  ar: {
    eyebrow: "ألوان علامتك",
    title: "متجرك بألوانك، لا بألواننا.",
    lead: "كل متجر نبنيه يستخدم ألوان علامتك التجارية. جرّب الآن — اختر لونًا وستتغير هذه الصفحة كلها فورًا.",
    current: "اللون الحالي",
    reset: "العودة للافتراضي",
    sample: ["أضف إلى السلة", "تخفيض", "توصيل مجاني"],
    names: {
      terracotta: "تيراكوتا", crimson: "قرمزي", rose: "وردي", magenta: "أرجواني", plum: "برقوقي",
      indigo: "نيلي", royal: "أزرق ملكي", ocean: "أزرق محيطي", teal: "فيروزي", emerald: "زمردي",
      olive: "زيتوني", mustard: "خردلي", amber: "كهرماني", cocoa: "كاكاو", charcoal: "فحمي",
    },
  },
  ur: {
    eyebrow: "آپ کے برانڈ کے رنگ",
    title: "آپ کے رنگوں میں بنا، ہمارے نہیں۔",
    lead: "ہم ہر اسٹور آپ کے برانڈ کے رنگوں میں بناتے ہیں۔ آزما کر دیکھیں — کوئی رنگ چنیں اور یہ پورا صفحہ فوراً بدل جائے گا۔",
    current: "موجودہ رنگ",
    reset: "اصل رنگ پر واپس",
    sample: ["کارٹ میں شامل کریں", "سیل", "مفت ڈیلیوری"],
    names: {
      terracotta: "ٹیراکوٹا", crimson: "گہرا سرخ", rose: "گلابی", magenta: "میجنٹا", plum: "جامنی",
      indigo: "نیلگوں", royal: "شاہی نیلا", ocean: "سمندری", teal: "فیروزی", emerald: "زمردی",
      olive: "زیتونی", mustard: "سرسوں", amber: "کہربائی", cocoa: "کوکو", charcoal: "کوئلہ",
    },
  },
  hi: {
    eyebrow: "आपके ब्रांड के रंग",
    title: "आपके रंगों में बना, हमारे नहीं।",
    lead: "हम हर स्टोर आपके ब्रांड के रंगों में बनाते हैं। आज़माकर देखें — कोई रंग चुनें और यह पूरा पेज तुरंत बदल जाएगा।",
    current: "मौजूदा रंग",
    reset: "डिफ़ॉल्ट पर लौटें",
    sample: ["कार्ट में डालें", "सेल", "मुफ़्त डिलीवरी"],
    names: {
      terracotta: "टेराकोटा", crimson: "गहरा लाल", rose: "गुलाबी", magenta: "मैजेंटा", plum: "बैंगनी",
      indigo: "इंडिगो", royal: "रॉयल ब्लू", ocean: "समुद्री", teal: "टील", emerald: "पन्ना",
      olive: "जैतूनी", mustard: "सरसों", amber: "एम्बर", cocoa: "कोको", charcoal: "चारकोल",
    },
  },
};

export default function ThemePicker() {
  const { lang } = useLang();
  const c = THEME_COPY[lang] || THEME_COPY.en;
  const [active, setActive] = useState(DEFAULT_THEME);

  useEffect(() => {
    setActive(savedTheme());
    const onChange = (e) => setActive(e.detail);
    window.addEventListener("mm-theme-change", onChange);
    return () => window.removeEventListener("mm-theme-change", onChange);
  }, []);

  const pick = (key) => setActive(applyTheme(key));
  const cur = PALETTE.find((p) => p.key === active) || PALETTE[0];

  return (
    <section className="section theme-sec" id="colours">
      <div className="container">
        <div className="section__head" data-reveal>
          <p className="eyebrow">{c.eyebrow}</p>
          <h2>{c.title}</h2>
          <p className="lead">{c.lead}</p>
        </div>
      </div>
      <div className="container theme">
        <div className="theme__copy" data-reveal>

          <div className="theme__sample" aria-hidden="true">
            <span className="theme__btn">{c.sample[0]}</span>
            <span className="theme__badge">{c.sample[1]} −20%</span>
            <span className="theme__chip">
              <Icon name="truck" size={14} />
              {c.sample[2]}
            </span>
          </div>
        </div>

        <div className="theme__panel" data-reveal="right">
          <div className="theme__head">
            <span>
              {c.current}: <b>{c.names[cur.key]}</b>
            </span>
            <code dir="ltr">{cur.hex}</code>
          </div>
          <div className="theme__grid" role="radiogroup" aria-label={c.eyebrow}>
            {PALETTE.map((p) => (
              <button
                key={p.key}
                role="radio"
                aria-checked={active === p.key}
                aria-label={c.names[p.key]}
                title={c.names[p.key]}
                className={`swatch ${active === p.key ? "is-on" : ""}`}
                style={{ "--sw": p.hex }}
                onClick={() => pick(p.key)}
              >
                <span className="swatch__dot">{active === p.key && <Icon name="check" size={16} stroke={2.6} />}</span>
                <span className="swatch__name">{c.names[p.key]}</span>
              </button>
            ))}
          </div>
          <button className="theme__reset" onClick={() => pick(DEFAULT_THEME)} disabled={active === DEFAULT_THEME}>
            <Icon name="refresh" size={15} />
            {c.reset}
          </button>
        </div>
      </div>
    </section>
  );
}
