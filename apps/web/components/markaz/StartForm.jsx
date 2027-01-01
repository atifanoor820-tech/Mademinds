"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { useLang } from "@/i18n";
import { usePricing } from "@/lib/usePricing";
import { siteEvent } from "@/lib/siteEvents";
import { whatsappLink } from "@/lib/siteInfo";
import { PITCH } from "../home/pitchCopy";
import { fill, pricingCopy } from "../pricing/pricingCopy";
import { Amount } from "../pricing/RegionalPlans";
import { CountryField } from "../pricing/CountrySelect";
import { countryName } from "@/lib/countries";

const PLANS = ["launch", "growth", "scale"];
const VALID = {
  name: (v) => v.trim().length > 1,
  phone: (v) => /^[+\d\s().-]+$/.test(v.trim()) && /^\d{10,15}$/.test(v.replace(/\D/g, "")),
  sells: (v) => v.trim().length > 1,
};

/*
 * Three questions, then WhatsApp opens with the answers written out. There is no inquiry endpoint in the API, so the
 * visitor sending that message is what delivers the inquiry: the last screen must keep saying so.
 */
export default function StartForm() {
  const { t, lang } = useLang();
  const s = (PITCH[lang] || PITCH.en).start;
  const pricing = pricingCopy(lang);
  const { quote, failed } = usePricing();
  // The plan picked on the pricing page: /start?plan=growth
  const [plan, setPlan] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", sells: "" });
  const [errors, setErrors] = useState({});
  const [started, setStarted] = useState(false);
  const [sent, setSent] = useState(false);
  const price = quote?.plans[plan];

  useEffect(() => {
    const picked = new URLSearchParams(window.location.search).get("plan");
    if (PLANS.includes(picked)) setPlan(picked);
  }, []);

  const link = whatsappLink(
    [
      "Hello MadeMinds, I want a free demo call.",
      `Name: ${form.name.trim()}`,
      `WhatsApp: ${form.phone.trim()}`,
      ...(quote?.country ? [`Country: ${countryName(quote.country)}`] : []),
      `I sell: ${form.sells.trim()}`,
      `Plan: ${plan ? pricing.plans[plan].name : "not sure yet"}`,
    ].join("\n")
  );

  const set = (key) => (event) => {
    if (!started) {
      setStarted(true);
      siteEvent("form_start");
    }
    setForm((f) => ({ ...f, [key]: event.target.value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: false }));
  };

  const submit = (event) => {
    event.preventDefault();
    const wrong = Object.fromEntries(Object.keys(VALID).map((key) => [key, !VALID[key](form[key])]));
    setErrors(wrong);
    const first = Object.keys(wrong).find((key) => wrong[key]);
    if (first) {
      event.currentTarget.elements[first].focus();
      return;
    }
    siteEvent("form_submit");
    window.open(link, "_blank", "noopener");
    setSent(true);
  };

  const field = (key, label, props) => (
    <div className={`sform__field ${errors[key] ? "is-error" : ""}`}>
      <label htmlFor={`start-${key}`}>
        {label}
        {VALID[key](form[key]) ? (
          <em>
            <Icon name="check" size={14} stroke={2.4} /> {s.ok}
          </em>
        ) : null}
      </label>
      <input
        id={`start-${key}`}
        name={key}
        value={form[key]}
        onChange={set(key)}
        // Only what was typed is checked on leaving a field; empty ones wait for the button.
        onBlur={() => form[key].trim() && setErrors((x) => ({ ...x, [key]: !VALID[key](form[key]) }))}
        required
        aria-invalid={errors[key] || undefined}
        aria-describedby={errors[key] ? `start-${key}-error` : undefined}
        {...props}
      />
      {errors[key] ? <p id={`start-${key}-error`} className="sform__error">{s.wrong[key]}</p> : null}
    </div>
  );

  return (
    <section className="section sform-sec">
      <div className="container sform-wrap">
        <div className="sform-card" data-reveal>
          {sent ? (
            <div className="sform__done" role="status">
              <span className="sform__check">
                <Icon name="check" size={26} stroke={2.4} />
              </span>
              <h2>{s.doneTitle}</h2>
              <p>{s.doneBody}</p>
              <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn--primary btn--lg">{s.again}</a>
              <button type="button" className="sform__edit" onClick={() => setSent(false)}>{s.edit}</button>
            </div>
          ) : (
            <form className="sform" onSubmit={submit} noValidate>
              {field("name", s.name, { autoComplete: "name" })}
              {field("phone", s.phone, { type: "tel", inputMode: "tel", dir: "ltr", autoComplete: "tel", placeholder: quote && !quote.localPayments ? "+971 50 123 4567" : "0300 1234567" })}
              <div className="sform__field">
                <span aria-hidden="true">{pricing.country}</span>
                <CountryField lang={lang} />
              </div>
              {field("sells", s.sells, { placeholder: s.sellsPh })}
              <fieldset className="sform__plans">
                <legend>{s.plan}</legend>
                {["", ...PLANS].map((id) => (
                  <label key={id}>
                    <input type="radio" name="plan" value={id} checked={plan === id} onChange={() => setPlan(id)} />
                    <span>{id ? pricing.plans[id].name : s.unsure}</span>
                  </label>
                ))}
              </fieldset>
              {Object.values(errors).some(Boolean) && <p className="sform__error" role="alert">{s.required}</p>}
              <button className="btn btn--primary btn--lg btn--block">
                {s.submit}
                <Icon name="arrowRight" size={18} />
              </button>
              <p className="sform__privacy">{s.micro}</p>
              <p className="sform__privacy">
                <Icon name="lock" size={14} />
                {t.pages.start.privacy}
              </p>
            </form>
          )}
        </div>

        <aside className="sform-side" data-reveal="right">
          <p className="sform-side__title">{s.next}</p>
          <ol>
            {s.steps.map((step, i) => (
              <li key={step}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
          {plan ? (
            <div className="sform-side__price">
              <p>{pricing.plans[plan].name}</p>
              {failed ? (
                <em>{pricing.failed}</em>
              ) : (
                <>
                  <b><Amount value={price?.setup} /></b>
                  <span>{pricing.setup}</span>
                  <em>{price ? fill(pricing.plusMonthly, { zero: quote.zero, price: price.monthly }) : null}</em>
                </>
              )}
            </div>
          ) : null}
          <p className="sform-side__chat">
            {s.or} <a href={whatsappLink()} target="_blank" rel="noopener noreferrer">{s.chat}</a>
          </p>
        </aside>
      </div>
    </section>
  );
}
