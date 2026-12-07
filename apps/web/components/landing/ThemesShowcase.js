"use client";

import "../../app/themes-landing.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import LandingShell from "./LandingShell";
import ThemeLaptop3D from "./ThemeLaptop3D";
import { Reveal } from "./LandingSections";
import { THEMES, CATEGORIES, CAT_LABEL } from "./themesData";
import LiveDemo from "./ThemeLiveDemo";


function ThemesContent({ theme, accent }) {
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState(null);
  const list = useMemo(() => (cat === "all" ? THEMES : THEMES.filter((t) => t.category === cat)), [cat]);
  const active = THEMES.find((t) => t.id === open);
  const close = useCallback(() => setOpen(null), []);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("demo");
    if (id && THEMES.some((t) => t.id === id)) setOpen(id);
  }, []);
  const themeKey = `${theme}-${accent}`;

  return (
    <>
      <section className="thl-hero" aria-labelledby="themes-title">
        <div aria-hidden="true" className="thl-hero__glow" />
        <div className="mm-container thl-hero__inner">
          <Reveal>
            <p className="thl-eyebrow">
              <span className="thl-live-dot" /> {THEMES.length} live demo stores
            </p>
            <h1 id="themes-title" className="mm-hero-title thl-hero__title">
              Store themes you can watch run.
            </h1>
            <p className="mm-hero-sub thl-hero__sub">
              Every laptop below is playing a real store built on MadeMinds. Open a live demo to click around, then
              launch yours with your own products and brand.
            </p>
          </Reveal>
          <div className="thl-filters" role="tablist" aria-label="Filter themes">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={cat === c.key}
                className={`thl-chip ${cat === c.key ? "is-active" : ""}`}
                onClick={() => setCat(c.key)}
              >
                {c.label}
                <span>{c.key === "all" ? THEMES.length : THEMES.filter((t) => t.category === c.key).length}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mm-section thl-section">
        <div className="mm-container">
          <div className="thl-grid">
            {list.map((t) => (
              <article key={t.id} className="thl-card">
                <div className="thl-card__stage">
                  <ThemeLaptop3D
                    video={`/themes/${t.id}.webm`}
                    poster={`/themes/${t.id}.jpg`}
                    label={`${t.name} store playing on a laptop`}
                    themeKey={themeKey}
                  />
                  <div className="thl-card__url">
                    <span className="thl-live-dot" /> {t.domain}
                  </div>
                  <button type="button" className="thl-card__play" onClick={() => setOpen(t.id)}>
                    <Play size={13} fill="currentColor" strokeWidth={0} /> Live demo
                  </button>
                </div>
                <div className="thl-card__meta">
                  <div className="thl-card__head">
                    <div>
                      <h2>{t.name}</h2>
                      <span className="thl-card__cat">{CAT_LABEL[t.category]}</span>
                    </div>
                    <div className="thl-swatches" aria-label="Theme colours">
                      {t.swatches.map((c) => (
                        <i key={c} style={{ background: c }} title={c} />
                      ))}
                    </div>
                  </div>
                  <p>{t.blurb}</p>
                  <ul className="thl-tags">
                    {t.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                  <div className="thl-card__actions">
                    <button type="button" className="thl-btn thl-btn--accent" onClick={() => setOpen(t.id)}>
                      <Play size={13} fill="currentColor" strokeWidth={0} /> Live demo
                    </button>
                    <Link href="/start" className="thl-btn thl-btn--ghost">
                      Use this theme <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="thl-cta">
            <div>
              <h3>Want a theme made just for your brand?</h3>
              <p>Tell us what you sell — we design, build and launch a custom store in about 72 hours.</p>
            </div>
            <Link href="/start" className="mm-hero-cta" style={{ marginTop: 0 }}>
              Launch your store <ArrowRight size={16} strokeWidth={1.85} />
            </Link>
          </div>
        </div>
      </section>

      {active && <LiveDemo theme={active} onClose={close} />}
    </>
  );
}

export default function ThemesShowcase() {
  return <LandingShell>{({ theme, accent }) => <ThemesContent theme={theme} accent={accent} />}</LandingShell>;
}
