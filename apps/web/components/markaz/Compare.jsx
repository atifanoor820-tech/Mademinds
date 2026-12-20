"use client";

import { siShopify, siSalla } from "simple-icons";
import Icon from "./Icon";
import BrandIcon from "./BrandIcon";
import { useLang } from "@/i18n";

/* Columns: MadeMinds + three DIY platforms. Marks per row: y = advantage, n = drawback, - = neutral. */
const COLS = [
  { key: "mm", name: "MadeMinds" },
  { key: "shopify", name: "Shopify", icon: siShopify },
  { key: "salla", name: "Salla", icon: siSalla },
  { key: "zid", name: "Zid", site: "zid.sa" },
];
const MARKS = [
  ["y", "n", "n", "n"],
  ["y", "-", "-", "-"],
  ["y", "n", "n", "n"],
  ["y", "-", "-", "-"],
  ["y", "-", "-", "-"],
  ["y", "-", "-", "-"],
];
const ROW_ICONS = ["users", "tag", "box", "bolt", "globe", "mail"];

function Mark({ m }) {
  if (m === "y")
    return (
      <span className="vs__ok" aria-hidden="true">
        <Icon name="check" size={13} stroke={2.4} />
      </span>
    );
  if (m === "n")
    return (
      <span className="vs__x" aria-hidden="true">
        <Icon name="close" size={12} stroke={2.4} />
      </span>
    );
  return <span className="vs__dot" aria-hidden="true" />;
}

export default function Compare() {
  const { t } = useLang();
  const c = t.compare;
  return (
    <section className="section compare-sec" id="why">
      <div className="container">
        <div className="section__head section__head--center" data-reveal>
          <p className="eyebrow">{c.eyebrow}</p>
          <h2>{c.title}</h2>
          <p className="lead">{c.lead}</p>
        </div>

        <div className="vs" data-reveal="scale">
          <div className="vs__scroll">
            <table className="vs__table">
              <thead>
                <tr>
                  <th className="vs__corner" />
                  {COLS.map((col) => (
                    <th key={col.key} className={`vs__th ${col.key === "mm" ? "vs__th--us" : ""}`} scope="col">
                      <span className="vs__brand">
                        {col.key === "mm" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src="/mark.webp" alt="MadeMinds logo" className="vs__mark" />
                        ) : (
                          <BrandIcon icon={col.icon} site={col.site} size={26} label={col.name} />
                        )}
                        {col.name}
                      </span>
                      {col.key === "mm" && <em className="vs__badge">{c.recommended}</em>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.rows.map((row, ri) => (
                  <tr key={ri}>
                    <th scope="row" className="vs__label">
                      <Icon name={ROW_ICONS[ri]} size={17} />
                      {row[0]}
                    </th>
                    {row.slice(1).map((cell, ci) => (
                      <td key={ci} className={ci === 0 ? "vs__us" : ""}>
                        <span className="vs__cell">
                          <Mark m={MARKS[ri][ci]} />
                          {cell}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="vs__foot">
            <a href="/start" className="btn btn--accent btn--lg">
              {c.cta}
              <Icon name="arrowRight" size={18} />
            </a>
          </div>
        </div>
        <p className="legal-note legal-note--center">{c.note}</p>
      </div>
    </section>
  );
}
