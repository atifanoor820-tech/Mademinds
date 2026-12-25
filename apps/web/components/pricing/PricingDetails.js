"use client";

import { Fragment } from "react";
import { Check } from "lucide-react";
import { usePricing } from "../../lib/usePricing";
import { Amount } from "./RegionalPlans";
import { PLAN_TABLE, fill, pricingCopy } from "./pricingCopy";

function CheckList({ title, items }) {
  return (
    <div className="mm-pd__panel">
      <h3>{title}</h3>
      <ul className="mm-pd__checks">
        {items.map((item) => (
          <li key={item}>
            <Check size={16} className="mm-price-check" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Everything under the plan cards on /pricing: guarantee and terms, what is included, add-ons, and the full limits folded away. */
export default function PricingDetails({ lang = "en" }) {
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);
  const unit = { mo: c.perMonth, hr: c.perHour };
  const prices = Object.fromEntries((quote?.addons || []).map((a) => [a.id, a]));

  return (
    <section className="section mm-pd">
      <div className="container">
        <h2 className="mm-pd__first">{c.termsTitle}</h2>
        <dl className="mm-pd__terms">
          {c.terms.map(([term, text]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>

        <div className="mm-pd__pair">
          <CheckList title={c.everyPlan} items={c.core} />
          <CheckList title={c.bonusTitle} items={c.bonuses} />
        </div>

        <p className="mm-pd__note">{c.notIncluded}</p>

        {failed ? null : (
          <>
            <h2>{c.addonsTitle}</h2>
            <p className="mm-pd__lead">{c.addonsLead}</p>
            <ul className="mm-pd__addons">
              {Object.entries(c.addons).map(([id, [name, note]]) => {
                const addon = prices[id];
                const price = addon && `${addon.price}${unit[addon.per] || ""}`;
                return (
                  <li key={id}>
                    <span>
                      <strong>{name}</strong>
                      <em>{note}</em>
                    </span>
                    <Amount value={addon && (addon.from ? fill(c.from, { price }) : price)} />
                  </li>
                );
              })}
            </ul>
            <p className="mm-pd__note">{c.addonsNote}</p>
          </>
        )}

        <details className="mm-pd__all">
          <summary id="plan-limits">{c.tableTitle}</summary>
          <div className="mm-pd__scroll" tabIndex={0} role="region" aria-labelledby="plan-limits">
            <table className="mm-pd__table" lang="en" dir="ltr">
              <thead>
                <tr>
                  <td />
                  <th scope="col">Launch</th>
                  <th scope="col">Growth</th>
                  <th scope="col">Scale</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_TABLE.map(([group, rows]) => (
                  <Fragment key={group}>
                    <tr className="mm-pd__group">
                      <th scope="colgroup" colSpan={4}>
                        {group}
                      </th>
                    </tr>
                    {rows.map(([label, ...cells]) => (
                      <tr key={label}>
                        <th scope="row">{label}</th>
                        {cells.map((cell, i) => (
                          <td key={i}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mm-pd__note">{c.tableNote}</p>
        </details>
      </div>
    </section>
  );
}
