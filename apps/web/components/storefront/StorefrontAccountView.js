"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, MapPin, Package, Plus, Trash2, User } from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import StorefrontShell, { StorefrontSkeleton } from "./StorefrontShell";
import { useStoreBase } from "./StoreBase";
import { useStorefrontBootstrap } from "./StorefrontViews";

/* Storefront customer accounts: sign in / sign up, order history, saved addresses, profile. */

const tokenKey = (slug) => `mm-customer-token:${slug}`;

export function readCustomerToken(slug) {
  try {
    return window.localStorage.getItem(tokenKey(slug)) || "";
  } catch {
    return "";
  }
}

function saveCustomerToken(slug, token) {
  try {
    if (token) window.localStorage.setItem(tokenKey(slug), token);
    else window.localStorage.removeItem(tokenKey(slug));
  } catch {
    // storage unavailable
  }
}

async function accountApi(slug, path, { method = "GET", body, token } = {}) {
  const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/account/${path}`, {
    method,
    cache: "no-store",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { "X-Customer-Token": token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || data?.message || "Something went wrong. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}

const money = (minor, code) => formatTenantMoney(Number(minor || 0) / 100, code);

const S = {
  card: { background: "var(--sf-card, #ffffff)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 16, padding: 24 },
  label: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--sf-ink-2, #2d3444)" },
  input: {
    height: 42,
    borderRadius: 10,
    border: "1px solid var(--sf-line-strong, #d1d6e2)",
    padding: "0 12px",
    fontSize: 16,
    color: "var(--sf-ink, #11141c)",
    background: "var(--sf-card, #ffffff)",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  },
  error: { padding: "10px 12px", borderRadius: 10, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: 13 },
  ok: { padding: "10px 12px", borderRadius: 10, background: "#ecf6f3", border: "1px solid #bfe5d9", color: "#006e52", fontSize: 13 },
};

function primaryBtn(accent) {
  return {
    height: 42,
    padding: "0 18px",
    borderRadius: 10,
    border: 0,
    background: accent,
    color: "var(--sf-on-accent, #ffffff)",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  };
}

const ghostBtn = {
  height: 38,
  padding: "0 14px",
  borderRadius: 10,
  border: "1px solid var(--sf-line-strong, #d1d6e2)",
  background: "var(--sf-card, #ffffff)",
  color: "var(--sf-ink-2, #2d3444)",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

// --------------------------------------------------------------------------- sign in / sign up
function AuthCard({ slug, accent, storeName, onSignedIn }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const [notice, setNotice] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "forgot") {
        const d = await accountApi(slug, "forgot-password", { method: "POST", body: { email: form.email } });
        setNotice(d.message || "If an account exists for this email, we've sent a reset link.");
        return;
      }
      const data =
        mode === "login"
          ? await accountApi(slug, "login", { method: "POST", body: { email: form.email, password: form.password } })
          : await accountApi(slug, "register", { method: "POST", body: form });
      saveCustomerToken(slug, data.token);
      onSignedIn(data.token, data.account);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ ...S.card, maxWidth: 440, margin: "0 auto", width: "100%" }}>
      <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em" }}>
        {mode === "login" ? "Sign in" : mode === "forgot" ? "Reset your password" : "Create account"}
      </h1>
      <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--sf-muted, #5a6376)" }}>
        {mode === "login"
          ? `Welcome back to ${storeName}. Track orders and check out faster.`
          : mode === "forgot"
            ? "Enter your account email and we'll send you a link to choose a new password."
            : `Save your addresses and see every order from ${storeName} in one place.`}
      </p>
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        {mode === "register" && (
          <label style={S.label}>
            Full name
            <input style={S.input} required minLength={2} autoComplete="name" value={form.fullName} onChange={set("fullName")} />
          </label>
        )}
        <label style={S.label}>
          Email
          <input style={S.input} type="email" required autoComplete="email" value={form.email} onChange={set("email")} />
        </label>
        {mode === "register" && (
          <label style={S.label}>
            Phone (optional)
            <input style={S.input} type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} />
          </label>
        )}
        {mode !== "forgot" && (
          <label style={S.label}>
            <span style={{ display: "flex", justifyContent: "space-between" }}>
              Password
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setError("");
                  }}
                  style={{ background: "none", border: 0, padding: 0, color: accent, fontWeight: 600, cursor: "pointer", fontSize: 12.5 }}
                >
                  Forgot password?
                </button>
              )}
            </span>
            <input
              style={S.input}
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              placeholder={mode === "register" ? "At least 8 characters" : ""}
              value={form.password}
              onChange={set("password")}
            />
          </label>
        )}
        {error && <div style={S.error}>{error}</div>}
        {notice && <div style={S.ok}>{notice}</div>}
        <button type="submit" disabled={busy} style={{ ...primaryBtn(accent), opacity: busy ? 0.7 : 1 }}>
          {busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "forgot" ? "Send reset link" : "Create account"}
        </button>
      </form>
      <p style={{ margin: "18px 0 0", fontSize: 13.5, color: "var(--sf-muted, #5a6376)", textAlign: "center" }}>
        {mode === "register" ? "Already have an account? " : mode === "forgot" ? "Remembered it? " : "New here? "}
        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
            setNotice("");
          }}
          style={{ background: "none", border: 0, padding: 0, color: accent, fontWeight: 700, cursor: "pointer", fontSize: 13.5 }}
        >
          {mode === "login" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </div>
  );
}

// --------------------------------------------------------------------------- orders
const STATUS_LABEL = {
  pending: "Placed",
  awaiting_confirmation: "Awaiting confirmation",
  confirmed: "Confirmed",
  processing: "Processing",
  ready_to_ship: "Ready to ship",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  delivery_failed: "Delivery failed",
  return_requested: "Return requested",
  returned: "Returned",
  cancelled: "Cancelled",
};

function OrdersTab({ slug, token, accent, onExpired }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    accountApi(slug, "orders", { token })
      .then((d) => setOrders(d.orders || []))
      .catch((err) => (err.status === 401 ? onExpired() : setError(err.message)));
  }, [slug, token, onExpired]);

  if (error) return <div style={S.error}>{error}</div>;
  if (!orders) return <div style={{ color: "var(--sf-muted, #5a6376)", fontSize: 14 }}>Loading orders…</div>;
  if (!orders.length) {
    return (
      <div style={{ textAlign: "center", padding: "36px 12px", color: "var(--sf-muted, #5a6376)" }}>
        <Package size={30} />
        <p style={{ margin: "10px 0 0", fontSize: 14 }}>No orders yet. Orders you place while signed in show up here.</p>
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {orders.map((o) => (
        <div key={o.id} style={{ border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 12, padding: 16, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{o.orderNumber}</div>
              <div style={{ fontSize: 12.5, color: "var(--sf-muted, #5a6376)" }}>{new Date(o.createdAt).toLocaleDateString()}</div>
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "var(--sf-soft, #f4f6fb)", color: "var(--sf-ink-2, #2d3444)" }}>
              {STATUS_LABEL[o.status] || o.status}
            </span>
          </div>
          <div style={{ display: "grid", gap: 4, fontSize: 13.5, color: "var(--sf-ink-2, #2d3444)" }}>
            {o.items.map((it, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span>
                  {it.quantity} × {it.title}
                  {it.variantLabel && it.variantLabel !== "Default" ? ` (${it.variantLabel})` : ""}
                </span>
                <span>{money(it.unitPriceMinor * it.quantity, o.currencyCode)}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: "1px solid var(--sf-line, #eef1f7)", paddingTop: 10, fontSize: 13.5, flexWrap: "wrap" }}>
            <span style={{ color: "var(--sf-muted, #5a6376)" }}>
              Shipping{o.shippingRateName ? ` (${o.shippingRateName})` : ""}: {money(o.shippingMinor, o.currencyCode)}
            </span>
            <strong>Total {money(o.totalMinor, o.currencyCode)}</strong>
          </div>
          <Link href={`/track?ref=${encodeURIComponent(o.orderNumber)}`} style={{ fontSize: 13, color: accent, fontWeight: 700, textDecoration: "none" }}>
            Track this order →
          </Link>
        </div>
      ))}
    </div>
  );
}

// --------------------------------------------------------------------------- addresses
const EMPTY_ADDRESS = { label: "", fullName: "", phone: "", line1: "", line2: "", city: "", postalCode: "", countryCode: "", isDefault: false };

function AddressesTab({ slug, token, accent, account, onSaved }) {
  const [list, setList] = useState(account.addresses || []);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function persist(next) {
    setBusy(true);
    setError("");
    try {
      const data = await accountApi(slug, "addresses", { method: "POST", token, body: { addresses: next } });
      setList(data.account.addresses);
      onSaved(data.account);
      setDraft(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const setD = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {list.length === 0 && !draft && <p style={{ margin: 0, fontSize: 14, color: "var(--sf-muted, #5a6376)" }}>No saved addresses yet.</p>}
      {list.map((a) => (
        <div key={a.id} style={{ border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 12, padding: 14, display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 13.5, lineHeight: 1.55, color: "var(--sf-ink-2, #2d3444)" }}>
            <strong>{a.label || a.fullName || "Address"}</strong>
            {a.isDefault && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: accent }}>DEFAULT</span>}
            <div>{[a.line1, a.line2].filter(Boolean).join(", ")}</div>
            <div>{[a.city, a.postalCode, a.countryCode].filter(Boolean).join(" · ")}</div>
            {a.phone && <div style={{ color: "var(--sf-muted, #5a6376)" }}>{a.phone}</div>}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
            <button type="button" style={ghostBtn} onClick={() => setDraft({ ...EMPTY_ADDRESS, ...a })}>Edit</button>
            <button
              type="button"
              style={ghostBtn}
              aria-label="Delete address"
              disabled={busy}
              onClick={() => persist(list.filter((x) => x.id !== a.id))}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}

      {draft ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const exists = draft.id && list.some((x) => x.id === draft.id);
            let next = exists ? list.map((x) => (x.id === draft.id ? draft : x)) : [...list, draft];
            if (draft.isDefault) next = next.map((x) => ({ ...x, isDefault: x === draft || (draft.id && x.id === draft.id) }));
            persist(next);
          }}
          style={{ border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 12, padding: 16, display: "grid", gap: 12 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
            <label style={S.label}>Label<input style={S.input} placeholder="Home, Office…" value={draft.label} onChange={setD("label")} /></label>
            <label style={S.label}>Full name<input style={S.input} value={draft.fullName} onChange={setD("fullName")} /></label>
            <label style={S.label}>Phone<input style={S.input} type="tel" value={draft.phone} onChange={setD("phone")} /></label>
          </div>
          <label style={S.label}>Address<input style={S.input} required minLength={4} value={draft.line1} onChange={setD("line1")} /></label>
          <label style={S.label}>Apartment, area (optional)<input style={S.input} value={draft.line2} onChange={setD("line2")} /></label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
            <label style={S.label}>City<input style={S.input} required minLength={2} value={draft.city} onChange={setD("city")} /></label>
            <label style={S.label}>Postal code<input style={S.input} value={draft.postalCode} onChange={setD("postalCode")} /></label>
            <label style={S.label}>Country (2 letters)<input style={S.input} maxLength={2} placeholder="PK" value={draft.countryCode} onChange={setD("countryCode")} /></label>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: "var(--sf-ink-2, #2d3444)" }}>
            <input type="checkbox" checked={Boolean(draft.isDefault)} onChange={setD("isDefault")} /> Use as default address
          </label>
          {error && <div style={S.error}>{error}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" disabled={busy} style={primaryBtn(accent)}>{busy ? "Saving…" : "Save address"}</button>
            <button type="button" style={ghostBtn} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        list.length < 10 && (
          <button type="button" style={{ ...ghostBtn, justifySelf: "start" }} onClick={() => setDraft({ ...EMPTY_ADDRESS })}>
            <Plus size={14} /> Add address
          </button>
        )
      )}
      {!draft && error && <div style={S.error}>{error}</div>}
    </div>
  );
}

// --------------------------------------------------------------------------- profile
function ProfileTab({ slug, token, accent, account, onSaved }) {
  const [form, setForm] = useState({ fullName: account.fullName, phone: account.phone, marketingOptIn: account.marketingOptIn });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  async function run(fn, okText) {
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      await fn();
      setMsg({ type: "ok", text: okText });
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 22 }}>
      <form
        style={{ display: "grid", gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const d = await accountApi(slug, "profile", { method: "POST", token, body: form });
            onSaved(d.account);
          }, "Profile saved.");
        }}
      >
        <label style={S.label}>Email<input style={{ ...S.input, background: "var(--sf-soft, #f4f6fb)" }} value={account.email} disabled /></label>
        <label style={S.label}>Full name<input style={S.input} required minLength={2} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
        <label style={S.label}>Phone<input style={S.input} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: "var(--sf-ink-2, #2d3444)" }}>
          <input type="checkbox" checked={form.marketingOptIn} onChange={(e) => setForm({ ...form, marketingOptIn: e.target.checked })} />
          Email me about new products and offers
        </label>
        <button type="submit" disabled={busy} style={{ ...primaryBtn(accent), justifySelf: "start" }}>Save profile</button>
      </form>

      <form
        style={{ display: "grid", gap: 12, borderTop: "1px solid var(--sf-line, #eef1f7)", paddingTop: 18 }}
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await accountApi(slug, "password", { method: "POST", token, body: pw });
            setPw({ currentPassword: "", newPassword: "" });
          }, "Password changed. Other devices were signed out.");
        }}
      >
        <strong style={{ fontSize: 14 }}>Change password</strong>
        <label style={S.label}>Current password<input style={S.input} type="password" required autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></label>
        <label style={S.label}>New password<input style={S.input} type="password" required minLength={8} autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></label>
        <button type="submit" disabled={busy} style={{ ...ghostBtn, justifySelf: "start" }}>Update password</button>
      </form>

      {msg.text && <div style={msg.type === "ok" ? S.ok : S.error}>{msg.text}</div>}
    </div>
  );
}

// --------------------------------------------------------------------------- page
// --------------------------------------------------------------------------- email verification + password reset
function VerifyBanner({ slug, token, accent, email }) {
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [msg, setMsg] = useState("");
  async function resend() {
    setState("sending");
    try {
      await accountApi(slug, "resend-verification", { method: "POST", token });
      setState("sent");
    } catch (err) {
      setMsg(err.message);
      setState("error");
    }
  }
  return (
    <div style={{ ...S.ok, background: "#fff8eb", borderColor: "#f5d9a8", color: "#7a4b00", display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
      <span>
        {state === "sent"
          ? `We sent a new confirmation link to ${email}.`
          : state === "error"
            ? msg
            : `Please confirm your email (${email}) — check your inbox for the link.`}
      </span>
      {state !== "sent" && (
        <button type="button" onClick={resend} disabled={state === "sending"} style={{ ...ghostBtn, height: 32, borderColor: accent, color: accent }}>
          {state === "sending" ? "Sending…" : "Resend link"}
        </button>
      )}
    </div>
  );
}

function tokenFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get("token") || "";
  } catch {
    return "";
  }
}

/** /account/reset and /account/verify — opened from the emailed link. */
export function StorefrontAccountActionView({ slug, action }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontBootstrap(slug);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState(action === "verify" ? "working" : "idle"); // idle | working | done | error
  const [error, setError] = useState("");
  const accountHref = `${base}/account`;

  useEffect(() => {
    const t = tokenFromUrl();
    setToken(t);
    if (action !== "verify") return;
    if (!t) {
      setState("error");
      setError("This confirmation link is incomplete.");
      return;
    }
    accountApi(slug, "verify-email", { method: "POST", body: { token: t } })
      .then(() => setState("done"))
      .catch((err) => {
        setState("error");
        setError(err.message);
      });
  }, [slug, action]);

  async function submitReset(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setState("working");
    try {
      const d = await accountApi(slug, "reset-password", { method: "POST", body: { token, password } });
      saveCustomerToken(slug, d.token);
      setState("done");
      setTimeout(() => window.location.assign(accountHref), 1200);
    } catch (err) {
      setState("idle");
      setError(err.message);
    }
  }

  if (loading) return <StorefrontSkeleton />;
  if (!data?.store) {
    return (
      <div style={{ padding: 48, textAlign: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
        Store not found. <Link href="/">Go home</Link>
      </div>
    );
  }
  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} title={action === "verify" ? "Confirm email" : "Reset password"}>
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "48px 24px 0" }}>
        <div style={{ ...S.card, maxWidth: 440, margin: "0 auto", width: "100%", display: "grid", gap: 14 }}>
          {action === "verify" ? (
            <>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
                {state === "done" ? "Email confirmed" : state === "error" ? "Link not valid" : "Confirming…"}
              </h1>
              {state === "done" && <div style={S.ok}>Thanks! Your email address is confirmed.</div>}
              {state === "error" && <div style={S.error}>{error}</div>}
              <Link href={accountHref} style={{ ...primaryBtn(accent), display: "grid", placeItems: "center", textDecoration: "none" }}>
                Go to my account
              </Link>
            </>
          ) : !token ? (
            <>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Link not valid</h1>
              <div style={S.error}>This reset link is incomplete. Request a new one from the sign-in page.</div>
              <Link href={accountHref} style={{ ...primaryBtn(accent), display: "grid", placeItems: "center", textDecoration: "none" }}>
                Back to sign in
              </Link>
            </>
          ) : (
            <form onSubmit={submitReset} style={{ display: "grid", gap: 14 }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Choose a new password</h1>
              <label style={S.label}>
                New password
                <input style={S.input} type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <label style={S.label}>
                Confirm new password
                <input style={S.input} type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </label>
              {error && <div style={S.error}>{error}</div>}
              {state === "done" && <div style={S.ok}>Password updated — signing you in…</div>}
              <button type="submit" disabled={state !== "idle"} style={{ ...primaryBtn(accent), opacity: state !== "idle" ? 0.7 : 1 }}>
                {state === "working" ? "Saving…" : "Save new password"}
              </button>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--sf-muted, #5a6376)" }}>You&apos;ll be signed out on every other device.</p>
            </form>
          )}
        </div>
      </div>
    </StorefrontShell>
  );
}

export default function StorefrontAccountView({ slug }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontBootstrap(slug);
  const [token, setToken] = useState("");
  const [account, setAccount] = useState(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState("orders");

  const signOutLocal = useCallback(() => {
    saveCustomerToken(slug, "");
    setToken("");
    setAccount(null);
  }, [slug]);

  useEffect(() => {
    const t = readCustomerToken(slug);
    if (!t) {
      setChecking(false);
      return;
    }
    accountApi(slug, "me", { token: t })
      .then((d) => {
        setToken(t);
        setAccount(d.account);
      })
      .catch(() => saveCustomerToken(slug, ""))
      .finally(() => setChecking(false));
  }, [slug]);

  if (loading || checking) return <StorefrontSkeleton />;
  if (!data?.store) {
    return (
      <div style={{ padding: 48, textAlign: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
        Store not found. <Link href="/">Go home</Link>
      </div>
    );
  }

  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";
  const storeName = store?.branding?.brandName || store?.name || "our store";

  async function logout() {
    try {
      await accountApi(slug, "logout", { method: "POST", token });
    } catch {
      // token may already be gone
    }
    signOutLocal();
  }

  const TABS = [
    { key: "orders", label: "Orders", icon: Package },
    { key: "addresses", label: "Addresses", icon: MapPin },
    { key: "profile", label: "Profile", icon: User },
  ];

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} title="My account">
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "40px 24px 0", display: "grid", gap: 20 }}>
        {!account ? (
          <AuthCard
            slug={slug}
            accent={accent}
            storeName={storeName}
            onSignedIn={(t, a) => {
              setToken(t);
              setAccount(a);
            }}
          />
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em" }}>My account</h1>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--sf-muted, #5a6376)" }}>
                  Signed in as {account.fullName || account.email}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Link href={`${base}/products`} style={{ ...ghostBtn, textDecoration: "none" }}>Continue shopping</Link>
                <button type="button" style={ghostBtn} onClick={logout}>
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            </div>

            {account.emailVerified === false && <VerifyBanner slug={slug} token={token} accent={accent} email={account.email} />}

            <div role="tablist" style={{ display: "flex", gap: 6, borderBottom: "1px solid var(--sf-line, #e5e8f0)" }}>
              {TABS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  role="tab"
                  type="button"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "10px 14px",
                    border: 0,
                    background: "none",
                    cursor: "pointer",
                    fontSize: 14,
                    fontWeight: 700,
                    color: tab === key ? accent : "var(--sf-muted, #5a6376)",
                    borderBottom: `2px solid ${tab === key ? accent : "transparent"}`,
                    marginBottom: -1,
                  }}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>

            <div style={S.card}>
              {tab === "orders" && <OrdersTab slug={slug} token={token} accent={accent} onExpired={signOutLocal} />}
              {tab === "addresses" && <AddressesTab slug={slug} token={token} accent={accent} account={account} onSaved={setAccount} />}
              {tab === "profile" && <ProfileTab slug={slug} token={token} accent={accent} account={account} onSaved={setAccount} />}
            </div>
          </>
        )}
      </div>
    </StorefrontShell>
  );
}
