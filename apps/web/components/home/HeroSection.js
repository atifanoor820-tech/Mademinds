"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Check, Leaf, MapPin, Nut, Play } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { ASSETS } from "./homeContent";
import { PITCH } from "./pitchCopy";
import AgentButton from "./AgentButton";
import { GrassCanvas } from "./Grass";
import { Lines, WhatsAppIcon } from "./Brand";

const LIVE_THEMES = [
  { id: "meva", name: "Meva", glyph: <Nut strokeWidth={2.2} /> },
  { id: "bustaniya", name: "Bustaniya", glyph: <Leaf strokeWidth={2.2} /> },
  { id: "holey", name: "Bakery Box", glyph: <i className="hm-ring" /> },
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

export default function HeroSection({ t, lang }) {
  const c = PITCH[lang].hero;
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
            <MapPin size={13} strokeWidth={2} aria-hidden="true" />
          </span>
          {c.badge}
        </p>
        <h1 id="hero-title">
          <Lines lines={c.title} />
        </h1>
        <p className="hm-hero__sub">{c.sub}</p>
        <div className="hm-hero__actions">
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hm-btn">
            <WhatsAppIcon />
            {c.cta}
          </a>
          <AgentButton lang={lang} />
          <a href="#demos" className="hm-textlink">
            <Play size={13} strokeWidth={2} aria-hidden="true" />
            {c.demo}
          </a>
        </div>
        <ul className="hm-hero__promises">
          {c.promises.map((promise) => (
            <li key={promise}>
              <Check size={14} strokeWidth={2.6} aria-hidden="true" />
              {promise}
            </li>
          ))}
        </ul>
      </div>

      <GrassCanvas heroRef={heroRef} />
      <Marquee caption={t.liveDemos} />
    </section>
  );
}
