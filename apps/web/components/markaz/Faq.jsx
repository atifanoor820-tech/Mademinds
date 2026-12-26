"use client";

import Icon from "./Icon";
import { useLang } from "@/i18n";
import { SITE_INFO } from "@/lib/siteInfo";
import FaqList from "../shared/FaqList";
import { PITCH } from "../home/pitchCopy";

/** All the questions. The home page shows the first few and links here. */
export default function Faq() {
  const { t, lang } = useLang();
  const f0 = t.faq;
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
        <FaqList id="faq" items={(PITCH[lang] || PITCH.en).faq} />
      </div>
    </section>
  );
}
