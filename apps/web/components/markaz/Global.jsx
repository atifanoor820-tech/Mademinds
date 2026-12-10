"use client";

import { useEffect, useMemo, useState } from "react";
import { siDhl, siFedex, siUps } from "simple-icons";
import BrandIcon, { CountryFlag } from "./BrandIcon";
import Icon from "./Icon";
import { photo } from "./photos";
import { buildDots, project, MAP } from "./worldDots";
import { useLang } from "@/i18n";

const ORIGIN = { lat: 31.5, lon: 74.3 }; // Lahore — where the sample store ships from

const C = {
  DHL: { name: "DHL Express", icon: siDhl },
  FEDEX: { name: "FedEx International", icon: siFedex },
  UPS: { name: "UPS Worldwide", icon: siUps },
  TCS: { name: "TCS Overnight", text: "TCS", color: "#D2232A" },
  LEOPARDS: { name: "Leopards Courier", site: "leopardscourier.com" },
  ARAMEX: { name: "Aramex", site: "aramex.com", via: "d" },
  SMSA: { name: "SMSA Express", site: "smsaexpress.com" },
  ROYAL: { name: "Royal Mail Tracked", site: "royalmail.com" },
  CPOST: { name: "Canada Post Expedited", site: "canadapost-postescanada.ca" },
  AUPOST: { name: "Australia Post Express", site: "auspost.com.au" },
};

/* One customer per market: what they see on the storefront and how it ships. */
const MARKETS = [
  {
    cc: "PK", city: "Karachi", lat: 24.9, lon: 67.0, dir: "rtl", store: "Noor & Thread", was: "Rs 5,200", badge: "-13%", rating: "4.9", reviews: 318, swatches: ["#cfe0c9", "#f1ece2", "#7a8fa6"],
    photo: "kurtaMan", product: "لینن کرتا", price: "Rs 4,500", cta: "ابھی خریدیں",
    customer: "HK",
    ship: [[C.TCS, "Rs 250", "1 day", true], [C.LEOPARDS, "Rs 200", "1–2 days"], [C.DHL, "Rs 1,900", "1–2 days"]],
  },
  {
    cc: "AE", city: "Dubai", lat: 25.2, lon: 55.3, dir: "rtl", store: "Maison Rahal", was: "AED 470", badge: "-10%", rating: "4.8", reviews: 204, swatches: ["#1b1714", "#e9dfd3", "#5a4a3f"],
    photo: "abaya", product: "عباية شيفون", price: "AED 420", cta: "اشترِ الآن",
    customer: "NM",
    ship: [[C.ARAMEX, "AED 25", "1–2 days", true], [C.SMSA, "AED 30", "2–3 days"], [C.DHL, "AED 85", "2–4 days"]],
  },
  {
    cc: "SA", city: "Riyadh", lat: 24.7, lon: 46.7, dir: "rtl", store: "Bayt Dates", was: "SAR 110", badge: "-19%", rating: "4.9", reviews: 389, swatches: null,
    photo: "dates", product: "تمر سكري فاخر", price: "SAR 89", cta: "اشترِ الآن",
    customer: "OS",
    ship: [[C.SMSA, "SAR 25", "1–2 days", true], [C.ARAMEX, "SAR 28", "1–3 days"], [C.DHL, "SAR 95", "3–5 days"]],
  },
  {
    cc: "GB", city: "London", lat: 51.5, lon: -0.1, dir: "ltr", store: "Clay & Kiln", was: null, badge: "New", rating: "4.9", reviews: 87, swatches: ["#efe9df", "#b9876a", "#3e3a36"],
    photo: "vase", product: "Hand-thrown vase", price: "£38.00", cta: "Buy now",
    customer: "JW",
    ship: [[C.ROYAL, "£4.20", "1–2 days", true], [C.DHL, "£16.90", "2–3 days"], [C.UPS, "£14.50", "2–4 days"]],
  },
  {
    cc: "US", city: "Austin", lat: 30.3, lon: -97.7, dir: "ltr", store: "Volt Supply", was: "$149.00", badge: "-13%", rating: "4.8", reviews: 1204, swatches: ["#1b1714", "#e8e4dc", "#c8582a"],
    photo: "headphones", product: "Studio headphones", price: "$129.00", cta: "Buy now",
    customer: "EC",
    ship: [[C.UPS, "$12.40", "2–3 days", true], [C.FEDEX, "$15.10", "1–2 days"], [C.DHL, "$18.40", "2–4 days"]],
  },
  {
    cc: "CA", city: "Toronto", lat: 43.7, lon: -79.4, dir: "ltr", store: "Weave & Co", was: null, badge: "New", rating: "4.8", reviews: 104, swatches: ["#c9a46a", "#6b5b3e"],
    photo: "tote", product: "Hand-woven tote", price: "CA$64.00", cta: "Buy now",
    customer: "LT",
    ship: [[C.CPOST, "CA$14.50", "3–5 days", true], [C.UPS, "CA$27.40", "4–6 days"], [C.DHL, "CA$32.00", "2–4 days"]],
  },
  {
    cc: "AU", city: "Sydney", lat: -33.9, lon: 151.2, dir: "ltr", store: "Saltbush Studio", was: "A$84.00", badge: "-14%", rating: "4.8", reviews: 163, swatches: null,
    photo: "candles", product: "Soy candle trio", price: "A$72.00", cta: "Buy now",
    customer: "OB",
    ship: [[C.AUPOST, "A$14.95", "1–3 days", true], [C.FEDEX, "A$31.00", "2–4 days"], [C.DHL, "A$38.00", "3–5 days"]],
  },
];

const COPY = {
  en: {
    title: "Sell across borders",
    body: "Customers see your store in their language and currency, pay with methods they trust and get delivery from local couriers. We set it all up for every market you sell to.",
    ship: "Shipping to",
    suggested: "Suggested",
    order: "Order for",
    duties: "Duties & taxes calculated at checkout",
  },
  es: {
    title: "Vende sin fronteras",
    body: "Tus clientes ven tu tienda en su idioma y moneda, pagan con métodos de confianza y reciben sus pedidos con mensajerías locales. Lo configuramos todo para cada mercado.",
    ship: "Envío a",
    suggested: "Recomendado",
    order: "Pedido de",
    duties: "Aranceles e impuestos calculados al pagar",
  },
  ar: {
    title: "بِع عبر الحدود",
    body: "يرى عملاؤك متجرك بلغتهم وعملتهم، ويدفعون بطرق يثقون بها، ويستلمون طلباتهم عبر شركات شحن محلية. نجهّز كل ذلك لكل سوق تبيع فيه.",
    ship: "الشحن إلى",
    suggested: "مقترح",
    order: "طلب بقيمة",
    duties: "تُحسب الرسوم والضرائب عند الدفع",
  },
  ur: {
    title: "سرحدوں کے پار بیچیں",
    body: "گاہک آپ کا اسٹور اپنی زبان اور کرنسی میں دیکھتے ہیں، بھروسے کے طریقوں سے ادائیگی کرتے ہیں اور مقامی کوریئرز سے ڈیلیوری پاتے ہیں۔ ہر مارکیٹ کے لیے یہ سب ہم سیٹ کرتے ہیں۔",
    ship: "شپنگ برائے",
    suggested: "تجویز کردہ",
    order: "آرڈر",
    duties: "ڈیوٹی اور ٹیکس چیک آؤٹ پر شامل",
  },
  hi: {
    title: "सरहदों के पार बेचें",
    body: "ग्राहक आपका स्टोर अपनी भाषा और करेंसी में देखते हैं, भरोसेमंद तरीकों से पेमेंट करते हैं और लोकल कूरियर से डिलीवरी पाते हैं। हर बाज़ार के लिए यह सब हम सेट करते हैं।",
    ship: "शिपिंग",
    suggested: "सुझाया गया",
    order: "ऑर्डर",
    duties: "ड्यूटी और टैक्स चेकआउट पर जुड़ते हैं",
  },
};

const INTERVAL = 3400;

function arcPath(a, b) {
  const [x1, y1] = project(a.lat, a.lon);
  const [x2, y2] = project(b.lat, b.lon);
  const mx = (x1 + x2) / 2;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const my = Math.min(y1, y2) - Math.max(18, dist * 0.28);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function WorldMap({ market }) {
  const [dots, setDots] = useState([]);
  useEffect(() => setDots(buildDots()), []); // built on the client to keep the HTML light

  const [px, py] = project(market.lat, market.lon);
  const [ox, oy] = project(ORIGIN.lat, ORIGIN.lon);
  const near = (lat, lon) => Math.hypot(lat - market.lat, (lon - market.lon) * 0.8) < 7;

  return (
    <svg className="xmap" viewBox={`0 0 ${MAP.W} ${MAP.H}`} aria-hidden="true">
      {dots.map(([lat, lon], i) => {
        const [x, y] = project(lat, lon);
        return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="1.35" className={near(lat, lon) ? "xmap__dot is-hot" : "xmap__dot"} />;
      })}
      {market.cc !== "PK" || market.city !== "Lahore" ? (
        <path key={`arc-${market.cc}`} d={arcPath(ORIGIN, market)} className="xmap__arc" pathLength="1" />
      ) : null}
      <circle cx={ox} cy={oy} r="3" className="xmap__origin" />
      <g key={`pin-${market.cc}`} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
        <circle r="5" className="xmap__ring" />
        <circle r="5" className="xmap__ring xmap__ring--2" />
        <circle r="4" className="xmap__pin" />
      </g>
    </svg>
  );
}

export default function Global() {
  const { lang } = useLang();
  const copy = COPY[lang] || COPY.en;
  const [idx, setIdx] = useState(0);
  const [history, setHistory] = useState([0]);
  const [paused, setPaused] = useState(false);

  const select = (i) => {
    setIdx(i);
    setHistory((h) => [i, ...h.filter((x) => x !== i)].slice(0, 3));
  };

  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => select((idx + 1) % MARKETS.length), INTERVAL);
    return () => clearTimeout(id);
  }, [idx, paused]);

  useEffect(() => {
    const cc = new URLSearchParams(window.location.search).get("market");
    const i = MARKETS.findIndex((x) => x.cc === cc);
    if (i >= 0) {
      select(i);
      setPaused(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const m = MARKETS[idx];
  const stack = useMemo(() => history.map((h) => MARKETS[h]), [history]);

  return (
    <section className="section xb-sec" id="global">
      <div className="container">
        <div className="xb" data-reveal="scale" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <div className="xb__glow" aria-hidden="true" />

          <div className="xb__map" dir="ltr">
            <WorldMap market={m} />
          </div>

          <div className="xb__flags" role="tablist" aria-label={copy.title} dir="ltr">
            <div className="xb__flagtrack" style={{ "--shift": Math.max(0, Math.min(idx - 2, MARKETS.length - 5)) }}>
            {MARKETS.map((x, i) => (
              <button
                key={x.cc}
                role="tab"
                aria-selected={i === idx}
                aria-label={x.city}
                className={`xb__flag ${i === idx ? "is-on" : ""}`}
                onClick={() => select(i)}
              >
                <CountryFlag cc={x.cc} height={20} />
              </button>
            ))}
            </div>
          </div>

          <div className="xb__stack" dir="ltr" aria-hidden="true">
            {stack
              .slice()
              .reverse()
              .map((x) => {
                const pos = stack.indexOf(x);
                return (
                  <div key={x.cc} className={`xcard ${pos === 0 ? "is-front" : ""}`} style={{ "--pos": pos }} dir={x.dir}>
                    <div className="xcard__img">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo(x.photo, 440, 520)} alt={x.product || "Product photo"} decoding="async" />
                      <span className={`xcard__badge ${x.was ? "is-sale" : ""}`}>{x.badge}</span>
                      <span className="xcard__wish">
                        <Icon name="heart" size={14} />
                      </span>
                      <span className="xcard__quick">
                        <Icon name="cart" size={14} />
                        {x.cta}
                      </span>
                    </div>
                    <div className="xcard__body">
                      <p className="xcard__store">{x.store}</p>
                      <p className="xcard__name">{x.product}</p>
                      <p className="xcard__rating" dir="ltr">
                        <Icon name="star" size={12} />
                        {x.rating} <span>({x.reviews.toLocaleString("en-US")})</span>
                      </p>
                      <div className="xcard__foot">
                        <p className="xcard__price">
                          <b>{x.price}</b>
                          {x.was && <s>{x.was}</s>}
                        </p>
                        {x.swatches && (
                          <span className="xcard__swatches">
                            {x.swatches.map((c, si) => (
                              <i key={c} style={{ background: c }} className={si === 0 ? "is-on" : ""} />
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            <div className="xpill" key={`pill-${m.cc}`}>
              <span className="xpill__avatar">{m.customer}</span>
              <span>
                {copy.order} <b>{m.price}</b>
              </span>
            </div>
          </div>

          <div className="xship" key={`ship-${m.cc}`} dir="ltr" aria-hidden="true">
            <div className="xship__head">
              <span>
                {copy.ship} {m.city}
              </span>
              <CountryFlag cc={m.cc} height={13} />
            </div>
            <ul>
              {m.ship.map(([c, price, eta, best]) => (
                <li key={c.name} className={best ? "is-best" : ""}>
                  <BrandIcon icon={c.icon} site={c.site} via={c.via} text={c.text} color={c.color} size={26} label={c.name} />
                  <span className="xship__name">
                    <b>{c.name}</b>
                    <em>{eta}</em>
                  </span>
                  {best && <span className="xship__tag">{copy.suggested}</span>}
                  <span className="xship__price">{price}</span>
                </li>
              ))}
            </ul>
            <p className="xship__foot">{copy.duties}</p>
          </div>

          <div className="xb__copy">
            <h2>{copy.title}</h2>
            <p>{copy.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
