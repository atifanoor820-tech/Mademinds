"use client";

import { useState } from "react";
import { errorText } from "../../lib/apiError";
import { t } from "../../lib/storeI18n";

/** One field, one button. `path` is a public store endpoint, `body(value)` what it gets. */
function useSignup(slug, path, preview) {
  const [state, setState] = useState({ busy: false, error: "", answer: null });
  async function submit(e, body) {
    e.preventDefault();
    if (preview || state.busy) return;
    setState({ busy: true, error: "", answer: null });
    try {
      const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(errorText(json, t("Something went wrong. Please try again.")));
      setState({ busy: false, error: "", answer: json });
    } catch (err) {
      setState({ busy: false, error: err instanceof TypeError ? t("No connection. Please try again.") : err.message, answer: null });
    }
  }
  return { ...state, submit };
}

/** "Tell me when it is back", for the sold-out variant that is chosen. */
export function StockAlertForm({ slug, store, variantId, preview = false }) {
  const [contact, setContact] = useState("");
  const { busy, error, answer, submit } = useSignup(slug, "stock-alert", preview);
  const phone = Boolean(store.features?.stockAlertPhone);
  const label = phone ? t("Email or phone number") : t("Email");
  if (answer) {
    return (
      <p className="sfSent" role="status">
        {answer.inStock ? t("Good news: it is in stock again. Reload the page to order.") : t("Done. We will tell you once when it is back.")}
      </p>
    );
  }
  return (
    <form className="sfSignup" data-mm-field="showStockAlert" onSubmit={(e) => submit(e, { variantId, contact })}>
      <label htmlFor="sf-stock-alert">{t("Get a message when it is back in stock")}</label>
      <div>
        <input id="sf-stock-alert" type={phone ? "text" : "email"} required minLength={5} maxLength={160} autoComplete="email" placeholder={label} value={contact} onChange={(e) => setContact(e.target.value)} />
        <button type="submit" className="sfBtn" disabled={busy}>{busy ? t("Sending…") : t("Tell me")}</button>
      </div>
      {error && <p className="sfError" role="alert">{error}</p>}
    </form>
  );
}

export function NewsletterForm({ slug, preview = false }) {
  const [email, setEmail] = useState("");
  const { busy, error, answer, submit } = useSignup(slug, "subscribe", preview);
  if (answer) return <p className="sfSent" role="status">{t("Thank you! You are on the list.")}</p>;
  return (
    <form className="sfSignup" data-mm-field="showNewsletter" onSubmit={(e) => submit(e, { email })}>
      <label htmlFor="sf-newsletter">{t("New products and offers by email")}</label>
      <div>
        <input id="sf-newsletter" type="email" required maxLength={160} autoComplete="email" placeholder={t("Email")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="sfBtn" disabled={busy}>{busy ? t("Sending…") : t("Subscribe")}</button>
      </div>
      <small>{t("You can unsubscribe at any time.")}</small>
      {error && <p className="sfError" role="alert">{error}</p>}
    </form>
  );
}
