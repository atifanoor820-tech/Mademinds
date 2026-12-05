"use client";

import { useLang } from "@/i18n";

const ROW_ONE = [
  { name: "Noor & Thread", tag: "Apparel · Lahore" },
  { name: "VOLT SUPPLY", tag: "Electronics · Dubai" },
  { name: "Glow Theory", tag: "Skincare · London" },
  { name: "QASR", tag: "Luxury Home · Riyadh" },
  { name: "Spice Route", tag: "Gourmet · Karachi" },
  { name: "Atelier Seven", tag: "Fashion · Toronto" },
];

const ROW_TWO = [
  { name: "ROASTERY 54", tag: "Coffee · Sydney" },
  { name: "Pixel Pantry", tag: "Digital · Austin" },
  { name: "Zaytun Studio", tag: "Ceramics · Amman" },
  { name: "Kora Active", tag: "Athleisure · Manchester" },
  { name: "Marjan Atelier", tag: "Jewelry · Islamabad" },
  { name: "Saffron & Co.", tag: "Botanicals · Abu Dhabi" },
];

export default function LogosMarquee() {
  const { t } = useLang();

  return (
    <section className="mmLogos4" aria-label={t.trust?.title || "Trusted brands"}>
      <div className="container">
        <div className="mmLogos4__head">
          <span className="mmLogos4__eyebrow">Trusted worldwide</span>
          <p className="mmLogos4__sub">
            {t.trust?.title || "Powering independent commerce brands across 7 global markets"}
          </p>
        </div>
      </div>

      <div className="mmLogos4__railWrap" dir="ltr">
        <div className="mmLogos4__track">
          {[...ROW_ONE, ...ROW_ONE].map((item, idx) => (
            <div className="mmLogos4__item" key={`r1-${idx}`}>
              <strong>{item.name}</strong>
              <span>{item.tag}</span>
            </div>
          ))}
        </div>
        <div className="mmLogos4__track isReverse">
          {[...ROW_TWO, ...ROW_TWO].map((item, idx) => (
            <div className="mmLogos4__item" key={`r2-${idx}`}>
              <strong>{item.name}</strong>
              <span>{item.tag}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
