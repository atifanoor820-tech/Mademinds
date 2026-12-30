"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { PITCH } from "./pitchCopy";
import { BUDDY } from "./buddyCopy";
import Mascot, { Say } from "./Mascot";
import { prefersReducedMotion } from "./hooks";

const STAY = 6500; // ms on each step while nobody has picked one

function Screen({ s }) {
  return (
    <div className="hm-screen">
      <small dir="auto">{s.label}</small>
      {s.title ? (
        <div className="hm-screen__note">
          <b>{s.title}</b>
          <p>{s.body}</p>
          <ul>{s.chips.map((chip) => <li key={chip}>{chip}</li>)}</ul>
        </div>
      ) : null}
      {s.list ? (
        <ul className="hm-screen__list" data-done={s.done || undefined}>
          {s.list.map((item, i) => (
            <li key={item} style={{ "--i": i }}>
              <i><Check size={12} strokeWidth={3} aria-hidden="true" /></i>
              {item}
              {s.done ? null : <span />}
            </li>
          ))}
        </ul>
      ) : null}
      {s.chat ? <div className="hm-screen__chat">{s.chat.map((line) => <p key={line}>{line}</p>)}</div> : null}
    </div>
  );
}

export default function HowItWorks({ lang }) {
  const c = PITCH[lang].steps;
  const b = BUDDY[lang];
  const last = c.items.length - 1;
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stopped = useRef(false);
  const ref = useRef(null);
  const tabs = useRef([]);

  // The steps play on their own while the panel is on screen, until someone picks a step.
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const io = new IntersectionObserver(([entry]) => setPlaying(entry.isIntersecting && !stopped.current), { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return undefined;
    const id = setTimeout(() => setActive((v) => (v + 1) % (last + 1)), STAY);
    return () => clearTimeout(id);
  }, [playing, active, last]);

  const stop = () => {
    stopped.current = true;
    setPlaying(false);
  };
  const pick = (i) => {
    stop();
    setActive(i);
  };
  const onKey = (event) => {
    const rtl = lang === "ar" ? -1 : 1;
    const step = { ArrowRight: rtl, ArrowLeft: -rtl }[event.key];
    const next = event.key === "Home" ? 0 : event.key === "End" ? last : step ? (active + step + last + 1) % (last + 1) : -1;
    if (next < 0) return;
    event.preventDefault();
    pick(next);
    tabs.current[next].focus();
  };

  return (
    <section id="how-it-works" className="hm-flow" aria-labelledby="how-title">
      <div className="hm-section">
        <div className="hm-head rise">
          <h2 id="how-title">{c.title}</h2>
          <p>{c.note}</p>
        </div>
        <div ref={ref} className="hm-flow__panel rise" onPointerEnter={(e) => e.pointerType === "mouse" && setPlaying(false)} onPointerLeave={(e) => e.pointerType === "mouse" && setPlaying(!stopped.current && !prefersReducedMotion())} onFocus={stop}>
          <div className="hm-flow__line" aria-hidden="true"><i style={{ width: `${((active + 1) / (last + 1)) * 100}%` }} /></div>
          <div className="hm-flow__tabs" role="tablist" aria-labelledby="how-title" onKeyDown={onKey}>
            {c.items.map((item, i) => (
              <button
                key={item.name}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`step-tab-${i}`}
                aria-controls={`step-${i}`}
                aria-selected={i === active}
                tabIndex={i === active ? 0 : -1}
                onClick={() => pick(i)}
              >
                <b>0{i + 1}</b>
                <span>{item.name}</span>
              </button>
            ))}
          </div>
          {/* All steps share one grid cell, so the panel keeps the height of the tallest. */}
          <div className="hm-flow__steps">
            {c.items.map((item, i) => (
              <div key={item.name} id={`step-${i}`} role="tabpanel" aria-labelledby={`step-tab-${i}`} data-on={i === active || undefined}>
                <div className="hm-flow__text">
                  <small>{b.step} 0{i + 1} · {item.day}</small>
                  <h3>{item.name}</h3>
                  <p>{item.body}</p>
                  <div className="hm-flow__bud">
                    <Mascot small mood={i > 1 ? "happy" : "open"} wave={i === 2} />
                    <Say side="start">{b.stepSay[i]}</Say>
                  </div>
                </div>
                <div className="hm-flow__view">
                  <em>{b.example}</em>
                  <Screen s={b.steps[i]} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
