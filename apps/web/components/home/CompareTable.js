"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { Logo, WhatsAppIcon } from "./Brand";
import { PITCH } from "./pitchCopy";

export default function CompareTable({ lang, base }) {
  const c = PITCH[lang].compare;
  // On phones every line is a card (the roles keep it a table for screen readers).
  // Phones show MadeMinds next to one other choice at a time; wider screens show all of them.
  const [rival, setRival] = useState(0);
  const away = (i) => (i === rival ? undefined : "");
  return (
    <section id="why" className="hm-section hm-compare" aria-labelledby="compare-title">
      <div className="hm-split rise">
        <h2 id="compare-title">{c.title}</h2>
        <p>{c.lead}</p>
      </div>
      <div className="hm-compare__pick" role="group" aria-labelledby="compare-title">
        {c.others.map((name, i) => (
          <button key={name} type="button" aria-pressed={i === rival} onClick={() => setRival(i)}>{name}</button>
        ))}
      </div>
      <div className="hm-compare__scroll" role="region" aria-labelledby="compare-title" tabIndex={0}>
        <table role="table">
          <thead role="rowgroup">
            <tr role="row">
              <td role="cell" />
              <th scope="col" role="columnheader" className="is-us">
                <span className="hm-compare__name"><Logo /> MadeMinds</span>
                <em>{base.compare.recommended}</em>
              </th>
              {c.others.map((name, i) => (
                <th key={name} scope="col" role="columnheader" data-away={away(i)}>
                  <span className="hm-compare__name">{name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {c.rows.map((row, r) => (
              <tr key={r} role="row" className="rise" style={{ "--d": r }}>
                <th scope="row" role="rowheader">{row[0]}</th>
                {row.slice(1).map((cell, i) => (
                  <td key={i} role="cell" className={i ? "" : "is-us"} data-away={i ? away(i - 1) : undefined}>
                    {i === 0 ? <Check size={16} strokeWidth={2.6} className="hm-yes" aria-hidden="true" /> : null}
                    <span>{cell}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="hm-compare__foot">
        <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hm-btn">
          <WhatsAppIcon />
          {c.cta}
        </a>
        <p>{c.note}</p>
      </div>
    </section>
  );
}
