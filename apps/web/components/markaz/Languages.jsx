"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { photo } from "./photos";
import Flag from "./Flag";
import { CountryFlag } from "./BrandIcon";
import { LANGS, STORE_SAMPLES, useLang } from "@/i18n";

export default function Languages() {
  const { t } = useLang();
  const l = t.langs;
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => setActive((a) => (a + 1) % LANGS.length), 3200);
    return () => clearInterval(id);
  }, [auto]);

  const cur = LANGS[active];
  const s = STORE_SAMPLES[cur.code];

  return (
    <section className="section langs" id="languages">
      <div className="container">
        <div className="section__head" data-reveal>
          <p className="eyebrow">{l.eyebrow}</p>
          <h2>{l.title}</h2>
          <p className="lead">{l.lead}</p>
        </div>
      </div>
      <div className="container langs__grid">
        <div className="langs__copy">

          <div className="langs__list" role="tablist" aria-label={l.eyebrow} data-reveal style={{ "--i": 1 }}>
            {LANGS.map((x, i) => (
              <button
                key={x.code}
                role="tab"
                aria-selected={i === active}
                className={`langs__item ${i === active ? "is-on" : ""}`}
                onClick={() => {
                  setActive(i);
                  setAuto(false);
                }}
              >
                <Flag code={x.code} size={14} />
                <span className="langs__name" lang={x.code}>
                  {x.label}
                </span>
                {x.dir === "rtl" && <span className="langs__dir">RTL</span>}
                {i === active && auto && <span className="langs__timer" key={active} />}
              </button>
            ))}
          </div>

          <ul className="langs__points" data-reveal style={{ "--i": 2 }}>
            {l.points.map((p) => (
              <li key={p}>
                <Icon name="check" size={16} />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="lstage" data-reveal="right" aria-hidden="true">
          <div className="lphone">
            <div className="lphone__screen" dir={cur.dir} lang={cur.code} key={cur.code}>
              <div className="lphone__status" dir="ltr">
                <b>9:41</b>
                <span className="lphone__island" />
                <span className="lphone__sys">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <div className="lphone__head">
                <Icon name="menu" size={18} />
                <b>Noor &amp; Thread</b>
                <span className="lphone__icons">
                  <Icon name="search" size={17} />
                  <Icon name="cart" size={17} />
                </span>
              </div>
              <div className="lphone__ship">{s.ship}</div>
              <div className="lphone__img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo("kurtaMan", 600, 640)} alt="Man wearing a linen kurta" loading="lazy" decoding="async" />
                <span className="lphone__dots" dir="ltr">
                  <i className="is-on" />
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <div className="lphone__info">
                <p className="lphone__title">{s.product}</p>
                <p className="lphone__price">
                  <b>{s.price}</b>
                  <s>{s.was}</s>
                </p>
                <p className="lphone__rating">
                  <span dir="ltr">
                    {[0, 1, 2, 3, 4].map((k) => (
                      <Icon key={k} name="star" size={11} />
                    ))}
                  </span>
                  318 {s.reviews}
                </p>
                <div className="lphone__sizes" dir="ltr">
                  {["S", "M", "L", "XL"].map((z, i) => (
                    <span key={z} className={i === 1 ? "is-on" : ""}>
                      {z}
                    </span>
                  ))}
                </div>
                <span className="lphone__add">{s.add}</span>
              </div>
            </div>
          </div>

          <div className="lpop" key={`pop-${cur.code}`} dir={cur.dir} lang={cur.code}>
            <div className="lpop__field">
              <span className="lpop__label">{s.regionLabel}</span>
              <span className="lpop__select">
                <CountryFlag cc={s.cc} height={14} />
                <span>{s.region}</span>
                <Icon name="chevronDown" size={14} />
              </span>
            </div>
            <div className="lpop__field">
              <span className="lpop__label">{s.languageLabel}</span>
              <span className="lpop__select">
                <span>{cur.label}</span>
                <Icon name="chevronDown" size={14} />
              </span>
            </div>
            <span className="lpop__btn">{s.update}</span>
          </div>

          {cur.dir === "rtl" && (
            <div className="lrtl" key={`rtl-${cur.code}`}>
              <Icon name="check" size={14} stroke={2.4} />
              {l.points[1]}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
