"use client";

import Link from "next/link";
import { ArrowRight, Banknote, BellRing, ChartNoAxesColumn, MapPin, RefreshCw, ShoppingCart, Star } from "lucide-react";
import { LANDING_COPY } from "./landingCopy";
import { Reveal } from "./LandingSections";

const AFTER_ICONS = [ShoppingCart, MapPin, BellRing, ChartNoAxesColumn];

function Pin({ n }) {
  return <i className="mm-cro__pin">{n}</i>;
}

/** Example product page. The numbered parts match the notes, and all of them exist in the real store (StoreCro.js). */
function ExampleStore() {
  return (
    <div className="mm-cro__phone" dir="ltr" aria-hidden="true">
      <div className="mm-cro__screen">
        <div className="mm-cro__photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/themes/nikey-card.webp" alt="" width={860} height={354} loading="lazy" decoding="async" />
        </div>
        <div className="mm-cro__product">
          <b className="mm-cro__name">Everyday Runner</b>
          <div className="mm-cro__price">
            <Pin n={1} />
            <strong>$120</strong>
            <s>$160</s>
            <em>Save $40</em>
          </div>
          <div className="mm-cro__stars">
            <Pin n={2} />
            {[0, 1, 2, 3, 4].map((s) => (
              <Star key={s} size={13} fill="currentColor" strokeWidth={0} />
            ))}
            <span>Customer reviews</span>
          </div>
          <div className="mm-cro__sizes">
            <Pin n={3} />
            <span>41</span>
            <span className="is-on">42</span>
            <span>43</span>
            <u>Size chart</u>
          </div>
          <div className="mm-cro__stock">
            <Pin n={4} />
            Only 3 left
          </div>
          <div className="mm-cro__trust">
            <Pin n={5} />
            <span>
              <Banknote size={14} /> Cash on delivery
            </span>
            <span>
              <RefreshCw size={13} /> 7-day exchange
            </span>
          </div>
        </div>
        <div className="mm-cro__bar">
          <Pin n={6} />
          <strong>$120</strong>
          <span>Add to cart</span>
        </div>
      </div>
    </div>
  );
}

function Notes({ items, from }) {
  return (
    <ol className="mm-cro__notes" start={from}>
      {items.map((note, i) => (
        <li key={note.title}>
          <i className="mm-cro__num" aria-hidden="true">
            {from + i}
          </i>
          <h3>{note.title}</h3>
          <p>{note.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** What "CRO-optimized" means, shown on an example product page. Only list features the store really has. */
export default function CroSection({ copy = LANDING_COPY.en }) {
  const c = copy.cro;

  return (
    <section id="cro" aria-labelledby="cro-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-section-head mm-section-head--split">
          <Reveal>
            <h2 id="cro-title" className="mm-h2">
              {c.title}
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mm-lead">{c.lead}</p>
          </Reveal>
        </div>

        <Reveal delay={0.08}>
          <div className="mm-cro__stage">
            <ExampleStore />
            <Notes items={c.notes.slice(0, 3)} from={1} />
            <Notes items={c.notes.slice(3)} from={4} />
          </div>
        </Reveal>

        <Reveal>
          <div className="mm-cro__after">
            <h3 className="mm-cro__after-title">{c.afterTitle}</h3>
            <ul>
              {c.after.map((item, i) => {
                const Icon = AFTER_ICONS[i];
                return (
                  <li key={item.title}>
                    <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
                    <h4>{item.title}</h4>
                    <p>{item.body}</p>
                  </li>
                );
              })}
            </ul>
            <div className="mm-cro__foot">
              <p>{c.promise}</p>
              <Link href="/start" className="mm-hero-cta">
                {copy.hero.cta}
                <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
