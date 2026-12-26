"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Play } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { CATEGORIES, PUBLIC_THEMES as THEMES } from "../landing/themesData";
import ThemeLiveDemo from "../landing/ThemeLiveDemo";
import { ASSETS, CONTENT, fill } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { THEMES_COPY } from "./themesCopy";
import { GrassImage } from "./Grass";
import { Lines, WhatsAppIcon } from "./Brand";
import { pointerShift, prefersReducedMotion } from "./hooks";
import PageShell from "./PageShell";

/** The recorded store. It is only fetched once it comes near, and only plays while on screen. */
function StoreVideo({ id }) {
  const ref = useRef(null);
  useEffect(() => {
    if (prefersReducedMotion() || navigator.connection?.saveData) return undefined;
    const video = ref.current;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          video.pause();
          return;
        }
        if (!video.src) video.src = `/home/demos/${id}.webm`;
        // Refused in low-power mode; the poster stays.
        video.play().catch(() => {});
      },
      { rootMargin: "200px" }
    );
    io.observe(video);
    return () => io.disconnect();
  }, [id]);
  return <video ref={ref} poster={`/home/demos/${id}-poster.webp`} muted loop playsInline preload="none" />;
}

function ThemeRow({ theme, c, like, hidden, onOpen }) {
  const words = c.stores[theme.id];
  return (
    <article className="hm-theme rise" hidden={hidden} {...pointerShift}>
      <div className="hm-theme__frames" dir="ltr">
        <GrassImage src={ASSETS.CARD_HILL} className="hm-grass--demo" />
        <button type="button" className="hm-theme__open" aria-label={`${c.live}: ${theme.name}`} onClick={() => onOpen(theme.id)}>
          <span className="hm-laptop">
            <span className="hm-laptop__lid">
              <span className="hm-laptop__bar">
                <i /><i /><i />
                <span>{theme.domain}</span>
              </span>
              <span className="hm-demo__screen">
                <StoreVideo id={theme.id} />
              </span>
            </span>
            <span className="hm-laptop__base" />
          </span>
          <span className="hm-phone">
            <i className="hm-phone__speaker" />
            <span className="hm-demo__screen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/home/demos/${theme.id}-mobile.webp`} alt="" loading="lazy" decoding="async" />
            </span>
          </span>
          <span className="hm-theme__play">
            <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
            {c.live}
          </span>
        </button>
      </div>
      <div className="hm-theme__text">
        <p className="hm-theme__kind">
          {c.categories[theme.category]}
          {theme.premium ? <b>{c.premium}</b> : null}
        </p>
        <h2>{theme.name}</h2>
        <p>{words.text}</p>
        <ul>
          {words.points.map((point) => (
            <li key={point}>
              <Check size={13} strokeWidth={2.8} aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
        <div className="hm-theme__colours" role="img" aria-label={`${c.colours}: ${theme.swatches.join(", ")}`}>
          {theme.swatches.map((colour) => <i key={colour} style={{ background: colour }} />)}
        </div>
        <div className="hm-theme__actions">
          <button type="button" className="hm-btn" onClick={() => onOpen(theme.id)}>
            <Play size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
            {c.live}
          </button>
          <a href={whatsappLink(fill(like.message, { name: theme.name }))} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn--line">
            <WhatsAppIcon />
            {like.cta}
          </a>
        </div>
      </div>
    </article>
  );
}

function Themes({ t, c, like }) {
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(null);
  const active = THEMES.find((theme) => theme.id === open);
  const close = useCallback(() => setOpen(null), []);

  // Links from other pages open a store straight away: /themes?demo=holey
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("demo");
    if (THEMES.some((theme) => theme.id === id)) setOpen(id);
  }, []);

  // While a store is open the page behind it does not scroll, and the focus goes back to where it was afterwards.
  useEffect(() => {
    if (!open) return undefined;
    const root = document.documentElement;
    const before = document.activeElement;
    root.style.overflowY = "hidden";
    document.querySelector(".thl-demo__close")?.focus();
    return () => {
      root.style.overflowY = "";
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <section id="stage" className="hm-tphero" aria-labelledby="themes-title" {...pointerShift}>
        <p className="hm-badge">
          <span><Play size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" /></span>
          {fill(c.count, { n: THEMES.length })}
        </p>
        <h1 id="themes-title"><Lines lines={c.title} /></h1>
        <p className="hm-tphero__sub">{c.sub}</p>
        <div className="hm-demo__tabs" role="group" aria-label={c.filter}>
          {CATEGORIES.filter(({ key }) => key === "all" || THEMES.some((theme) => theme.category === key)).map(({ key }) => (
            <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}>
              {c.categories[key]}
              <small>{key === "all" ? THEMES.length : THEMES.filter((theme) => theme.category === key).length}</small>
            </button>
          ))}
        </div>
        <GrassImage src={ASSETS.HILLS_STILL} className="hm-grass--tphero" />
      </section>

      <div className="hm-section hm-demos hm-themelist">
        {THEMES.map((theme) => (
          <ThemeRow key={theme.id} theme={theme} c={c} like={like} hidden={category !== "all" && theme.category !== category} onOpen={setOpen} />
        ))}
      </div>

      <section className="hm-final" aria-labelledby="own-title" {...pointerShift}>
        <div className="hm-final__copy">
          <h2 id="own-title" className="rise">{c.ownTitle}</h2>
          <p className="rise">{c.ownText}</p>
          <div className="hm-final__actions rise">
            <Link href="/start" className="hm-btn hm-btn--white">{c.ownCta}</Link>
            <Link href="/#demos" className="hm-btn hm-btn--clear">{c.transform}</Link>
            {CONTENT.WHATSAPP_URL ? (
              <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hm-textlink">
                <WhatsAppIcon />
                {t.askWhatsapp}
              </a>
            ) : null}
          </div>
        </div>
        <GrassImage src={ASSETS.HILLS_STILL} className="hm-grass--final" />
      </section>

      {active ? (
        <ThemeLiveDemo
          theme={active}
          onClose={close}
          useLabel={c.use}
          words={{ ...c.demo, title: fill(c.demo.title, { name: active.name }), category: c.categories[active.category] }}
        />
      ) : null}
    </>
  );
}

export default function ThemesPage() {
  return <PageShell home="/">{({ t, lang }) => <Themes t={t} c={THEMES_COPY[lang]} like={PITCH[lang].like} />}</PageShell>;
}
