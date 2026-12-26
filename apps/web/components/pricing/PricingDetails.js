"use client";

import { CalendarCheck, Check, Clock, KeyRound, MonitorPlay, Rocket, Undo2, X } from "lucide-react";
import { usePricing } from "../../lib/usePricing";
import { Amount } from "./RegionalPlans";
import { NO, PLAN_TABLE, fill, pricingCopy } from "./pricingCopy";

/** In the order of `terms` in pricingCopy.js. */
const TERM_ICONS = [MonitorPlay, Rocket, Clock, KeyRound, Undo2, CalendarCheck];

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

/** Never a tick, a cross or a colour on its own: the words are always there. */
function Cell({ value }) {
  if (value === NO) {
    return (
      <span className="mm-cmp__no">
        <X size={15} aria-hidden="true" /> {value}
      </span>
    );
  }
  if (!value.startsWith("Included")) return value;
  return (
    <span>
      <Check size={15} className="mm-price-check" aria-hidden="true" /> {value}
    </span>
  );
}

/** Four groups that open and close. On phones the rows become cards, which drops the table meaning in some browsers: the roles keep it. */
function Compare({ c, lang }) {
  return (
    <div className="mm-cmp" lang="en" dir="ltr">
      {PLAN_TABLE.map(([group, rows], g) => (
        <details key={group} open={g === 0}>
          <summary>
            <h3>{group}</h3>
          </summary>
          <table role="table" aria-label={group}>
            <thead role="rowgroup">
              <tr role="row">
                <td role="cell" />
                <th scope="col" role="columnheader">Launch</th>
                <th scope="col" role="columnheader" className="is-growth">
                  Growth <small lang={lang}>{c.recommended}</small>
                </th>
                <th scope="col" role="columnheader">Scale</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map(([label, ...cells]) => (
                <tr key={label} role="row">
                  <th scope="row" role="rowheader">{label}</th>
                  {cells.map((cell, i) => (
                    <td key={i} role="cell" className={i === 1 ? "is-growth" : undefined}>
                      <Cell value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </div>
  );
}

/** Everything under the plan cards on /pricing: guarantee, what is included, the comparison and add-ons. */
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
          {c.terms.map(([term, text], i) => {
            const Mark = TERM_ICONS[i];
            return (
              <div key={term}>
                <dt>
                  <Mark size={24} strokeWidth={1.8} aria-hidden="true" />
                  {term}
                </dt>
                <dd>{text}</dd>
              </div>
            );
          })}
        </dl>

        <div className="mm-pd__pair">
          <CheckList title={c.bonusTitle} items={c.bonuses} />
          <CheckList title={c.everyPlan} items={c.core} />
        </div>

        <h2>{c.tableTitle}</h2>
        <Compare c={c} lang={lang} />
        <p className="mm-pd__note">{c.tableNote}</p>
        {c.rules.map(([rule, text]) => (
          <p key={rule} className="mm-pd__note">
            <b>{rule}.</b> {text}
          </p>
        ))}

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
                    <span className="mm-pd__price">
                      <Amount value={addon && (addon.from ? fill(c.from, { price }) : price)} />
                      {addon && !addon.per ? <em>{c.oneTime}</em> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mm-pd__note">{c.addonsNote}</p>
          </>
        )}
        <p className="mm-pd__note">{c.notIncluded}</p>
      </div>
    </section>
  );
}
