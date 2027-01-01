"use client";

import Icon from "./Icon";
import { useLang } from "@/i18n";
import { PITCH } from "../home/pitchCopy";

const ICONS = ["megaphone", "layout", "box"];

/** The three reasons to choose MadeMinds, first on /features. */
export default function Pillars() {
  const { lang } = useLang();
  const c = (PITCH[lang] || PITCH.en).pillars;
  return (
    <section className="section about mm-pillars">
      <div className="container">
        <h2 className="about__vtitle" data-reveal>{c.title}</h2>
        <div className="about__values">
          {c.items.map((item, i) => (
            <div className="about__value" key={item.title} data-reveal style={{ "--i": i }}>
              <span className="about__vicon"><Icon name={ICONS[i]} size={22} /></span>
              <h3>{item.title.replace("1–2", "1\u2060–\u20602")}</h3>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
