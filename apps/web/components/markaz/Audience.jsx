"use client";

import { photo } from "./photos";
import { useLang } from "@/i18n";

const PHOTOS = ["kurtaMan", "pottery", "abaya", "uiLaptop"];

/* "Built for every kind of seller" — image on brand panel + title + text */
export default function Audience() {
  const { t } = useLang();
  return (
    <section className="section zaud">
      <div className="container">
        <div className="section__head" data-reveal>
          <h2>{t.z.audienceTitle}</h2>
        </div>
        <div className="zaud__grid">
          {t.z.audience.map((a, i) => (
            <article className="zaud__card" key={a.t} data-reveal style={{ "--i": i }}>
              <div className="zaud__media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo(PHOTOS[i], 600, 460)} alt={a.t} loading="lazy" decoding="async" />
              </div>
              <h3>{a.t}</h3>
              <p>{a.d}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
