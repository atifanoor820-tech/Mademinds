"use client";

import Link from "next/link";
import Icon from "./Icon";
import { useLang } from "@/i18n";
import { PITCH } from "../home/pitchCopy";

/* Header for inner pages: breadcrumb, label, title, lead and CTAs. */
export default function PageHero({ page, cta = true }) {
  const { t, lang } = useLang();
  const p = { ...t.pages[page], ...(PITCH[lang] || PITCH.en).heads[page] };
  return (
    <section className="phero">
      <div className="hero__wash" aria-hidden="true" />
      <div className="container phero__inner">
        <nav className="phero__crumbs" aria-label="Breadcrumb">
          <Link href="/">MadeMinds</Link>
          <Icon name="chevronRight" size={13} />
          <span>{p.eyebrow}</span>
        </nav>
        <h1 className="phero__title">{p.title}</h1>
        <p className="phero__lead">{p.lead}</p>
        {cta && (
          <div className="phero__ctas">
            <Link href="/start" className="btn btn--primary btn--lg">
              {(PITCH[lang] || PITCH.en).start.submit}
            </Link>
            {page !== "themes" && (
              <Link href="/themes" className="btn btn--ghost btn--lg">
                {t.hero.ctaSecondary}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
