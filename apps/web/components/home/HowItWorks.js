"use client";

import { useEffect, useRef } from "react";
import { ASSETS } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { GrassImage } from "./Grass";
import { clamp, pointerShift, prefersReducedMotion } from "./hooks";

const WAVE = "M0 60C120 60 130 20 220 20S360 100 500 100S640 20 760 20S900 96 1040 96S1200 60 1300 60";
const DROP = "M20 0C20 130 60 140 60 250S20 380 20 500S60 640 60 750S20 880 20 1000";

export default function HowItWorks({ lang }) {
  const c = PITCH[lang].steps;
  const gridRef = useRef(null);

  // The connector draws itself as the section scrolls by; each number rises when the line gets to it.
  useEffect(() => {
    const grid = gridRef.current;
    const cols = [...grid.querySelectorAll("li")];
    const set = (drawn) => {
      grid.style.setProperty("--drawn", drawn.toFixed(4));
      cols.forEach((col, i) => drawn > (i + 0.12) / cols.length && col.setAttribute("data-on", ""));
    };
    if (prefersReducedMotion()) {
      set(1);
      return undefined;
    }
    let raf = 0;
    let most = 0;
    const read = () => {
      raf = 0;
      const box = grid.getBoundingClientRect();
      const view = window.innerHeight;
      // A tall (stacked) section is followed all the way down.
      const from = view * 0.85;
      const to = Math.max(view * 0.45, from - box.height);
      const travel = box.height > view * 0.6 ? box.height : from - to;
      most = Math.max(most, clamp((from - box.top) / travel));
      set(most);
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section id="how-it-works" className="hm-how" aria-labelledby="how-title" {...pointerShift}>
      <div className="hm-section">
        <h2 id="how-title" className="rise">{c.title}</h2>
        <p className="hm-how__note rise">{c.note}</p>
        <ol ref={gridRef} className="hm-how__grid">
          {[["wide", "0 0 1300 120", WAVE], ["tall", "0 0 80 1000", DROP]].map(([name, box, d]) => (
            <svg key={name} className={`hm-how__line hm-how__line--${name}`} viewBox={box} preserveAspectRatio="none" aria-hidden="true">
              <mask id={`hm-how-${name}`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="1340" height="1040">
                <path d={d} pathLength="1" className="hm-how__reveal" />
              </mask>
              <path d={d} mask={`url(#hm-how-${name})`} className="hm-how__dash" vectorEffect="non-scaling-stroke" />
            </svg>
          ))}
          {c.items.map((item) => (
            <li key={item.name}>
              <h3>
                <span className="hm-how__num">{item.day}</span>
                {item.name}
              </h3>
              <p>{item.body}</p>
            </li>
          ))}
        </ol>
      </div>
      <GrassImage src={ASSETS.CARD_GRASS} className="hm-grass--strip" />
    </section>
  );
}
