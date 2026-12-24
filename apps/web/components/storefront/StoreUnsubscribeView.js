"use client";

import { useEffect, useState } from "react";
import { t } from "../../lib/storeI18n";
import StorefrontShell, { StorefrontSkeleton } from "./StorefrontShell";
import { useStorefrontBootstrap } from "./StorefrontViews";

/** Opened from the link in a cart reminder (?t=…) or a store email (?m=…). A button, because mail scanners open links on their own. */
export default function StoreUnsubscribeView({ slug }) {
  const { data, loading } = useStorefrontBootstrap(slug);
  const [state, setState] = useState("ready"); // ready | busy | done | invalid | failed
  const [mail, setMail] = useState("");
  useEffect(() => setMail(new URLSearchParams(window.location.search).get("m") || ""), []);
  if (loading) return <StorefrontSkeleton />;
  if (!data?.store) return <p style={{ padding: 48, textAlign: "center" }}>{t("Store not found.")}</p>;

  async function stop() {
    setState("busy");
    try {
      const token = new URLSearchParams(window.location.search).get("t") || "";
      const res = mail
        ? await fetch(`/api/v1/public/mail/u/${encodeURIComponent(mail)}`, { method: "POST" })
        : await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/unsubscribe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      setState(res.ok ? "done" : res.status < 500 && res.status !== 429 ? "invalid" : "failed");
    } catch {
      setState("failed");
    }
  }

  const title = mail ? t("Unsubscribe from emails") : t("Stop cart reminders");
  return (
    <StorefrontShell slug={slug} store={data.store} pages={data.pages || []} title={title}>
      <div className="sfPage" style={{ maxWidth: 560 }}>
        <h1>{title}</h1>
        {state === "done" ? (
          <p role="status">{mail ? t("Done. You will not get offers by email any more.") : t("Done. You will not get cart reminders any more.")}</p>
        ) : (
          <>
            <p>{mail ? t("We will not send you offers again. Messages about your orders still arrive.") : t("We will not remind you about carts again. Messages about your orders still arrive.")}</p>
            {(state === "invalid" || state === "failed") && <p className="sfError" role="alert">{state === "invalid" ? t("This link is not valid.") : t("Something went wrong. Please try again.")}</p>}
            <button type="button" className="sfBtn" disabled={state === "busy"} onClick={stop} style={{ justifySelf: "start" }}>{mail ? t("Unsubscribe") : t("Stop reminders")}</button>
          </>
        )}
      </div>
    </StorefrontShell>
  );
}
