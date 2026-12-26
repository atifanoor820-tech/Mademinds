"use client";

import Link from "next/link";
import Icon from "./Icon";
import { photo } from "./photos";
import { useLang } from "@/i18n";
import { PITCH } from "../home/pitchCopy";
import { pricingCopy } from "../pricing/pricingCopy";
import CountrySelect from "../pricing/CountrySelect";

const VALUE_ICONS = ["users", "tag", "globe"];

export default function About() {
  const { t, lang } = useLang();
  const honest = (PITCH[lang] || PITCH.en).honest;
  const a = t.pages.about;
  return (
    <section className="section about">
      <div className="container about__story">
        <div className="about__copy" data-reveal>
          <p className="eyebrow">{a.storyTitle}</p>
          {a.story.map((p, i) => (
            <p key={i} className={i === 0 ? "about__lede" : "about__p"}>
              {p}
            </p>
          ))}
        </div>
        <div className="about__photos" data-reveal="right" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo("pottery", 640, 760)} alt="" className="about__ph about__ph--a" loading="lazy" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo("kurtaWoman", 520, 620)} alt="" className="about__ph about__ph--b" loading="lazy" />
        </div>
      </div>

      <div className="container mm-honest" data-reveal>
        <h2>{honest.title}</h2>
        <p>{honest.body}</p>
        <p>{honest.regions}</p>
      </div>

      <div className="container">
        <h2 className="about__vtitle" data-reveal>
          {a.valuesTitle}
        </h2>
        <div className="about__values">
          {a.values.map((v, i) => (
            <div className="about__value" key={v.t} data-reveal style={{ "--i": i }}>
              <span className="about__vicon">
                <Icon name={VALUE_ICONS[i]} size={20} />
              </span>
              <h3>{v.t}</h3>
              <p>{v.d}</p>
              {/* The second value is about prices. */}
              {i === 1 ? <Link href="/pricing" className="mm-benefits__demo">{pricingCopy(lang).seeAll}</Link> : null}
            </div>
          ))}
        </div>
        <CountrySelect lang={lang} className="mm-about__country" />
      </div>
    </section>
  );
}
