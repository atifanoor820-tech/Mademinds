"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Code2, KeyRound, Lock, Minus } from "lucide-react";
import FaqList from "@/components/shared/FaqList";
import { ASSETS } from "./homeContent";
import { DEVELOPERS as D } from "./developersCopy";
import { GrassImage } from "./Grass";
import { Lines } from "./Brand";
import { pointerShift } from "./hooks";
import AgentButton, { CopyBlock } from "./AgentButton";
import PageShell from "./PageShell";

export function Block({ id, title, text, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {[].concat(text || []).map((p) => <p key={p}>{p}</p>)}
      {children}
    </section>
  );
}

/** The three ways as tabs: arrow keys move between them. */
function Ways() {
  const { ways } = D.connect;
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const way = ways[active];
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (active + step + ways.length) % ways.length;
    setActive(next);
    listRef.current.children[next].focus();
  };
  return (
    <div className="hm-ways">
      <div ref={listRef} role="tablist" aria-label={D.connect.title} onKeyDown={onKey}>
        {ways.map((item, i) => (
          <button key={item.id} type="button" role="tab" id={`way-${item.id}`} aria-selected={i === active} aria-controls="way-panel" tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>
            {item.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="way-panel" aria-labelledby={`way-${way.id}`}>
        <p>{way.text}</p>
        <CopyBlock key={way.id} text={way.code} failed="Your browser blocked copying. Select the text and copy it by hand." />
        <a href={way.link[0]} className="hm-textlink">
          {way.link[1]}
          <ArrowRight size={14} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

export function Table({ label, head, className = "", children }) {
  return (
    <div className={`hm-devtable ${className}`} tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function DevNav({ sections }) {
  return (
    <nav className="hm-dev__nav" aria-label="On this page">
      <p>On this page</p>
      <ul>
        {sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.label}</a></li>)}
      </ul>
    </nav>
  );
}

function Developers({ lang }) {
  return (
    <>
      <section id="stage" className="hm-tphero hm-devhero" aria-labelledby="dev-title" {...pointerShift}>
        <p className="hm-badge">
          <span><Code2 size={13} strokeWidth={2} aria-hidden="true" /></span>
          {D.badge}
        </p>
        <h1 id="dev-title"><Lines lines={D.title} /></h1>
        <p className="hm-tphero__sub">{D.sub}</p>
        <div className="hm-devhero__actions">
          <AgentButton lang={lang} more={false} className="hm-btn" />
          <Link href="/docs" className="hm-btn hm-btn--line">
            <BookOpen size={15} strokeWidth={1.8} aria-hidden="true" />
            {D.docs}
          </Link>
        </div>
        <GrassImage src={ASSETS.HILLS_STILL} className="hm-grass--tphero" />
      </section>

      <div className="hm-section hm-dev">
        <DevNav sections={D.sections} />

        <div className="hm-dev__body">
          <Block id="what" title={D.what.title} text={D.what.text}>
            <ol className="hm-devflow">
              {D.what.flow.map((item) => (
                <li key={item.name}>
                  <b>{item.name}</b>
                  <span>{item.text}</span>
                </li>
              ))}
            </ol>
          </Block>

          <Block id="how" title={D.how.title}>
            <ol className="hm-devsteps">
              {D.how.steps.map((step) => (
                <li key={step.name}>
                  <h3>{step.name}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </Block>

          <Block id="connect" title={D.connect.title} text={D.connect.text}>
            <Ways />
          </Block>

          <Block id="existing" title={D.existing.title} text={D.existing.text}>
            <div className="hm-devpair">
              {[[D.existing.live, Check], [D.existing.same, Minus]].map(([side, Icon]) => (
                <div key={side.name}>
                  <h3>{side.name}</h3>
                  <ul>
                    {side.items.map((item) => (
                      <li key={item}>
                        <Icon size={15} strokeWidth={2.4} aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <Link href="/developers/existing-website" className="hm-btn hm-dev__cta">
              {D.existing.guide}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Block>

          <Block id="api" title={D.api.title} text={D.api.text}>
            <Table label={D.api.title} head={D.api.head} className="hm-devtable--calls">
              {D.api.rows.map(([what, method, path]) => (
                <tr key={path}>
                  <td>{what}</td>
                  <td><code><b>{method}</b> {path}</code></td>
                </tr>
              ))}
            </Table>
            <Link href="/docs?chapter=products-api#docs" className="hm-textlink">
              {D.api.link}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Block>

          <Block id="checkout" title={D.checkout.title}>
            <ul className="hm-devrules">
              {D.checkout.items.map((item) => <li key={item.name}><b>{item.name}</b> {item.text}</li>)}
            </ul>
          </Block>

          <Block id="keys" title={D.keys.title}>
            <div className="hm-devpair">
              {D.keys.cards.map((card, i) => {
                const Icon = i ? Lock : KeyRound;
                return (
                  <div key={card.key}>
                    <h3><Icon size={17} strokeWidth={1.8} aria-hidden="true" /> {card.name}</h3>
                    <p><code>{card.key}</code> {card.tag}</p>
                    <p>{card.text}</p>
                  </div>
                );
              })}
            </div>
            <p>{D.keys.note}</p>
          </Block>

          <Block id="errors" title={D.errors.title} text={D.errors.text}>
            <Table label={D.errors.title} head={D.errors.head}>
              {D.errors.rows.map((row) => (
                <tr key={row[0]}>{row.map((cell, i) => <td key={cell}>{i ? cell : <code>{cell}</code>}</td>)}</tr>
              ))}
            </Table>
          </Block>

          <Block id="questions" title={D.questions.title}>
            <FaqList id="dev" items={D.questions.items} />
          </Block>
        </div>
      </div>

      <section className="hm-final" aria-labelledby="dev-final" {...pointerShift}>
        <div className="hm-final__copy">
          <h2 id="dev-final">{D.final.title}</h2>
          <p>{D.final.text}</p>
          <div className="hm-final__actions">
            <AgentButton lang={lang} more={false} className="hm-btn hm-btn--white" />
            <Link href="/start" className="hm-btn hm-btn--clear">{D.final.start}</Link>
          </div>
        </div>
        <GrassImage src={ASSETS.HILLS_STILL} className="hm-grass--final" />
      </section>
    </>
  );
}

/** The page is in English, so its text stays left to right when the header and footer are in Arabic. */
export default function DevelopersPage() {
  return <PageShell home="/">{() => <div lang="en" dir="ltr"><Developers lang="en" /></div>}</PageShell>;
}
