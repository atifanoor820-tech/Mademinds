"use client";

import Icon from "./Icon";
import { CountUp } from "./motion";
import { useLang } from "@/i18n";

/* "From stories to numbers" — stat cards */
export default function TrustBar() {
  const { t } = useLang();
  const s = t.trust.stats;
  const cards = [
    { icon: "store", value: <CountUp to={12480} prefix="+" />, label: s[1] },
    { icon: "chart", value: <CountUp to={84} prefix="+$" suffix="M" />, label: s[0] },
    { icon: "globe", value: <CountUp to={7} />, label: t.global.stats[1] },
    { icon: "users", value: "24/7", label: s[3] },
  ];
  return (
    <section className="section zstats" aria-label={t.z.statsTitle}>
      <div className="container">
        <div className="section__head" data-reveal>
          <h2>{t.z.statsTitle}</h2>
          <p className="lead">{t.z.statsLead}</p>
        </div>
        <div className="zstats__grid">
          {cards.map((c, i) => (
            <div className="zstat" key={i} data-reveal style={{ "--i": i }}>
              <Icon name={c.icon} size={28} />
              <strong dir="ltr">{c.value}</strong>
              <span>{c.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
