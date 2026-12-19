"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Globe } from "lucide-react";
import "../../app/pricing.css";
import { usePricing } from "../../lib/usePricing";
import { whatsappLink } from "../../lib/siteInfo";
import { fill, pricingCopy } from "./pricingCopy";

const PLAN_IDS = ["launch", "growth", "scale"];

function countryName(code, lang) {
  if (!code) return "";
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code);
  } catch {
    return "";
  }
}

/** An amount, or a placeholder bar of similar width until the visitor's prices arrive. */
export function Amount({ value, className = "" }) {
  if (value) return <bdi className={className}>{value}</bdi>;
  return <span className={`mm-amount-wait ${className}`} aria-hidden="true">00,000</span>;
}

/** Three plans in the visitor's own currency, with the year/month switch and payment steps. */
export default function RegionalPlans({ lang = "en" }) {
  const [yearly, setYearly] = useState(false);
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);
  const country = quote ? countryName(quote.country, lang) : "";

  return (
    <div className="mm-plans">
      <div className="mm-billing-row">
        <button type="button" role="switch" aria-checked={yearly} aria-label={c.yearly} className="mm-switch" onClick={() => setYearly((v) => !v)}>
          <span className="mm-switch__thumb" />
        </button>
        <span>{c.yearly}</span>
        <span className="mm-save-pill">{c.yearlyBadge}</span>
        <p className="mm-plans__market" role="status">
          {quote ? (
            <>
              <Globe size={15} aria-hidden="true" />
              <span>{fill(country ? c.pricesFor : c.pricesIn, { country, currency: quote.currency })}</span>
              {whatsappLink() ? (
                <a href={whatsappLink()} target="_blank" rel="noopener noreferrer">
                  {c.wrongCountry}
                </a>
              ) : null}
            </>
          ) : failed ? (
            <span>{c.failed}</span>
          ) : null}
        </p>
      </div>

      <div className="mm-pricing-grid">
        {PLAN_IDS.map((id) => {
          const plan = c.plans[id];
          const price = quote?.plans[id];
          const featured = id === "growth";
          const steps = yearly
            ? [[c.start, price?.annualStart], [c.launch, price?.annualLaunch], [c.nextYear, c.included]]
            : [[c.start, price?.monthlyStart], [c.launch, price?.monthlyLaunch], [c.after, price?.monthly]];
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
                  <p className="mm-price-second">
                    {price ? fill(yearly ? c.save : c.plusMonthly, { price: yearly ? price.saving : price.monthly }) : <Amount />}
                  </p>
                  <dl className="mm-price-steps">
                    {steps.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>
                          <Amount value={value} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <Link href={`/start?plan=${id}`} className="mm-price-cta">
                {fill(c.cta, { plan: plan.name })}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>

              <ul className="mm-price-list">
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

      <p className="mm-plans__fine">
        {quote ? `${quote.localPayments ? c.payLocal : c.payAbroad} ` : ""}
        {c.tax}
      </p>
    </div>
  );
}
