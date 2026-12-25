"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Layers, Leaf, Play, Shirt } from "lucide-react";
import { ASSETS } from "./homeContent";
import { GrassCanvas } from "./Grass";
import StoreBuilder from "./StoreBuilder";
import { Lines } from "./Brand";

const LIVE_THEMES = [
  { id: "bustaniya", name: "Bustaniya", glyph: <Leaf strokeWidth={2.2} /> },
  { id: "holey", name: "Holey", glyph: <i className="hm-ring" /> },
  { id: "nikey", name: "Nikey", glyph: <Shirt strokeWidth={2.2} /> },
];

function Marquee({ caption }) {
  const logos = ASSETS.CLIENT_LOGOS;
  // The strip is two equal halves, so moving it by half its width loops without a jump.
  const groups = logos.length ? 2 : 8;
  return (
    <div className="hm-marquee">
      {logos.length ? null : <p>{caption}</p>}
      <div className="hm-marquee__window" dir="ltr">
        <div className="hm-marquee__track">
          {Array.from({ length: groups }, (_, g) => (
            <ul key={g} aria-hidden={g > 0 || undefined}>
              {logos.length
                ? logos.map((logo) => (
                    <li key={logo.name}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={logo.src} alt={logo.name} />
                    </li>
                  ))
                : LIVE_THEMES.map((theme) => (
                    <li key={theme.id}>
                      <Link href={`/themes?demo=${theme.id}`} tabIndex={g ? -1 : undefined} prefetch={false}>
                        {theme.glyph}
                        {theme.name}
                      </Link>
                    </li>
                  ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HeroSection({ t }) {
  const heroRef = useRef(null);

  // Everything that keeps moving on its own starts after the entrance.
  useEffect(() => {
    const id = setTimeout(() => heroRef.current?.setAttribute("data-live", ""), 1200);
    return () => clearTimeout(id);
  }, []);

  return (
    <section ref={heroRef} id="stage" className="hm-hero" aria-labelledby="hero-title">
      <div className="hm-hero__copy">
        <p className="hm-badge">
          <span>
            <Layers size={13} strokeWidth={2} aria-hidden="true" />
          </span>
          {t.hero.badge}
        </p>
        <h1 id="hero-title">
          <Lines lines={t.hero.title} />
        </h1>
        <p className="hm-hero__sub">{t.hero.sub}</p>
        <div className="hm-hero__actions">
          <Link href="/start" className="hm-btn">
            {t.cta}
          </Link>
          <a href="#themes" className="hm-textlink">
            <Play size={13} strokeWidth={2} aria-hidden="true" />
            {t.hero.themes}
          </a>
        </div>
      </div>

      <StoreBuilder heroRef={heroRef} />
      <GrassCanvas heroRef={heroRef} />
      <Marquee caption={t.hero.liveThemes} />
    </section>
  );
}
