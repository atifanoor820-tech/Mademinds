"use client";

import { useState } from "react";
import Icon from "./Icon";
import { useLang } from "@/i18n";
import { SITE_INFO } from "@/lib/siteInfo";
import { PITCH } from "../home/pitchCopy";

export default function Faq() {
  const { t, lang } = useLang();
  const f0 = t.faq;
  const [open, setOpen] = useState(0);

  return (
    <section className="section section--tint" id="faq">
      <div className="container">
        <div className="section__head" data-reveal>
          <p className="eyebrow">{f0.eyebrow}</p>
          <h2>{f0.title}</h2>
        </div>
      </div>
      <div className="container faq">
        <div className="faq__intro" data-reveal="left">
          <a href={`mailto:${SITE_INFO.contact.email}`} className="help-card">
            <span className="help-card__icon">
              <Icon name="mail" />
            </span>
            <span>
              <strong>{f0.help}</strong>
              <em>{SITE_INFO.contact.email}</em>
            </span>
            <Icon name="arrowRight" size={18} />
          </a>
        </div>

        <div className="accordion">
          {(PITCH[lang] || PITCH.en).faq.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={i} className={`acc ${isOpen ? "is-open" : ""}`} data-reveal style={{ "--i": i }}>
                <h3>
                  <button
                    id={`faq-q-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${i}`}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                  >
                    <span>{f.q}</span>
                    <span className="acc__icon">
                      <Icon name="plus" size={18} />
                    </span>
                  </button>
                </h3>
                <div className="acc__panel" id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`}>
                  <div className="acc__inner">
                    <p>{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
