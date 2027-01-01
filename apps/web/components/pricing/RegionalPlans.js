"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import "../../app/pricing.css";
import { SITE_INFO } from "../../lib/siteInfo";
import { usePricing } from "../../lib/usePricing";
import CountrySelect from "./CountrySelect";
import PaySteps from "./PaySteps";
import { fill, pricingCopy } from "./pricingCopy";

const PLAN_IDS = ["launch", "growth", "scale"];

/** An amount, or a placeholder bar of similar width until the visitor's prices arrive. */
export function Amount({ value, className = "" }) {
  if (value) return <bdi className={className}>{value}</bdi>;
  return <span className={`mm-amount-wait ${className}`} aria-hidden="true">00,000</span>;
}

/** Keeps "Rs 2,499" on one line. */
const joined = (amount) => amount.replace(/ /g, "\u00a0");

/** Under the zero monthly fee: how long it lasts, what follows and what that saves. */
export function FreeStart({ price, copy: c }) {
  return (
    <div className="mm-freestart">
      <p>{price ? fill(c.freeThen, { price: joined(price.monthly) }) : <Amount />}</p>
      <p><b>{c.freeBadge}</b> {price ? fill(c.freeSave, { price: joined(price.freeSaving) }) : null}</p>
    </div>
  );
}

/** What every client gets free, whatever the plan. */
export function FreeOnAll({ copy: c }) {
  return (
    <p className="mm-freeall">
      <strong>{c.freeAllTitle}</strong> {c.freeAll.join(" • ")}
    </p>
  );
}

/** Three plans in the visitor's own currency, with the year/month switch and payment steps. */
export default function RegionalPlans({ lang = "en" }) {
  const [yearly, setYearly] = useState(false);
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);

  return (
    <div className="mm-plans">
      <h2 className="mm-sr">{c.plansTitle}</h2>
      <p className="mm-freebanner">
        <strong>{c.freeTitle}</strong> {fill(c.freeText, { zero: quote?.zero || "0" })}
      </p>
      <CountrySelect lang={lang} />
      {SITE_INFO.annualOffer ? (
        <div className="mm-billing-row">
          <div className="mm-seg" role="group" aria-label={c.billing}>
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>{c.monthly}</button>
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>{c.yearly}</button>
          </div>
          <span className="mm-save-pill">{c.yearlyBadge}</span>
        </div>
      ) : null}

      <div className="mm-pricing-grid">
        {PLAN_IDS.map((id) => {
          const plan = c.plans[id];
          const price = quote?.plans[id];
          const featured = id === "growth";
          return (
            <article key={id} className={`mm-price-card ${featured ? "is-featured" : ""}`}>
              {featured ? <span aria-hidden="true" className="mm-card-hairline" /> : null}
              <div className="mm-price-head">
                <h3>{plan.name}</h3>
                {featured ? <span className="mm-save-pill">{c.recommended}</span> : null}
              </div>
              <p className="mm-price-desc">{plan.desc}</p>

              {failed ? null : (
                <div aria-busy={!quote}>
                  <div className="mm-price-amount">
                    <Amount className="mm-price-val" value={yearly ? price?.annual : price?.setup} />
                    <span className="mm-price-unit">{yearly ? c.bundle : c.setup}</span>
                  </div>
                  {yearly ? (
                    <p className="mm-price-second">{price ? fill(c.save, { price: price.saving }) : <Amount />}</p>
                  ) : (
                    <>
                      <div className="mm-price-amount mm-price-amount--plus">
                        <Amount className="mm-price-val" value={quote && `+ ${quote.zero}`} />
                        <span className="mm-price-unit">{c.perMonth}</span>
                      </div>
                      <FreeStart price={price} copy={c} />
                    </>
                  )}
                  <PaySteps price={price} zero={quote?.zero} yearly={yearly} copy={c} Amount={Amount} />
                </div>
              )}

              <Link href={`/start?plan=${id}`} className="mm-price-cta">
                {fill(c.cta, { plan: plan.name })}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <p className="mm-price-micro">{yearly ? c.microYear : c.micro}</p>

              <ul className="mm-price-list">
                {plan.highlights?.map((feature) => (
                  <li key={feature}>
                    <Check size={16} className="mm-price-check" aria-hidden="true" />
                    <strong>{feature}</strong>
                  </li>
                ))}
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check size={16} className="mm-price-check" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <FreeOnAll copy={c} />
      <p className="mm-plans__fine">
        {quote ? `${quote.localPayments ? c.payLocal : c.payAbroad} ` : ""}
        {c.tax}
      </p>
    </div>
  );
}
