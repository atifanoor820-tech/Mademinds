import { Check } from "lucide-react";
import { PITCH } from "./pitchCopy";
import { BUDDY } from "./buddyCopy";
import Mascot, { Say } from "./Mascot";

/** What the shop gets, each with a small example screen. */
export default function Benefits({ lang }) {
  const c = PITCH[lang].benefits;
  const b = BUDDY[lang];
  return (
    <section id="benefits" className="hm-section" aria-labelledby="benefits-title">
      <div className="hm-head rise">
        <h2 id="benefits-title">{c.title}</h2>
        <p>{PITCH[lang].heads.platform.lead}</p>
      </div>
      <div className="hm-gets">
        <div className="hm-gets__bud" aria-hidden="true">
          <Mascot small mood="happy" />
          <Say side="start">{b.benefitsSay}</Say>
        </div>
        <ul>
          {c.items.map((item, i) => {
            const card = b.benefits[i];
            return (
              <li key={item.title} className="rise" style={{ "--d": i % 2 }}>
                <div className="hm-gets__view" aria-hidden="true">
                  <p><i />{card.tab}</p>
                  <div>
                    <header>
                      <span><Mascot small /></span>
                      <div>
                        <b>{card.title}</b>
                        <small>{b.example}</small>
                      </div>
                      <em>{card.chip}</em>
                    </header>
                    <ul>
                      {(card.rows || card.bars).map((row, n) => (
                        <li key={row}>
                          {card.rows ? <Check size={13} strokeWidth={2.8} /> : null}
                          {row}
                          {card.bars ? <u style={{ width: `${46 - n * 15}%` }} /> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
