"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Globe } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { ASSETS } from "./homeContent";
import { EXISTING as E, STACKS } from "./existingSiteCopy";
import { AGENT_COPY } from "./agentCopy";
import { GrassImage } from "./Grass";
import { Lines, WhatsAppIcon } from "./Brand";
import { pointerShift } from "./hooks";
import { CopyBlock } from "./AgentButton";
import { Block, DevNav, Table } from "./DevelopersPage";
import PageShell from "./PageShell";

const { failed } = AGENT_COPY.en;

function SampleCard({ label, name, price, old, live }) {
  return (
    <figure className="hm-swap__side" data-live={live || undefined}>
      <figcaption>{label}</figcaption>
      <div className="hm-swap__card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {live ? <img src={ASSETS.DEMO_PRODUCT} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true" />}
        <b>{name}</b>
        <p>
          {price} {old ? <s>{old}</s> : null}
        </p>
      </div>
    </figure>
  );
}

function Idea() {
  const { sample } = E.idea;
  return (
    <>
      <div className="hm-swap">
        <SampleCard label={E.idea.before} name={sample.name} price={sample.price} />
        <ArrowRight size={22} aria-hidden="true" />
        <SampleCard label={E.idea.after} name={sample.live} price={sample.livePrice} old={sample.old} live />
      </div>
      <Table label="Where each value comes from" head={E.idea.head}>
        {E.idea.fields.map(([what, field]) => (
          <tr key={field}>
            <td>{what}</td>
            <td><code>{field}</code></td>
          </tr>
        ))}
      </Table>
      <p>{E.idea.note}</p>
    </>
  );
}

function Steps() {
  const [stackId, setStackId] = useState(STACKS[0].id);
  const stack = STACKS.find((s) => s.id === stackId);
  return (
    <>
      <div className="hm-ways hm-stacks" role="group" aria-label="What your website is made with">
        {STACKS.map((s) => (
          <button key={s.id} type="button" aria-pressed={s.id === stackId} onClick={() => setStackId(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <ol className="hm-devsteps hm-codesteps">
        {E.steps.items.map((step) => {
          const code = stack.code[step.id];
          return (
            <li key={step.id}>
              <h3>{step.name}</h3>
              <p>{step.text}</p>
              {code.before ? (
                <>
                  <h4>{E.steps.before}</h4>
                  <pre className="hm-codebefore" tabIndex={0}>{code.before}</pre>
                  <h4>{E.steps.after}</h4>
                </>
              ) : null}
              <CopyBlock key={stackId} text={code.after} failed={failed} />
            </li>
          );
        })}
      </ol>
    </>
  );
}

const CheckList = ({ items }) => (
  <ul className="hm-devchecks">
    {items.map((item) => (
      <li key={item}>
        <Check size={16} strokeWidth={2.4} aria-hidden="true" />
        {item}
      </li>
    ))}
  </ul>
);

/** /developers/existing-website. In English like the other developer pages, so it stays left to right in Arabic. */
export default function ExistingSitePage() {
  return (
    <PageShell home="/">
      {() => (
        <div lang="en" dir="ltr">
          <section id="stage" className="hm-tphero hm-devhero" aria-labelledby="ex-title" {...pointerShift}>
            <p className="hm-badge">
              <span><Globe size={13} strokeWidth={2} aria-hidden="true" /></span>
              {E.badge}
            </p>
            <h1 id="ex-title"><Lines lines={E.title} /></h1>
            <p className="hm-tphero__sub">{E.sub}</p>
            <div className="hm-devhero__actions">
              <a href="#agent" className="hm-btn">{E.sections[1].label}</a>
              <a href="#steps" className="hm-btn hm-btn--line">{E.sections[2].label}</a>
            </div>
            <GrassImage src={ASSETS.HILLS_STILL} className="hm-grass--tphero" />
          </section>

          <div className="hm-section hm-dev">
            <DevNav sections={E.sections} />
            <div className="hm-dev__body">
              <Block id="idea" title={E.idea.title} text={E.idea.text}>
                <Idea />
              </Block>
              <Block id="agent" title={E.agent.title} text={E.agent.text}>
                <CopyBlock text={E.agent.message} failed={failed} />
                <p>{E.agent.note}</p>
              </Block>
              <Block id="steps" title={E.steps.title} text={E.steps.text}>
                <Steps />
              </Block>
              <Block id="test" title={E.test.title}>
                <CheckList items={E.test.items} />
              </Block>
              <Block id="live" title={E.live.title}>
                <CheckList items={E.live.items} />
                <p>{E.live.stuck}</p>
                <div className="hm-devhelp">
                  <a href={whatsappLink("Hello MadeMinds, I need help connecting my website to my store.\nMy website: ")} target="_blank" rel="noopener noreferrer" className="hm-btn">
                    <WhatsAppIcon />
                    {E.live.help}
                  </a>
                  <Link href="/developers#api" className="hm-btn hm-btn--line">{E.live.all}</Link>
                </div>
              </Block>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
