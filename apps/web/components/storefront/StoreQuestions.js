"use client";

import { useEffect, useState } from "react";
import { errorText } from "../../lib/apiError";
import { t } from "../../lib/storeI18n";

const EMPTY = { question: "", authorName: "", authorEmail: "" };

/** Questions about one product with the store's answers, and the form to ask one. */
export default function StoreQuestions({ slug, productId, preview = false }) {
  const [data, setData] = useState(null);
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [state, setState] = useState({ busy: false, error: "", sent: false });
  const url = `/api/v1/public/store/${encodeURIComponent(slug)}/products/${encodeURIComponent(productId)}/questions`;

  useEffect(() => {
    let alive = true;
    setData(null);
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setData(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);

  if (!data || (!data.canAsk && !data.questions.length)) return null;
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    if (preview || state.busy) return;
    setState({ busy: true, error: "", sent: false });
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(errorText(json, t("Something went wrong. Please try again.")));
      setState({ busy: false, error: "", sent: true });
      setAsking(false);
      setForm(EMPTY);
    } catch (err) {
      setState({ busy: false, error: err instanceof TypeError ? t("No connection. Please try again.") : err.message, sent: false });
    }
  }

  return (
    <section className="sfBlock" id="questions">
      <div className="sfReviewsHead">
        <div>
          <h2>{t("Questions and answers")}</h2>
          {!data.questions.length && <p className="sfMuted">{t("No questions yet. Ask us anything about this product.")}</p>}
        </div>
        {data.canAsk && !asking && !state.sent && (
          <button type="button" className="sfBtn sfBtn--line" onClick={() => setAsking(true)}>{t("Ask a question")}</button>
        )}
      </div>
      <p className="sfSent" role="status" hidden={!state.sent}>{t("Thanks! We will answer here soon.")}</p>
      {asking && (
        <form className="sfReviewForm" onSubmit={submit}>
          <label className="sfReviewForm__wide">
            {t("Your question")}
            <textarea {...field("question")} required minLength={5} maxLength={1000} rows={3} />
          </label>
          <label>
            {t("Your name")}
            <input {...field("authorName")} required minLength={2} maxLength={80} autoComplete="name" />
          </label>
          <label>
            {t("Email for the answer (optional)")}
            <input {...field("authorEmail")} type="email" maxLength={160} autoComplete="email" />
          </label>
          {state.error && <p className="sfError sfReviewForm__wide" role="alert">{state.error}</p>}
          <div className="sfReviewForm__wide sfReviewForm__end">
            <button type="submit" className="sfBtn" disabled={state.busy}>{state.busy ? t("Sending…") : t("Send question")}</button>
            <button type="button" className="sfBtn sfBtn--line" onClick={() => setAsking(false)}>{t("Cancel")}</button>
          </div>
        </form>
      )}
      {data.questions.length > 0 && (
        <div className="sfReviews">
          {data.questions.map((q) => (
            <article key={q.id}>
              <h3>{q.question}</h3>
              <small>{q.authorName}</small>
              {q.answer && <p className="sfReply">{q.answer}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
