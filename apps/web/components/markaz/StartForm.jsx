"use client";

import { useState } from "react";
import Icon from "./Icon";
import { countries } from "./data";
import { useLang } from "@/i18n";

/* Store brief form (front-end only — wire `submit` to your backend / CRM). */
export default function StartForm() {
  const { t } = useLang();
  const s = t.pages.start;
  const [state, setState] = useState("idle"); // idle | sending | done
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({ name: "", email: "", phone: "", business: "", sells: "", market: "", notes: "" });

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: false }));
  };

  const submit = (e) => {
    e.preventDefault();
    const err = {
      name: !form.name.trim(),
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email),
      business: !form.business.trim(),
      sells: !form.sells,
      market: !form.market,
    };
    setErrors(err);
    if (Object.values(err).some(Boolean)) return;
    setState("sending");
    setTimeout(() => setState("done"), 900);
  };

  const field = (k, label, input) => (
    <label className={`sform__field ${errors[k] ? "is-error" : ""}`}>
      <span>{label}</span>
      {input}
    </label>
  );

  return (
    <section className="section sform-sec">
      <div className="container sform-wrap">
        <div className="sform-card" data-reveal>
          {state === "done" ? (
            <div className="sform__done" role="status">
              <span className="sform__check">
                <Icon name="check" size={26} stroke={2.4} />
              </span>
              <h2>{s.doneTitle}</h2>
              <p>{s.doneBody}</p>
            </div>
          ) : (
            <form className="sform" onSubmit={submit} noValidate>
              <div className="sform__row">
                {field("name", s.name, <input value={form.name} onChange={set("name")} autoComplete="name" />)}
                {field("business", s.business, <input value={form.business} onChange={set("business")} autoComplete="organization" />)}
              </div>
              <div className="sform__row">
                {field("email", s.email, <input type="email" dir="ltr" value={form.email} onChange={set("email")} autoComplete="email" />)}
                {field("phone", s.phone, <input type="tel" dir="ltr" value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="+92 300 1234567" />)}
              </div>
              <div className="sform__row">
                {field(
                  "sells",
                  s.sells,
                  <select value={form.sells} onChange={set("sells")}>
                    <option value="">{s.choose}</option>
                    {t.showcase.industries.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                )}
                {field(
                  "market",
                  s.market,
                  <select value={form.market} onChange={set("market")}>
                    <option value="">{s.choose}</option>
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {t.global.countries[c.code]}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {field("notes", s.notes, <textarea rows={4} value={form.notes} onChange={set("notes")} placeholder={s.notesPh} />)}
              {Object.values(errors).some(Boolean) && <p className="sform__error">{s.required}</p>}
              <button className="btn btn--primary btn--lg btn--block" disabled={state === "sending"}>
                {state === "sending" ? s.sending : s.submit}
                {state !== "sending" && <Icon name="arrowRight" size={18} />}
              </button>
              <p className="sform__privacy">
                <Icon name="lock" size={14} />
                {s.privacy}
              </p>
            </form>
          )}
        </div>

        <aside className="sform-side" data-reveal="right">
          <p className="sform-side__title">{s.sideTitle}</p>
          <ol>
            {s.sideItems.map((x, i) => (
              <li key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <p>{x}</p>
              </li>
            ))}
          </ol>
          <div className="sform-side__price">
            <b>$50</b>
            <span>{t.pricing.once}</span>
            <em>{t.pricing.sub}</em>
          </div>
        </aside>
      </div>
    </section>
  );
}
