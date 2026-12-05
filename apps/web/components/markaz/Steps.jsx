"use client";

import { useRef } from "react";
import Icon from "./Icon";
import { steps } from "./data";
import { useScrollProgress } from "./motion";
import { useLang } from "@/i18n";

export default function Steps() {
  const { t } = useLang();
  const ref = useRef(null);
  const p = useScrollProgress(ref, { start: 0.8, end: 0.55 });

  return (
    <section className="section" id="how">
      <div className="container">
        <div className="section__head" data-reveal>
          <p className="eyebrow">{t.steps.eyebrow}</p>
          <h2>{t.steps.title}</h2>
          <p className="lead">{t.steps.lead}</p>
        </div>

        <div role="list" className="steps" ref={ref} style={{ "--prog": p }}>
          <div className="steps__rail" aria-hidden="true">
            <span className="steps__fill" />
          </div>
          {steps.map((s, i) => {
            const active = p >= i / steps.length + 0.02;
            const copy = t.steps.items[i];
            return (
              <div role="listitem" key={s.icon} className={`step ${active ? "is-active" : ""}`} data-reveal style={{ "--i": i }}>
                <span className="step__node">
                  <span className="step__num">{String(i + 1).padStart(2, "0")}</span>
                </span>
                <div className="step__card">
                  <span className="step__icon">
                    <Icon name={s.icon} />
                  </span>
                  <h3>{copy.title}</h3>
                  <p>{copy.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
