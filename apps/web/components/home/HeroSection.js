"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Leaf, MapPin, Nut } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { usePricing } from "../../lib/usePricing";
import { ASSETS, fill } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { BUDDY } from "./buddyCopy";
import Mascot, { Say } from "./Mascot";
import { WhatsAppIcon } from "./Brand";

const LIVE_THEMES = [
  { id: "meva", name: "Meva", glyph: <Nut size={17} strokeWidth={2} /> },
  { id: "bustaniya", name: "Bustaniya", glyph: <Leaf size={17} strokeWidth={2} /> },
  { id: "holey", name: "Bakery Box", glyph: <i className="hm-ring" /> },
];

/** Two equal halves, so moving a row by half its width loops without a jump. */
function Row({ children, back }) {
  return (
    <div className="hm-chips" data-back={back || undefined}>
      {[0, 1].map((half) => (
        <ul key={half} aria-hidden={half > 0 || undefined} inert={half > 0}>{children}</ul>
      ))}
    </div>
  );
}

function Strip({ c }) {
  const stores = ASSETS.CLIENT_LOGOS.length
    ? ASSETS.CLIENT_LOGOS.map((logo) => (
        <li key={logo.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo.src} alt={logo.name} />
        </li>
      ))
    : [0, 1].flatMap((n) => LIVE_THEMES.map((theme) => (
        <li key={theme.id + n} aria-hidden={n > 0 || undefined}>
          <Link href={`/themes?demo=${theme.id}`} tabIndex={n ? -1 : undefined} prefetch={false}>
            {theme.glyph}
            {theme.name}
            <small>{c.demo}</small>
          </Link>
        </li>
      )));
  return (
    <div className="hm-strip hm-section">
      <div>
        <h2>{c.title}</h2>
        <p>{c.sub}</p>
      </div>
      <div className="hm-strip__rows" dir="ltr">
        <Row>{stores}</Row>
        <Row back>
          {c.items.map((item) => (
            <li key={item}>
              <span>
                <Check size={15} strokeWidth={2.6} aria-hidden="true" />
                {item}
              </span>
            </li>
          ))}
        </Row>
      </div>
    </div>
  );
}

export default function HeroSection({ lang }) {
  const c = PITCH[lang].hero;
  const b = BUDDY[lang];
  const { quote } = usePricing();
  // The amount and its currency stay on one line.
  const zero = (quote?.zero || "Rs 0").replace(" ", "\u00a0");
  const [said, setSaid] = useState(0);
  const [happy, setHappy] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const sayHi = () => {
    setSaid((n) => (n + 1) % b.hello.length);
    setHappy(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHappy(false), 1800);
  };

  return (
    <>
      <section id="stage" className="hm-hello" aria-labelledby="hero-title">
        <div className="hm-hello__copy">
          <p className="hm-badge">
            <span>
              <MapPin size={13} strokeWidth={2} aria-hidden="true" />
            </span>
            {c.badge}
          </p>
          <h1 id="hero-title">
            <span className="hm-line">{c.title[0]}</span>{" "}
            <span className="hm-line hm-tint">{fill(c.title[1], { zero })}</span>
          </h1>
          <p className="hm-hello__sub">{c.sub}</p>
          <div className="hm-hello__actions">
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hm-btn">
              <WhatsAppIcon />
              {c.cta}
            </a>
            <a href="#how-it-works" className="hm-btn hm-btn--line">
              {b.how}
              <ArrowRight size={15} className="hm-flip" aria-hidden="true" />
            </a>
            <a href={whatsappLink(c.audit.message)} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn--line">{c.audit.cta}</a>
          </div>
          <ul className="hm-hello__promises">
            {c.promises.map((promise) => (
              <li key={promise}>
                <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                {promise}
              </li>
            ))}
          </ul>
        </div>

        <div className="hm-hello__stage">
          <div>
            <Say key={said} aria-live="polite">{b.hello[said]}</Say>
            <button type="button" aria-label={b.hi} onClick={sayHi} data-hop={happy || undefined}>
              <Mascot follow wave mood={happy ? "happy" : "open"} />
            </button>
          </div>
        </div>
      </section>
      <Strip c={b.strip} />
    </>
  );
}
