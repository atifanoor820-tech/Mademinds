"use client";

import "../../app/themes-landing.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Monitor, Play, Smartphone, X } from "lucide-react";
import LandingShell from "./LandingShell";
import ThemeLaptop3D from "./ThemeLaptop3D";
import { Reveal } from "./LandingSections";
import { THEMES, CATEGORIES, CAT_LABEL } from "./themesData";


/* Interactive live store inside a laptop (desktop) or phone frame. */
function LiveDemo({ theme, onClose }) {
  // Phones open straight into the phone frame; a scaled-down laptop is unreadable there.
  const [device, setDevice] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop",
  );
  const boxRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || device !== "desktop") return undefined;
    const ro = new ResizeObserver(() => setScale(Math.min(1, box.clientWidth / 1440)));
    ro.observe(box);
    return () => ro.disconnect();
  }, [device]);

  useEffect(() => setLoaded(false), [device, theme.id]);

  const frame = (
    <iframe
      key={`${theme.id}-${device}`}
      src={theme.url}
      title={`${theme.name} live demo`}
      onLoad={() => setLoaded(true)}
      className="thl-demo__iframe"
      style={device === "desktop" ? { width: 1440, height: 930, transform: `scale(${scale})` } : { width: 390, height: 800 }}
    />
  );

  return (
    <div className="thl-demo" role="dialog" aria-modal="true" aria-label={`${theme.name} live demo`} onClick={onClose}>
      <div className="thl-demo__bar" onClick={(e) => e.stopPropagation()}>
        <div className="thl-demo__title">
          <b>{theme.name}</b>
          <span>{CAT_LABEL[theme.category]}</span>
        </div>
        <div className="thl-seg" role="group" aria-label="Preview device">
          <button type="button" aria-pressed={device === "desktop"} className={device === "desktop" ? "is-active" : ""} onClick={() => setDevice("desktop")}>
            <Monitor size={14} /> Desktop
          </button>
          <button type="button" aria-pressed={device === "mobile"} className={device === "mobile" ? "is-active" : ""} onClick={() => setDevice("mobile")}>
            <Smartphone size={14} /> Mobile
          </button>
        </div>
        <div className="thl-demo__actions">
          <a className="thl-btn thl-btn--ghost thl-hide-sm" href={theme.url} target="_blank" rel="noreferrer">
            Open in new tab <ArrowUpRight size={14} />
          </a>
          <Link href="/start" className="thl-btn thl-btn--accent">
            Use this theme
          </Link>
          <button type="button" className="thl-demo__close" aria-label="Close demo" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="thl-demo__stage" onClick={(e) => e.stopPropagation()}>
        {device === "desktop" ? (
          <div className="thl-mac">
            <div className="thl-mac__lid">
              <span className="thl-mac__cam" />
              <div ref={boxRef} className="thl-mac__screen" style={{ height: 930 * scale }}>
                {!loaded && <div className="thl-demo__loading">Loading live store…</div>}
                {frame}
              </div>
            </div>
            <div className="thl-mac__base">
              <span />
            </div>
          </div>
        ) : (
          <div className="thl-phone">
            <span className="thl-phone__island" />
            <div className="thl-phone__screen">
              {!loaded && <div className="thl-demo__loading">Loading live store…</div>}
              {frame}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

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
