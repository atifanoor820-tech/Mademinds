"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Wallet } from "lucide-react";
import { pricingCopy } from "../pricing/pricingCopy";
import { ASSETS, CONTENT, fill } from "./homeContent";
import { GrassImage } from "./Grass";
import { Tag } from "./Brand";
import { pointerShift } from "./hooks";

const PLANS = ["launch", "growth", "scale"];
const priceOf = (id, yearly) => String(CONTENT[`PRICE_${id.toUpperCase()}_${yearly ? "YEARLY" : "MONTHLY"}`] || "").trim();
/** The existing plan limits: 300 orders on Launch, 1,500 on Growth, no limit on Scale. */
const planFor = (orders) => (orders <= 300 ? "launch" : orders <= 1500 ? "growth" : "scale");

/** Digits that roll to their new value. Screen readers get the plain number. */
function Roll({ value }) {
  return (
    <span className="hm-roll">
      <span className="hm-sr">{value}</span>
      <span aria-hidden="true">
        {[...value].map((char, i) =>
          /\d/.test(char) ? (
            <span key={value.length - i} className="hm-roll__digit">
              <span style={{ transform: `translateY(${-char * 10}%)` }}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <i key={n}>{n}</i>)}
              </span>
            </span>
          ) : (
            <span key={value.length - i}>{char}</span>
          )
        )}
      </span>
    </span>
  );
}

export default function PricingPlans({ t, lang }) {
  const p = t.pricing;
  const plans = pricingCopy(lang);
  const [yearly, setYearly] = useState(false);
  const [orders, setOrders] = useState(600);
  const fits = planFor(orders);
  const amount = fill(p.orders, { n: `${orders.toLocaleString("en-US")}${orders === 3000 ? "+" : ""}` });

  return (
    <section id="pricing" className="hm-pricing" aria-labelledby="pricing-title" {...pointerShift}>
      <GrassImage src={ASSETS.CARD_HILL} className="hm-grass--pricing" />
      <div className="hm-section">
        <Tag icon={Wallet}>{p.tag}</Tag>
        <div className="hm-split rise">
          <h2 id="pricing-title">{p.title}</h2>
          <p>{p.lead}</p>
        </div>

        <div className="hm-pricing__controls rise">
          <div className="hm-billing">
            <button type="button" role="switch" aria-checked={yearly} aria-label={p.billing} onClick={() => setYearly((v) => !v)}>
              <span>{p.monthly}</span>
              <span>{p.yearly}</span>
            </button>
            <p>{CONTENT.YEARLY_NOTE || plans.yearlyBadge}</p>
          </div>
          <div className="hm-orders">
            <label htmlFor="hm-orders">{p.question}</label>
            <input
              id="hm-orders"
              type="range"
              min={0}
              max={3000}
              step={50}
              value={orders}
              style={{ "--fill": `${orders / 30}%` }}
              aria-valuetext={`${amount}. ${fill(p.fits, { plan: plans.plans[fits].name })}`}
              onChange={(event) => setOrders(Number(event.target.value))}
            />
            <output htmlFor="hm-orders">
              {amount} <b>{fill(p.fits, { plan: plans.plans[fits].name })}</b>
            </output>
          </div>
        </div>

        <div className="hm-plans">
          {PLANS.map((id, i) => {
            const plan = plans.plans[id];
            const price = priceOf(id, yearly);
            return (
              <div key={id} className="hm-plans__slot rise" data-plan={id} style={{ "--d": i }}>
                <article className="hm-plan" data-fits={fits === id || undefined}>
                  <header>
                    <h3>{plan.name}</h3>
                    {id === "growth" ? <span>{plans.recommended}</span> : null}
                  </header>
                  <p className="hm-plan__for">{plan.desc}</p>
                  {price ? (
                    <p className="hm-plan__price">
                      <bdi>
                        <small>{CONTENT.CURRENCY_LABEL}</small> <Roll value={price} />
                      </bdi>
                      <span>{p.perMonth}</span>
                    </p>
                  ) : (
                    <p className="hm-plan__price hm-plan__price--ask">
                      <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label={`${p.ask}: ${plan.name}`}>
                        {p.ask}
                      </a>
                    </p>
                  )}
                  {CONTENT.SETUP_FEE ? <p className="hm-plan__setup">{fill(p.setup, { fee: CONTENT.SETUP_FEE })}</p> : null}
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link href={`/start?plan=${id}`} className={`hm-btn ${id === "growth" ? "" : "hm-btn--line"}`}>
                    {p.ctas[id]}
                  </Link>
                </article>
              </div>
            );
          })}
        </div>
        <div className="hm-center">
          <Link href="/pricing" className="hm-textlink">
            {plans.seeAll}
            <ArrowRight size={15} className="hm-flip" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
