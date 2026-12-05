"use client";

import Icon from "./Icon";
import { features } from "./data";
import { useLang } from "@/i18n";

export default function Features() {
  const { t } = useLang();
  const f = t.features;
  return (
    <section className="section" id="features">
      <div className="container">
        <div className="section__head" data-reveal>
          <p className="eyebrow">{f.eyebrow}</p>
          <h2>{f.title}</h2>
          <p className="lead">{f.lead}</p>
        </div>
        <div className="features">
          {features.map((x, i) => (
            <article className="feature" key={x.icon} data-reveal style={{ "--i": i % 4 }}>
              <span className="feature__icon">
                <Icon name={x.icon} size={24} />
              </span>
              <h3>{f.items[i].title}</h3>
              <p>{f.items[i].body}</p>
              <span className="feature__corner" aria-hidden="true">
                <Icon name="arrowUpRight" size={16} />
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
