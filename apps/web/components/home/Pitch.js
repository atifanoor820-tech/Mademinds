"use client";

import Link from "next/link";
import { CalendarCheck, Check, KeyRound, MonitorPlay, Search, ShieldCheck, Sparkles, Store } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { Lines } from "./Brand";
import { BUDDY } from "./buddyCopy";
import Mascot, { Say } from "./Mascot";
import { PITCH } from "./pitchCopy";

function ProblemView({ kind, p }) {
  if (kind === 0) {
    return (
      <div className="hm-miss__search">
        <p><Search size={14} strokeWidth={2.2} />{p.search}</p>
        {p.others.map((name) => <span key={name}><i /><b>{name}</b></span>)}
        <span data-you=""><i /><b>{p.you}</b><em>{p.missing}</em></span>
      </div>
    );
  }
  if (kind === 1) {
    return <ul className="hm-miss__asks">{p.asks.map((ask) => <li key={ask}><i>?</i>{ask}</li>)}</ul>;
  }
  return <div className="hm-miss__chat">{p.chat.map((line) => <p key={line}>{line}</p>)}</div>;
}

/** Three everyday problems of a shop that is not online. */
export function Problem({ lang }) {
  const c = PITCH[lang].problem;
  const b = BUDDY[lang];
  return (
    <section id="problem" className="hm-section" aria-labelledby="problem-title">
      <div className="hm-miss__top rise">
        <div className="hm-head hm-head--start">
          <h2 id="problem-title">
            <Lines lines={c.title} />
          </h2>
          <p>{c.lead}</p>
        </div>
        <div className="hm-miss__bud" aria-hidden="true">
          <Say>{b.problemSay}</Say>
          <Mascot small />
        </div>
      </div>
      <ul className="hm-miss">
        {c.items.map((item, i) => (
          <li key={item.title} className="rise" style={{ "--d": i }}>
            <div className="hm-miss__view" aria-hidden="true">
              <ProblemView kind={i} p={b.problem} />
            </div>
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
    <section id="work" className="hm-section" aria-labelledby="work-title">
      <div className="hm-duo rise">
        <h2 id="work-title">{c.title}</h2>
        <p>{c.lead}</p>
        <div>
          {[[c.us, c.usItems, Sparkles], [c.you, c.youItems, Store]].map(([title, items, Mark]) => (
            <div key={title}>
              <i><Mark size={18} strokeWidth={1.8} aria-hidden="true" /></i>
              <h3>{title}</h3>
              <ul>
                {items.map((item) => (
                  <li key={item}>
                    <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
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
