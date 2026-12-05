"use client";

import Link from "next/link";
import Icon from "./Icon";
import { useLang } from "@/i18n";

const ICONS = ["users", "tag", "globe"];

/* "The MadeMinds difference" — three columns + CTA */
export default function Difference() {
  const { t } = useLang();
  const v = t.pages.about.values;
  return (
    <section className="section zdiff">
      <div className="container">
        <div className="section__head" data-reveal>
          <h2>{t.z.diffTitle}</h2>
        </div>
        <div className="zdiff__grid">
          {v.map((x, i) => (
            <div className="zdiff__item" key={x.t} data-reveal style={{ "--i": i }}>
              <Icon name={ICONS[i]} size={26} />
              <h3>{x.t}</h3>
              <p>{x.d}</p>
            </div>
          ))}
        </div>
        <div className="zdiff__cta" data-reveal>
          <Link href="/start" className="btn btn--primary btn--lg">
            {t.hero.ctaPrimary}
          </Link>
        </div>
      </div>
    </section>
  );
}
