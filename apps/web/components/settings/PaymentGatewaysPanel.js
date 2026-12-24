"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, CreditCard, ExternalLink, KeyRound, Loader2, Plug, Power, Trash2 } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";

/* Settings → Payments: the merchant connects their own gateway by pasting API keys.
   Keys are encrypted on the server; only masked hints come back. */

const card = { background: "#ffffff", border: "1px solid #e3e3e3", borderRadius: "12px", padding: "20px 22px", display: "grid", gap: "14px" };
const input = { height: 36, borderRadius: 8, border: "1px solid #ddd5c9", padding: "0 10px", fontSize: 13, width: "100%", boxSizing: "border-box" };
const lbl = { display: "grid", gap: 5, fontSize: 12.5, fontWeight: 600, color: "#353431" };
const pill = (bg, fg) => ({ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 999, background: bg, color: fg, letterSpacing: ".02em" });

const STATUS_STYLE = {
  paid: pill("#fbf1eb", "#9a3d15"),
  pending: pill("#fff4e0", "#b3491b"),
  failed: pill("#fde8eb", "#b4232f"),
  cancelled: pill("#f3eee5", "#66645e"),
};

const TIMEOUT_CHOICES = [
  [30, "30 minutes"],
  [60, "1 hour"],
  [180, "3 hours"],
  [720, "12 hours"],
  [1440, "24 hours"],
  [4320, "3 days (vouchers / bank deposits)"],
];

function TimeoutSetting({ value, onSaved, onError }) {
  const [minutes, setMinutes] = useState(value);
  const [saving, setSaving] = useState(false);
  useEffect(() => setMinutes(value), [value]);
  const choices = TIMEOUT_CHOICES.some(([m]) => m === value) ? TIMEOUT_CHOICES : [[value, `${value} minutes`], ...TIMEOUT_CHOICES];

  async function save() {
    setSaving(true);
    try {
      const res = await apiFetch("/api/v1/payment-gateways/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unpaidTimeoutMinutes: Number(minutes) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(json, "Could not save."));
      onSaved(Number(minutes));
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={card}>
      <h3 style={{ margin: 0, fontSize: 15 }}>Unpaid online orders</h3>
      <p style={{ margin: 0, fontSize: 12.5, color: "var(--dash-muted, #66645e)", maxWidth: 680 }}>
        If a customer picks online payment but never pays, the order is cancelled automatically, its reserved stock goes back on sale and any
        gift-card balance is returned. Payments that arrive later are still recorded, and you&apos;ll get an alert to restore or refund.
      </p>
      <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
        <label style={{ ...lbl, minWidth: 240 }}>
          Cancel unpaid orders after
          <select style={input} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {choices.map(([m, label]) => (
              <option key={m} value={m}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="shopifyBtnSecondary" disabled={saving || Number(minutes) === Number(value)} onClick={save}>
          {saving ? <Loader2 size={14} /> : null} Save
        </button>
      </div>
    </section>
  );
}

export default function PaymentGatewaysPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null); // { provider, mode, credentials, alertEmail, existing }

  const load = useCallback(async () => {
    try {
      const res = await apiFetch("/api/v1/payment-gateways");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(json, "Could not load payment settings."));
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const currency = data?.currencyCode || "USD";
  const money = (minor, cur) => formatTenantMoney(Number(minor || 0) / 100, cur || currency);
  const connected = (provider) => data?.gateways?.find((g) => g.provider === provider);

  function openForm(entry) {
    const existing = connected(entry.provider);
    setNotice("");
    setError("");
    setForm({
      provider: entry.provider,
      entry,
      existing,
      mode: existing?.mode || "test",
      alertEmail: existing?.alertEmail || "",
      credentials: Object.fromEntries(entry.fields.map((f) => [f.key, ""])),
    });
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/api/v1/payment-gateways", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: form.provider,
          mode: form.mode,
          credentials: form.credentials,
          alertEmail: form.alertEmail,
          isActive: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(json, "Could not connect."));
      setNotice(`${form.entry.label} connected in ${form.mode === "live" ? "LIVE" : "test"} mode. Customers can now pay online.`);
      setForm(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function patch(g, body, message) {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/api/v1/payment-gateways/${g.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(json, "Could not update."));
      setNotice(message);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect(g) {
    if (!window.confirm(`Disconnect ${g.label}? Customers won't be able to pay with it. Your saved keys will be deleted.`)) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/api/v1/payment-gateways/${g.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(json, "Could not disconnect."));
      setNotice(`${g.label} disconnected.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div style={card} aria-busy="true">
        <div className="adminSkeleton" style={{ height: 22, width: "40%" }} />
        <div className="adminSkeleton" style={{ height: 140, borderRadius: 10 }} />
      </div>
    );
  }

  const activeCount = (data?.gateways || []).filter((g) => g.isActive).length;

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {error && <div className="adminErrorBanner">{error}</div>}
      {notice && (
        <div style={{ background: "var(--dash-accent-soft, #fbf1eb)", border: "1px solid var(--dash-border, #f4d9ca)", color: "var(--dash-accent-ink, #9a3d15)", padding: "11px 14px", borderRadius: 10, fontSize: 13, fontWeight: 600 }}>
          {notice}
        </div>
      )}

      <section style={card}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 750, color: "var(--dash-ink, #141413)", display: "flex", alignItems: "center", gap: 8 }}>
            <CreditCard size={17} color="#c4511f" /> Online payments
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--dash-muted, #66645e)", maxWidth: 680 }}>
            Connect your own payment account. Paste the API keys from your gateway dashboard and money goes straight to you.
            An order is marked <b>paid</b> only after the gateway confirms it, and you get a dashboard alert + email for every payment.
          </p>
          <p style={{ margin: "8px 0 0", fontSize: 12.5, fontWeight: 650, color: activeCount ? "var(--dash-accent-ink, #9a3d15)" : "var(--dash-accent-ink, #b3491b)" }}>
            {activeCount ? `${activeCount} payment method${activeCount > 1 ? "s" : ""} live at checkout.` : "No gateway connected — checkout offers COD / bank transfer only."}
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
          {(data?.catalog || []).map((entry) => {
            const g = connected(entry.provider);
            return (
              <div key={entry.provider} style={{ border: g?.isActive ? "1.5px solid var(--dash-border-strong, #bdc9b7)" : "1px solid var(--dash-border, #e9e2d8)", borderRadius: 12, padding: 14, display: "grid", gap: 8, alignContent: "start", opacity: entry.supportsStoreCurrency ? 1 : 0.6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 15 }}>{entry.label}</strong>
                  {g ? (
                    <span style={g.isActive ? pill("#fbf1eb", "#9a3d15") : pill("#f3eee5", "#66645e")}>
                      {g.isActive ? (g.mode === "live" ? "LIVE" : "TEST") : "OFF"}
                    </span>
                  ) : null}
                </div>
                <span style={{ fontSize: 12.5, color: "var(--dash-muted, #66645e)" }}>{entry.tagline}</span>
                {!entry.supportsStoreCurrency && (
                  <span style={{ fontSize: 12, color: "var(--dash-accent-ink, #b3491b)" }}>Doesn&apos;t support {currency}.</span>
                )}
                {g && (
                  <div style={{ fontSize: 12, color: "var(--dash-muted, #66645e)", display: "grid", gap: 3 }}>
                    {Object.entries(g.credentialHints || {}).map(([k, v]) => (
                      <span key={k} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <KeyRound size={11} /> {entry.fields.find((f) => f.key === k)?.label?.split(" (")[0] || k}: <code>{v}</code>
                      </span>
                    ))}
                    {g.lastPaymentAt && <span>Last payment {new Date(g.lastPaymentAt).toLocaleString()}</span>}
                  </div>
                )}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                  <button type="button" className={g ? "shopifyRowBtn" : "shopifyBtnPrimary"} disabled={busy || !entry.supportsStoreCurrency} onClick={() => openForm(entry)}>
                    <Plug size={12} /> {g ? "Update keys" : "Connect"}
                  </button>
                  {g && (
                    <>
                      <button
                        type="button"
                        className="shopifyRowBtn"
                        disabled={busy}
                        onClick={() => patch(g, { isActive: !g.isActive }, `${g.label} ${g.isActive ? "turned off" : "turned on"}.`)}
                      >
                        <Power size={12} /> {g.isActive ? "Turn off" : "Turn on"}
                      </button>
                      <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => disconnect(g)} aria-label={`Disconnect ${g.label}`}>
                        <Trash2 size={12} />
                      </button>
                    </>
                  )}
                </div>
                {g?.webhookUrl && (
                  <div style={{ fontSize: 11.5, color: "var(--dash-muted, #66645e)", display: "grid", gap: 4 }}>
                    Webhook URL (optional, for instant confirmation):
                    <button
                      type="button"
                      className="shopifyRowBtn"
                      style={{ justifyContent: "flex-start", fontFamily: "monospace", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      onClick={() => navigator.clipboard?.writeText(g.webhookUrl).then(() => setNotice("Webhook URL copied."))}
                      title={g.webhookUrl}
                    >
                      <Copy size={11} /> {g.webhookUrl}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {form && (
        <form onSubmit={save} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>
              {form.existing ? `Update ${form.entry.label}` : `Connect ${form.entry.label}`}
            </h3>
            <a href={form.entry.docsUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, display: "inline-flex", gap: 4, alignItems: "center" }}>
              Where do I find my keys? <ExternalLink size={12} />
            </a>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            {["test", "live"].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setForm({ ...form, mode: m })}
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 10,
                  cursor: "pointer",
                  fontWeight: 700,
                  fontSize: 13,
                  border: form.mode === m ? "1.5px solid #c4511f" : "1px solid var(--dash-border, #e9e2d8)",
                  background: form.mode === m ? "var(--dash-accent-soft, #fbf1eb)" : "var(--dash-surface, #fff)",
                  color: form.mode === m ? "var(--dash-accent-ink, #9a3d15)" : "var(--dash-ink-2, #353431)",
                }}
              >
                {m === "test" ? "Test / sandbox (no real money)" : "Live (real payments)"}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {form.entry.fields.map((f) => (
              <label key={f.key} style={lbl}>
                <span>
                  {f.label} {f.required ? <span style={{ color: "var(--dash-danger, #c5283d)" }}>*</span> : <span style={{ color: "var(--dash-faint, #959188)", fontWeight: 500 }}>(optional)</span>}
                </span>
                <input
                  style={input}
                  type={f.secret ? "password" : "text"}
                  autoComplete="off"
                  spellCheck={false}
                  required={f.required && !form.existing}
                  placeholder={form.existing?.credentialHints?.[f.key] ? `Saved: ${form.existing.credentialHints[f.key]} — leave blank to keep` : ""}
                  value={form.credentials[f.key]}
                  onChange={(e) => setForm({ ...form, credentials: { ...form.credentials, [f.key]: e.target.value } })}
                />
                {f.help && <span style={{ fontSize: 11.5, fontWeight: 500, color: "var(--dash-muted, #66645e)" }}>{f.help}</span>}
              </label>
            ))}
            <label style={lbl}>
              <span>Payment alert email <span style={{ color: "var(--dash-faint, #959188)", fontWeight: 500 }}>(optional)</span></span>
              <input style={input} type="email" placeholder="Defaults to the store / owner email" value={form.alertEmail} onChange={(e) => setForm({ ...form, alertEmail: e.target.value })} />
            </label>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: "var(--dash-muted, #66645e)" }}>
            Keys are encrypted before they are stored and are never shown again in full. We check them with {form.entry.label} where possible before saving.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="shopifyBtnPrimary" disabled={busy}>
              {busy ? <Loader2 size={14} /> : <CheckCircle2 size={14} />} {form.existing ? "Save" : "Connect"} {form.entry.label}
            </button>
            <button type="button" className="shopifyBtnSecondary" onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <TimeoutSetting
        value={data?.unpaidTimeoutMinutes || 60}
        onSaved={(m) => {
          setNotice(`Unpaid online orders will now be cancelled after ${m} minutes.`);
          load();
        }}
        onError={setError}
      />

      <section style={card}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Recent online payments</h3>
        {(data?.recent || []).length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "var(--dash-muted, #66645e)" }}>No online payments yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "var(--dash-muted, #66645e)", fontSize: 12 }}>
                  <th style={{ padding: "6px 8px" }}>Order</th>
                  <th style={{ padding: "6px 8px" }}>Gateway</th>
                  <th style={{ padding: "6px 8px" }}>Amount</th>
                  <th style={{ padding: "6px 8px" }}>Status</th>
                  <th style={{ padding: "6px 8px" }}>When</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((p) => (
                  <tr key={p.id} style={{ borderTop: "1px solid var(--dash-border, #f3eee5)" }}>
                    <td style={{ padding: "8px" }}>{p.orderNumber}</td>
                    <td style={{ padding: "8px", textTransform: "capitalize" }}>
                      {p.provider}
                      {p.mode === "test" ? <span style={{ color: "var(--dash-faint, #959188)" }}> · test</span> : null}
                    </td>
                    <td style={{ padding: "8px", fontWeight: 650 }}>{money(p.amountMinor, p.currencyCode)}</td>
                    <td style={{ padding: "8px" }}>
                      <span style={STATUS_STYLE[p.status] || STATUS_STYLE.pending} title={p.failureReason || ""}>{p.status.toUpperCase()}</span>
                    </td>
                    <td style={{ padding: "8px", color: "var(--dash-muted, #66645e)" }}>{new Date(p.paidAt || p.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
