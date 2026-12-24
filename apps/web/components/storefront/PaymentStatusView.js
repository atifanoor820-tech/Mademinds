"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, Loader2, Lock, MapPin, RefreshCw, XCircle } from "lucide-react";
import { RTL, setStoreLanguage, t } from "../../lib/storeI18n";
import { readPrefs } from "../../lib/storeVisitor";
import { startTracking, track } from "../../lib/tracking";

/* Shopper-facing payment page: hands off to the gateway, then shows the confirmed result.
   "Paid" is only shown after the server verified the gateway's signed response. */

function money(minor, currency) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: currency || "USD", maximumFractionDigits: 2 }).format(Number(minor || 0) / 100);
  } catch {
    return `${currency} ${(Number(minor || 0) / 100).toFixed(2)}`;
  }
}

/** Sends the browser to the gateway (redirect, or an auto-submitted form). */
function launch(action) {
  if (!action) return;
  if (action.kind === "redirect") {
    window.location.assign(action.url);
    return;
  }
  const form = document.createElement("form");
  form.method = action.method || "POST";
  form.action = action.url;
  for (const [k, v] of Object.entries(action.fields || {})) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = k;
    input.value = v;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

const shell = { minHeight: "100vh", display: "grid", placeItems: "center", background: "#f6f7fb", padding: 24, fontFamily: "Inter, system-ui, sans-serif" };
const card = { maxWidth: 440, width: "100%", background: "#fff", border: "1px solid #e5e8f0", borderRadius: 16, padding: "32px 28px", textAlign: "center", display: "grid", gap: 14, boxShadow: "0 12px 40px rgba(17,20,28,.06)" };
const btn = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 18px", borderRadius: 10, fontWeight: 700, fontSize: 14, border: "none", cursor: "pointer", textDecoration: "none" };

export default function PaymentStatusView({ sessionId, autoStart }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [polls, setPolls] = useState(0);
  const started = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/public/payments/${encodeURIComponent(sessionId)}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || "Payment not found.");
      setStoreLanguage({ current: readPrefs(json.store.slug).lang || json.store.language });
      setData(json);
      return json;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [sessionId]);

  useEffect(() => {
    load().then((json) => {
      if (autoStart && !started.current && json?.payment?.status === "pending" && json.payment.action) {
        started.current = true;
        launch(json.payment.action);
      }
    });
  }, [load, autoStart]);

  // Coming back from the gateway: the result may need a few seconds (webhooks, wallet approvals).
  useEffect(() => {
    if (autoStart || !data || data.payment.status !== "pending" || polls >= 20) return undefined;
    const timer = setTimeout(() => {
      setPolls((n) => n + 1);
      load();
    }, 3000);
    return () => clearTimeout(timer);
  }, [data, polls, load, autoStart]);

  // The browser's copy of the purchase, with the same id as the one the server sends.
  const reported = useRef(false);
  useEffect(() => {
    if (!data || reported.current || data.payment.status !== "paid") return;
    reported.current = true;
    const { order, store, payment } = data;
    const key = `mm-purchase:${order.id}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // storage unavailable
    }
    startTracking(store.slug, store.trackingPixels, payment.currencyCode);
    track("Purchase", { id: `order-${order.id}`, orderNumber: order.orderNumber, valueMinor: order.totalMinor, currency: payment.currencyCode });
  }, [data]);

  async function retry() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/public/payments/${encodeURIComponent(sessionId)}/retry`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (json.alreadyPaid) return load();
      if (!res.ok || !json.payment?.action) throw new Error(json?.error || json?.message || "Could not open the payment page.");
      launch(json.payment.action);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <main style={shell}>
        <div style={card}>
          {error ? (
            <>
              <XCircle size={40} color="#c5283d" style={{ margin: "0 auto" }} />
              <p style={{ margin: 0, color: "#5a6376" }}>{error}</p>
            </>
          ) : (
            <p style={{ margin: 0, color: "#5a6376", display: "flex", gap: 8, justifyContent: "center" }}>
              <Loader2 size={18} className="mm-spin" /> {t("Loading payment…")}
            </p>
          )}
        </div>
      </main>
    );
  }

  const { payment, order, store } = data;
  const lang = readPrefs(store.slug).lang || store.language || "en";
  const amount = money(payment.amountMinor, payment.currencyCode);
  const paid = payment.status === "paid" || order.paymentStatus === "paid";
  const launching = autoStart && payment.status === "pending" && payment.action;

  return (
    <main style={shell} lang={lang} dir={RTL.has(lang) ? "rtl" : "ltr"}>
      <style>{`.mm-spin{animation:mmspin 1s linear infinite}@keyframes mmspin{to{transform:rotate(360deg)}}`}</style>
      <div style={card}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#5a6376", letterSpacing: ".02em" }}>{store.brandName}</div>

        {paid ? (
          <>
            <CheckCircle2 size={48} color="#c4511f" style={{ margin: "0 auto" }} />
            <h1 style={{ margin: 0, fontSize: 22, color: "#11141c" }}>{t("Payment received")}</h1>
            <p style={{ margin: 0, fontSize: 14, color: "#5a6376" }}>
              {t("We received {amount} for order {number}.", { amount, number: order.orderNumber })}{" "}
              {payment.purpose === "cod_advance" && t("Your order is confirmed. You pay {rest} in cash when it arrives.", { rest: money(payment.codDueMinor, payment.currencyCode) })}
            </p>
            <a href={order.trackingUrl} style={{ ...btn, background: "#c4511f", color: "#fff" }}>
              <MapPin size={15} /> {t("Track your order")}
            </a>
          </>
        ) : launching ? (
          <>
            <Loader2 size={40} color="#2447c5" className="mm-spin" style={{ margin: "0 auto" }} />
            <h1 style={{ margin: 0, fontSize: 20, color: "#11141c" }}>Taking you to {payment.providerLabel}…</h1>
            <p style={{ margin: 0, fontSize: 13.5, color: "#5a6376" }}>Pay {amount} for order {order.orderNumber}.</p>
            <button type="button" onClick={() => launch(payment.action)} style={{ ...btn, background: "#11141c", color: "#fff" }}>
              {t("Continue to payment")}
            </button>
          </>
        ) : payment.status === "pending" ? (
          <>
            <Clock3 size={44} color="#b45309" style={{ margin: "0 auto" }} />
            <h1 style={{ margin: 0, fontSize: 21, color: "#11141c" }}>Waiting for payment confirmation</h1>
            <p style={{ margin: 0, fontSize: 13.5, color: "#5a6376" }}>
              Order <b>{order.orderNumber}</b> · {amount}. If you already paid, this page updates automatically.
            </p>
            {payment.action && (
              <button type="button" onClick={() => launch(payment.action)} style={{ ...btn, background: "#11141c", color: "#fff" }}>
                <Lock size={14} /> Pay {amount} with {payment.providerLabel}
              </button>
            )}
            <button type="button" onClick={load} style={{ ...btn, background: "#eef0f5", color: "#2d3444" }}>
              <RefreshCw size={14} /> Check again
            </button>
          </>
        ) : (
          <>
            <XCircle size={46} color="#c5283d" style={{ margin: "0 auto" }} />
            <h1 style={{ margin: 0, fontSize: 21, color: "#11141c" }}>Payment not completed</h1>
            <p style={{ margin: 0, fontSize: 13.5, color: "#5a6376" }}>
              {payment.failureReason || "The payment was cancelled or declined."}
              {order.orderStatus === "cancelled" ? "" : ` Your order ${order.orderNumber} is saved; you can try again.`}
            </p>
            {order.orderStatus === "cancelled" ? (
              <p style={{ margin: 0, fontSize: 13, color: "#5a6376" }}>
                This order was cancelled because the payment wasn&apos;t completed in time. Please place a new order.
              </p>
            ) : (
              <button type="button" disabled={busy} onClick={retry} style={{ ...btn, background: "#11141c", color: "#fff", opacity: busy ? 0.7 : 1 }}>
                {busy ? <Loader2 size={15} className="mm-spin" /> : <RefreshCw size={14} />} Try again · {amount}
              </button>
            )}
          </>
        )}

        {error && <p style={{ margin: 0, fontSize: 13, color: "#c5283d" }}>{error}</p>}
        <p style={{ margin: 0, fontSize: 11.5, color: "#8a91a3", display: "flex", gap: 6, justifyContent: "center", alignItems: "center" }}>
          <Lock size={12} /> Secured by {payment.providerLabel}
          {payment.testMode ? " · TEST MODE (no real money)" : ""}
        </p>
      </div>
    </main>
  );
}
