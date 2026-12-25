import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { siSalla, siShopify } from "simple-icons";
import { Logo } from "./Brand";

const OTHERS = [
  { name: "Shopify", icon: siShopify },
  { name: "Salla", icon: siSalla },
  { name: "Zid" },
];
// Rows where the other platforms leave the work to the merchant: a grey dash. The rest are plain facts.
const LEFT_TO_YOU = [0, 3];
const PRICE_ROW = 2;

export default function CompareTable({ t, base }) {
  const c = base.compare;
  return (
    <section id="why" className="hm-section hm-compare" aria-labelledby="compare-title">
      <div className="hm-split rise">
        <h2 id="compare-title">{t.compare.title}</h2>
        <p>{c.lead}</p>
      </div>
      <div className="hm-compare__scroll" role="region" aria-labelledby="compare-title" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <td />
              <th scope="col" className="is-us">
                <span className="hm-compare__name"><Logo /> Mademinds</span>
                <em>{c.recommended}</em>
              </th>
              {OTHERS.map((o) => (
                <th key={o.name} scope="col">
                  <span className="hm-compare__name">
                    {o.icon ? (
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={o.icon.path} fill="currentColor" /></svg>
                    ) : null}
                    {o.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.rows.map((row, r) => (
              <tr key={r} className="rise" style={{ "--d": r }}>
                <th scope="row">{row[0]}</th>
                {row.slice(1).map((cell, i) => (
                  <td key={i} className={i ? "" : "is-us"}>
                    {i === 0 ? (
                      <Check size={16} strokeWidth={2.6} className="hm-yes" aria-hidden="true" />
                    ) : LEFT_TO_YOU.includes(r) ? (
                      <i className="hm-no" aria-hidden="true" />
                    ) : null}
                    <span>{i === 0 && r === PRICE_ROW ? t.compare.ourPrice : cell}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="hm-compare__foot">
        <Link href="/start" className="hm-btn">
          {c.cta}
          <ArrowRight size={16} className="hm-flip" aria-hidden="true" />
        </Link>
        <p>{c.note}</p>
      </div>
    </section>
  );
}
