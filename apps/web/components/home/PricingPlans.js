"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { pricingCopy } from "../pricing/pricingCopy";
import CountrySelect from "../pricing/CountrySelect";
import PaySteps from "../pricing/PaySteps";
import { Amount, FreeOnAll, FreeStart } from "../pricing/RegionalPlans";
import { SITE_INFO } from "../../lib/siteInfo";
import { usePricing } from "../../lib/usePricing";
import { fill } from "./homeContent";
import { Guarantee } from "./Pitch";

const PLANS = ["launch", "growth", "scale"];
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
            <span key={value.length - i}>{/\s/.test(char) ? "\u00a0" : char}</span>
          )
        )}
      </span>
    </span>
  );
}

export default function PricingPlans({ t, lang }) {
  const p = t.pricing;
  const plans = pricingCopy(lang);
  const { quote, failed } = usePricing();
  const [yearly, setYearly] = useState(false);
  const [orders, setOrders] = useState(600);
  const fits = planFor(orders);
  const amount = fill(p.orders, { n: `${orders.toLocaleString("en-US")}${orders === 3000 ? "+" : ""}` });

  return (
    <section id="pricing" className="hm-pricing" aria-labelledby="pricing-title">
      <div className="hm-section">
        <div className="hm-head rise">
          <h2 id="pricing-title">{p.title}</h2>
          <p>{p.lead}</p>
        </div>

        <CountrySelect lang={lang} className="hm-pricing__market rise" />
        <div className="hm-pricing__controls rise">
          {SITE_INFO.annualOffer ? (
            <div className="hm-billing">
              <button type="button" role="switch" aria-checked={yearly} aria-label={p.billing} onClick={() => setYearly((v) => !v)}>
                <span>{p.monthly}</span>
                <span>{p.yearly}</span>
              </button>
              <p>{plans.yearlyBadge}</p>
            </div>
          ) : null}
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
            const price = quote?.plans[id];
            return (
              <div key={id} className="hm-plans__slot rise" data-plan={id} style={{ "--d": i }}>
                <article className="hm-plan" data-fits={fits === id || undefined}>
                  <header>
                    <h3>{plan.name}</h3>
                    {id === "growth" ? <span>{plans.recommended}</span> : null}
                  </header>
                  <p className="hm-plan__for">{plan.desc}</p>
                  {failed ? (
                    <p className="hm-plan__setup">{plans.failed}</p>
                  ) : (
                    <div className="hm-plan__cost" aria-busy={!price}>
                      <p className="hm-plan__price">
                        {price ? (
                          <>
                            <bdi><Roll value={yearly ? price.annual : price.setup} /></bdi>
                            <span>{yearly ? plans.bundle : plans.setup}</span>
                          </>
                        ) : null}
                      </p>
                      {price ? (
                        <>
                          {yearly ? (
                            <p className="hm-plan__monthly">{fill(plans.save, { price: price.saving })}</p>
                          ) : (
                            <>
                              <p className="hm-plan__price hm-plan__price--plus">
                                <bdi>+ <Roll value={quote.zero} /></bdi>
                                <span>{plans.perMonth}</span>
                              </p>
                              <FreeStart price={price} copy={plans} />
                            </>
                          )}
                          <PaySteps price={price} zero={quote.zero} yearly={yearly} copy={plans} Amount={Amount} />
                        </>
                      ) : null}
                    </div>
                  )}
                  <ul>
                    {plan.highlights?.map((feature) => (
                      <li key={feature}>
                        <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                        <strong>{feature}</strong>
                      </li>
                    ))}
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link href={`/start?plan=${id}`} className={`hm-btn ${id === "growth" ? "" : "hm-btn--line"}`}>
                    {fill(plans.cta, { plan: plan.name })}
                  </Link>
                  <p className="hm-plan__micro">{yearly ? plans.microYear : plans.micro}</p>
                </article>
              </div>
            );
          })}
        </div>
        <FreeOnAll copy={plans} />
        <p className="hm-plans__tax">{plans.tax}</p>
        <Guarantee lang={lang} />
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
