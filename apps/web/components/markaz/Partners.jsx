"use client";

import { siteIcon } from "./BrandIcon";
import { useLang } from "@/i18n";

/* Organisations Nexthorne (Pvt) Ltd is registered with (not partner programmes). Logos load from each organisation's own site icon.
   For sharper artwork, put official files in /public/partners/ and set `logo`. */
const PARTNERS = [
  { short: "PSEB", name: "Pakistan Software Export Board", site: "pseb.org.pk", logo: null },
  { short: "FCCI", name: "Faisalabad Chamber of Commerce & Industry", site: "fcci.com.pk", logo: null },
];

const TITLE = {
  en: "Registered with",
  es: "Registrados en",
  ar: "مسجّلون لدى",
  ur: "رجسٹرڈ",
  hi: "पंजीकृत",
};

export default function Partners() {
  const { lang } = useLang();
  return (
    <section className="partners" aria-label={TITLE[lang]}>
      <div className="container">
        <div className="partners__inner" data-reveal>
          <p className="partners__title">{TITLE[lang]}</p>
          <ul className="partners__list" dir="ltr">
            {PARTNERS.map((p) => (
              <li key={p.short} className="partner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.logo || siteIcon(p.site)} alt={`${p.name} logo`} className="partner__icon" width="48" height="48" />
                <span className="partner__text">
                  <b>{p.short}</b>
                  <span>{p.name}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
