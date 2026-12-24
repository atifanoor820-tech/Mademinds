"use client";

/**
 * Shared building blocks for the Phase 13 (Shopify parity) admin screens:
 * collections, reviews, gift cards, discounts, draft orders, online store,
 * custom fields, sales channels and email templates.
 */
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";

export async function api(path, { method = "GET", body } = {}) {
  const res = await apiFetch(`/api/v1/${path.replace(/^\//, "")}`, {
    method,
    cache: "no-store",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(extractApiError(data, `Request failed (${res.status}).`));
    err.details = data?.error?.details || data?.details || data?.errors || null;
    err.status = res.status;
    throw err;
  }
  return data;
}

/** GET + reload helper with loading/error state (never leaks stale data across path changes). */
export function useApiResource(path, { skip = false } = {}) {
  const [state, setState] = useState({ path: skip ? "" : path, data: null, loading: !skip, error: "" });
  const reload = useCallback(async () => {
    if (!path || skip) return;
    setState((prev) => ({
      path,
      data: prev.path === path ? prev.data : null,
      loading: true,
      error: "",
    }));
    try {
      const next = await api(path);
      setState({ path, data: next, loading: false, error: "" });
    } catch (e) {
      setState((prev) => ({
        path,
        data: prev.path === path ? prev.data : null,
        loading: false,
        error: e.message,
      }));
    }
  }, [path, skip]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setData = useCallback(
    (next) => {
      setState((prev) => ({
        ...prev,
        path,
        data: typeof next === "function" ? next(prev.data) : next,
      }));
    },
    [path],
  );

  const isStalePath = !skip && Boolean(path) && state.path !== path;
  return {
    data: isStalePath ? null : state.data,
    loading: skip ? false : isStalePath || state.loading,
    error: isStalePath ? "" : state.error,
    reload,
    setData,
  };
}

let storeInfoCache = null;
/** Active store basics (currency, public slug) shared by all screens. */
export function useStoreInfo() {
  const [info, setInfo] = useState(storeInfoCache);
  useEffect(() => {
    let alive = true;
    api("storefront/info")
      .then((d) => {
        storeInfoCache = d.storefront || null;
        if (alive) setInfo(storeInfoCache);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

export function money(minor, currency) {
  return formatTenantMoney(Number(minor || 0) / 100, currency || undefined);
}

export const toMinor = (major) => Math.round(Number(major || 0) * 100);
export const toMajor = (minor) => (Number(minor || 0) / 100).toString();

export function fmtDate(v, withTime = false) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return withTime
    ? d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : d.toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** <input type="datetime-local"> value <-> ISO string */
export const isoToLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const localInputToIso = (v) => (v ? new Date(v).toISOString() : null);

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="wsPageHeader">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="wsPageActions">{children}</div>}
    </div>
  );
}

export function Banners({ error, notice, onClear }) {
  return (
    <>
      {error && (
        <div className="adminErrorBanner" role="alert">
          {error}
          {onClear && (
            <button type="button" className="pcBannerClose" onClick={onClear} aria-label="Dismiss">
              <X size={13} />
            </button>
          )}
        </div>
      )}
      {notice && (
        <div className="wsNoticeBanner" role="status">
          {notice}
        </div>
      )}
    </>
  );
}

export function SubTabs({ tabs, active, onChange }) {
  return (
    <div className="wsSubTabBar" role="tablist">
      {tabs.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active === t.id}
            className={`wsSubTab ${active === t.id ? "isActive" : ""}`}
            onClick={() => onChange(t.id)}
          >
            {Icon && <Icon size={14} />} {t.label}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ title, onClose, children, width = 560, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="pcModalOverlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="adminCard pcModal" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="pcModalHead">
          <h3>{title}</h3>
          <button type="button" className="shopifyRowBtn" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>
        <div className="pcModalBody">{children}</div>
        {footer && <div className="pcModalFoot">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, children, span = 1 }) {
  return (
    <label className="shopifyFieldLabel pcField" style={span > 1 ? { gridColumn: `span ${span}` } : undefined}>
      <span>{label}</span>
      {children}
      {hint && <small className="pcHint">{hint}</small>}
    </label>
  );
}

const BADGE_TONES = {
  active: "activeStatus",
  approved: "activeStatus",
  published: "activeStatus",
  completed: "delivered",
  enabled: "activeStatus",
  pending: "pending",
  open: "pending",
  scheduled: "pending",
  invoice_sent: "confirmed",
  draft: "draft",
  paused: "draft",
  disabled: "archived",
  rejected: "archived",
  spam: "archived",
  expired: "archived",
  cancelled: "cancelled",
  archived: "archived",
};

export function Badge({ status, children }) {
  const tone = BADGE_TONES[status] || "draft";
  return <span className={`statusBadge ${tone}`}>{children || String(status || "").replace(/_/g, " ")}</span>;
}

export function Card({ title, subtitle, actions, children, style }) {
  return (
    <section className="adminCard pcCard" style={style}>
      {(title || actions) && (
        <div className="pcCardHead">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="pcCardActions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="unifiedEmptyState">
      {Icon && (
        <div className="emptyStateIcon">
          <Icon />
        </div>
      )}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function TableSkeleton({ rows = 4, cols = 4 }) {
  return (
    <div style={{ display: "grid", gap: "10px", padding: "8px 0" }} aria-busy="true" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          style={{
            display: "grid",
            gridTemplateColumns: `2fr repeat(${Math.max(1, cols - 1)}, 1fr)`,
            gap: "12px",
            alignItems: "center",
            padding: "10px 4px",
            borderBottom: "1px solid var(--ws-line-soft)",
          }}
        >
          <div style={{ display: "grid", gap: "6px" }}>
            <div className="adminSkeleton" style={{ height: 14, width: "68%" }} />
            <div className="adminSkeleton" style={{ height: 11, width: "42%" }} />
          </div>
          {Array.from({ length: Math.max(1, cols - 1) }).map((__, c) => (
            <div key={c} className="adminSkeleton" style={{ height: 14, width: c === cols - 2 ? "60%" : "78%" }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function PanelSkeleton({ blocks = 3 }) {
  return (
    <div style={{ display: "grid", gap: "12px", padding: "6px 0" }} aria-busy="true" aria-label="Loading section">
      {Array.from({ length: blocks }).map((_, idx) => (
        <div key={idx} className="adminSkeleton" style={{ height: idx === 0 ? 78 : 48, borderRadius: 10 }} />
      ))}
    </div>
  );
}

export function Stars({ value = 0, size = 14 }) {
  const full = Math.round(Number(value || 0));
  return (
    <span className="pcStars" aria-label={`${value} out of 5 stars`} style={{ fontSize: size }}>
      {"★★★★★".slice(0, full)}
      <span className="pcStarsOff">{"★★★★★".slice(full)}</span>
    </span>
  );
}

export function Stat({ label, value, hint }) {
  return (
    <div className="pcStat">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** Searchable multi-select of catalog products (uses the existing catalog endpoint). */
export function useCatalogProducts() {
  const { data, loading } = useApiResource("catalog");
  const products = (data?.products || []).map((p) => ({
    id: p.id,
    title: p.name || p.title,
    price: Number(p.price || 0),
    image: p.image || (p.images || [])[0] || p.mediaUrls?.[0] || "",
    variants: (p.variants || []).map((v) => ({
      id: v.id,
      title: v.title || v.name || [v.size, v.color].filter(Boolean).join(" / ") || "Default",
      sku: v.sku,
      price: Number(v.price ?? p.price ?? 0),
    })),
  }));
  return { products, loading };
}

export function ProductPicker({ products, selected, onChange, max = 500, placeholder = "Search products…" }) {
  const [q, setQ] = useState("");
  const sel = new Set(selected);
  const filtered = products.filter((p) => p.title.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  return (
    <div className="pcPicker">
      <input className="shopifyInput" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
      <div className="pcPickerList">
        {filtered.length === 0 && <div className="pcMuted" style={{ padding: 10 }}>No products match.</div>}
        {filtered.map((p) => (
          <label key={p.id} className="pcPickerRow">
            <input
              type="checkbox"
              checked={sel.has(p.id)}
              disabled={!sel.has(p.id) && sel.size >= max}
              onChange={(e) => onChange(e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))}
            />
            {p.image ? <img src={p.image} alt="" /> : <span className="pcThumbPh" />}
            <span>{p.title}</span>
          </label>
        ))}
      </div>
      <small className="pcHint">{sel.size} selected</small>
    </div>
  );
}

export function copyText(text) {
  try {
    navigator.clipboard?.writeText(text);
    return true;
  } catch {
    return false;
  }
}

let planCache = null;
/** What the workspace's plan allows. `null` while loading, so screens never flash a wrong "upgrade" note. */
export function usePlan() {
  const [plan, setPlan] = useState(planCache);
  useEffect(() => {
    let alive = true;
    api("billing/summary")
      .then((d) => {
        planCache = { name: d.activePlan?.name || "", entitlements: d.entitlements || {} };
        if (alive) setPlan(planCache);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return plan;
}

/** Shown when the plan does not include a feature. What was set up earlier keeps working. */
export function PlanNote({ plan, feature, children }) {
  const value = plan?.entitlements?.[feature];
  if (!plan || (value !== false && value !== 0)) return null;
  return (
    <div className="pcPlanNote" role="note">
      <span>{children} Your plan is {plan.name}.</span>
      <a className="shopifyRowBtn" href="/settings?tab=billing">See plans</a>
    </div>
  );
}

/** Saves a file that only signed-in staff can fetch. */
export async function downloadFile(path, fileName) {
  const res = await apiFetch(`/api/v1/${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(extractApiError(await res.json().catch(() => ({})), "The file could not be downloaded."));
  const url = URL.createObjectURL(await res.blob());
  const name = fileName || /filename="([^"]+)"/.exec(res.headers.get("content-disposition") || "")?.[1] || "download.csv";
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Runs an action with a busy flag, and shows its message or error. */
export function useAction(onDone) {
  const [state, setState] = useState({ busy: false, error: "", notice: "" });
  async function run(fn, notice = "") {
    setState({ busy: true, error: "", notice: "" });
    try {
      const result = await fn();
      setState({ busy: false, error: "", notice: typeof notice === "function" ? notice(result) : notice });
      onDone?.(result);
      return result;
    } catch (e) {
      setState({ busy: false, error: e.message, notice: "" });
      return null;
    }
  }
  return { ...state, run, clear: () => setState({ busy: false, error: "", notice: "" }) };
}
