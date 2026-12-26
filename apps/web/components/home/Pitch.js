"use client";

import Link from "next/link";
import { CalendarCheck, Check, Handshake, KeyRound, MonitorPlay, SearchX, ShieldCheck } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { Lines, Tag } from "./Brand";
import { PITCH } from "./pitchCopy";

/** Three everyday problems of a shop that is not online. */
export function Problem({ lang }) {
  const c = PITCH[lang].problem;
  return (
    <section id="problem" className="hm-section hm-problem" aria-labelledby="problem-title">
      <Tag icon={SearchX}>{c.tag}</Tag>
      <div className="hm-split rise">
        <h2 id="problem-title">
          <Lines lines={c.title} />
        </h2>
        <p>{c.lead}</p>
      </div>
      <ul className="hm-problem__list">
        {c.items.map((item, i) => (
          <li key={item.title} className="rise" style={{ "--d": i }}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What MadeMinds does and what is left for the owner. */
export function WhoDoesWhat({ lang }) {
  const c = PITCH[lang].work;
  return (
    <section id="work" className="hm-section hm-work" aria-labelledby="work-title">
      <Tag icon={Handshake}>{c.tag}</Tag>
      <div className="hm-split rise">
        <h2 id="work-title">{c.title}</h2>
        <p>{c.lead}</p>
      </div>
      <div className="hm-work__sides rise">
        {[[c.us, c.usItems], [c.you, c.youItems]].map(([title, items]) => (
          <div key={title}>
            <h3>{title}</h3>
            <ul>
              {items.map((item) => (
                <li key={item}>
                  <Check size={17} strokeWidth={2.4} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

const PROMISE_ICONS = [MonitorPlay, CalendarCheck, KeyRound];

/** The guarantee, right under the prices. The same terms as /pricing and /refund-policy. */
export function Guarantee({ lang }) {
  const c = PITCH[lang].guarantee;
  return (
    <div className="hm-guarantee rise">
      <h3>
        <ShieldCheck size={22} strokeWidth={1.7} aria-hidden="true" />
        {c.title}
      </h3>
      <ul>
        {c.items.map((item, i) => {
          const Mark = PROMISE_ICONS[i];
          return (
            <li key={item.title}>
              <Mark size={24} strokeWidth={1.8} aria-hidden="true" />
              <b>{item.title}</b>
              {item.body}
            </li>
          );
        })}
      </ul>
      <p>
        {c.small} <Link href="/refund-policy">{c.link}</Link>
      </p>
    </div>
  );
}

/** Said plainly instead of numbers we do not have yet. */
export function Honest({ lang, cta }) {
  const c = PITCH[lang].honest;
  return (
    <section id="about-us" className="hm-section hm-honest" aria-labelledby="honest-title">
      <h2 id="honest-title" className="rise">{c.title}</h2>
      <div className="rise">
        <p>{c.body}</p>
        <p className="hm-honest__regions">{c.regions}</p>
        <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn--line">{cta}</a>
      </div>
    </section>
  );
}
