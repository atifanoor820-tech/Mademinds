"use client";

import { useState } from "react";
import Icon from "./Icon";
import { useLang } from "@/i18n";

const shapes = [
  { k: "ring", s: 140, x: "6%", y: "14%", d: 0 },
  { k: "dot", s: 70, x: "18%", y: "72%", d: 2 },
  { k: "square", s: 90, x: "84%", y: "18%", d: 1 },
  { k: "ring", s: 220, x: "88%", y: "78%", d: 3 },
  { k: "dot", s: 28, x: "72%", y: "10%", d: 4 },
  { k: "square", s: 46, x: "30%", y: "8%", d: 5 },
  { k: "dot", s: 18, x: "56%", y: "86%", d: 1.5 },
  { k: "arc", s: 180, x: "-2%", y: "62%", d: 2.5 },
];

export default function Cta() {
  const { t } = useLang();
  const c = t.cta;
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | error | sending | done

  const submit = (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setState("error");
      return;
    }
    setState("sending");
    setTimeout(() => setState("done"), 900);
  };

  return (
    <section className="cta-wrap" id="cta">
      <div className="container">
        <div className="cta" data-reveal="scale">
          <div className="cta__shapes" aria-hidden="true">
            {shapes.map((s, i) => (
              <span
                key={i}
                className={`shape shape--${s.k}`}
                style={{ "--s": `${s.s}px`, left: s.x, top: s.y, "--d": `${s.d}s`, "--dur": `${12 + (i % 4) * 3}s` }}
              />
            ))}
          </div>

          <div className="cta__content">
            <p className="eyebrow eyebrow--light">{c.eyebrow}</p>
            <h2>{c.title}</h2>
            <p className="cta__lead">{c.lead}</p>

            {state === "done" ? (
              <div className="cta__done" role="status">
                <span className="cta__check">
                  <Icon name="check" size={22} stroke={2} />
                </span>
                <div>
                  <strong>{c.doneTitle}</strong>
                  <p>{c.doneBody.replace("{email}", email)}</p>
                </div>
              </div>
            ) : (
              <form className={`cta__form ${state === "error" ? "is-error" : ""}`} onSubmit={submit} noValidate>
                <label htmlFor="cta-email" className="sr-only">
                  {c.emailLabel}
                </label>
                <Icon name="mail" size={20} className="cta__mail" />
                <input
                  id="cta-email"
                  type="email"
                  placeholder={c.placeholder}
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state === "error") setState("idle");
                  }}
                  aria-invalid={state === "error"}
                  aria-describedby="cta-help"
                />
                <button className="btn btn--light" disabled={state === "sending"}>
                  {state === "sending" ? <span className="spinner" aria-hidden="true" /> : null}
                  {state === "sending" ? c.sending : c.button}
                  {state !== "sending" && <Icon name="arrowRight" size={18} />}
                </button>
              </form>
            )}
            <p id="cta-help" className={`cta__help ${state === "error" ? "is-error" : ""}`}>
              {state === "error" ? c.error : c.help}
            </p>

            <ul className="cta__points">
              <li>
                <Icon name="shield" size={18} /> {c.points[0]}
              </li>
              <li>
                <Icon name="refresh" size={18} /> {c.points[1]}
              </li>
              <li>
                <Icon name="globe" size={18} /> {c.points[2]}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
