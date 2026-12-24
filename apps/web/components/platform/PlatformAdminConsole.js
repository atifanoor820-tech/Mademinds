"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PLAN_REGIONS, SAAS_PLANS, isUnlimited } from "@commerce-os/shared";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Layers,
  Loader2,
  Palette,
  Power,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { useTenant } from "../../lib/tenantContext";
import SpotlightCard from "../reactbits/SpotlightCard";
import CountUp from "../reactbits/CountUp";
import MarketplaceReview from "./MarketplaceReview";

/** "starter" is what Launch was called before. */
const planCodeOf = (ws) => {
  const code = ws.subscription?.planCode || ws.planTier || "launch";
  return code === "starter" ? "launch" : code;
};

function formatMinor(minor, curr = "USD") {
  return formatTenantMoney(Number(minor || 0) / 100, curr);
}

function Pill({ status }) {
  const styles = {
    active: { bg: "var(--dash-ok-bg, #edf1ea)", color: "var(--dash-ok, #5c6e54)", border: "var(--dash-border-strong, #dee5db)" },
    paid: { bg: "var(--dash-ok-bg, #edf1ea)", color: "var(--dash-ok, #5c6e54)", border: "var(--dash-border-strong, #dee5db)" },
    trialing: { bg: "var(--dash-accent-soft, #fdf3ee)", color: "var(--dash-accent-ink, #9a3d15)", border: "#e9a47f" },
    under_review: { bg: "var(--dash-accent-soft, #fbf1eb)", color: "var(--dash-accent-ink, #9a3d15)", border: "var(--dash-border, #f7e3d7)" },
    pending: { bg: "var(--dash-surface-2, #faf8f4)", color: "var(--dash-muted, #5c4b43)", border: "var(--dash-border-strong, #dccab8)" },
    suspended: { bg: "var(--dash-danger-bg, #fff1f2)", color: "var(--dash-danger, #be123c)", border: "#fecdd3" },
    rejected: { bg: "var(--dash-danger-bg, #fff1f2)", color: "var(--dash-danger, #be123c)", border: "#fecdd3" },
    past_due: { bg: "var(--dash-danger-bg, #fff1f2)", color: "var(--dash-danger, #be123c)", border: "#fecdd3" },
    cancelled: { bg: "var(--dash-surface-2, #faf8f4)", color: "var(--dash-muted, #74635a)", border: "var(--dash-border-strong, #dccab8)" },
  };
  const s = styles[String(status || "").toLowerCase()] || styles.pending;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 9px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 650,
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        textTransform: "capitalize",
        whiteSpace: "nowrap",
      }}
    >
      {String(status || "unknown").replaceAll("_", " ")}
    </span>
  );
}

function UsageBar({ used = 0, max = 1, label }) {
  const safeMax = Math.max(Number(max || 1), 1);
  const pct = Math.min(100, Math.round((Number(used || 0) / safeMax) * 100));
  const warn = pct >= 85;
  return (
    <div style={{ display: "grid", gap: "3px", minWidth: "110px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--dash-muted, #5c4b43)" }}>
        <span>{label}</span>
        <strong style={{ color: warn ? "var(--dash-danger, #be123c)" : "var(--dash-ink, #20201e)", fontVariantNumeric: "tabular-nums" }}>
          {used}/{max ?? "—"}
        </strong>
      </div>
      <div style={{ height: "5px", borderRadius: "999px", background: "var(--dash-surface-2, #f4ede3)", overflow: "hidden" }}>
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            borderRadius: "999px",
            background: warn ? "#dc2626" : "#c4511f",
          }}
        />
      </div>
    </div>
  );
}

export default function PlatformAdminConsole() {
  const tenant = useTenant();
  // Same light/dark choice as the dashboard (set there, kept in this browser)
  const [dashTheme, setDashTheme] = useState("dark");
  useEffect(() => {
    setDashTheme(document.documentElement.getAttribute("data-dash-theme") === "light" ? "light" : "dark");
  }, []);
  const [tab, setTab] = useState("workspaces"); // "workspaces" | "invoices" | "plans" | "themes" | "settings"
  const [overview, setOverview] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [billingSettings, setBillingSettings] = useState({
    bankAccountTitle: "",
    bankName: "",
    accountNumber: "",
    iban: "",
    swiftBic: "",
    instructions: "",
    cardGatewayEnabled: true,
    bankTransferEnabled: true,
  });

  const [wsSearch, setWsSearch] = useState("");
  const [wsStatus, setWsStatus] = useState("all");
  const [invStatus, setInvStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Workspace governance modal
  const [editingWs, setEditingWs] = useState(null);
  const [editForm, setEditForm] = useState({
    status: "active",
    planCode: "launch",
    subscriptionStatus: "active",
    billingCycle: "monthly",
    maxStores: 2,
    maxMembers: 5,
    maxMonthlyOrders: 1500,
    extendDays: "",
  });

  // Reject reason modal
  const [rejectingInvoice, setRejectingInvoice] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const isSuperAdmin = Boolean(tenant?.user?.isPlatformSuperAdmin);

  const loadAll = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [ovRes, wsRes, invRes, cfgRes] = await Promise.all([
        apiFetch("/api/v1/platform/overview", { cache: "no-store" }),
        apiFetch(
          `/api/v1/platform/workspaces?search=${encodeURIComponent(wsSearch)}&status=${encodeURIComponent(wsStatus)}`,
          { cache: "no-store" },
        ),
        apiFetch(`/api/v1/platform/invoices?status=${encodeURIComponent(invStatus)}`, { cache: "no-store" }),
        apiFetch("/api/v1/platform/billing-settings", { cache: "no-store" }),
      ]);

      const [ov, ws, inv, cfg] = await Promise.all([
        ovRes.json().catch(() => ({})),
        wsRes.json().catch(() => ({})),
        invRes.json().catch(() => ({})),
        cfgRes.json().catch(() => ({})),
      ]);

      if (!ovRes.ok) throw new Error(extractApiError(ov, "Unable to load platform overview."));
      setOverview(ov.metrics || null);
      if (wsRes.ok) setWorkspaces(ws.workspaces || []);
      if (invRes.ok) setInvoices(inv.invoices || []);
      if (cfgRes.ok && cfg.settings) {
        setBillingSettings({
          bankAccountTitle: cfg.settings.bankAccountTitle || "",
          bankName: cfg.settings.bankName || "",
          accountNumber: cfg.settings.accountNumber || "",
          iban: cfg.settings.iban || "",
          swiftBic: cfg.settings.swiftBic || "",
          instructions: cfg.settings.instructions || "",
          cardGatewayEnabled: cfg.settings.cardGatewayEnabled !== false,
          bankTransferEnabled: cfg.settings.bankTransferEnabled !== false,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, wsSearch, wsStatus, invStatus]);

  useEffect(() => {
    if (tenant?.loading) return;
    loadAll();
  }, [tenant?.loading, loadAll]);

  const planSubscriberCounts = useMemo(() => {
    const counts = {};
    for (const ws of workspaces) {
      const code = planCodeOf(ws);
      counts[code] = (counts[code] || 0) + 1;
    }
    return counts;
  }, [workspaces]);

  function openWorkspaceEditor(ws) {
    setEditingWs(ws);
    setEditForm({
      status: ws.status || "active",
      planCode: planCodeOf(ws),
      subscriptionStatus: ws.subscription?.status || "active",
      billingCycle: ws.subscription?.billingCycle || "monthly",
      maxStores: ws.subscription?.maxStores ?? 2,
      maxMembers: ws.subscription?.maxMembers ?? 5,
      maxMonthlyOrders: ws.subscription?.maxMonthlyOrders ?? 1500,
      extendDays: "",
    });
  }

  function applyPlanPreset(planCode) {
    const def = SAAS_PLANS[planCode];
    if (!def) return;
    setEditForm((f) => ({
      ...f,
      planCode,
      maxStores: def.limits.maxStores,
      maxMembers: def.limits.maxMembers,
      maxMonthlyOrders: def.limits.maxMonthlyOrders,
    }));
  }

  async function handleQuickToggleStatus(ws) {
    if (busy) return;
    const nextStatus = ws.status === "suspended" ? "active" : "suspended";
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`/api/v1/platform/workspaces/${ws.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to update workspace status."));
      setNotice(`Workspace "${ws.name}" is now ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveWorkspaceGovernance(e) {
    e.preventDefault();
    if (!editingWs || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        status: editForm.status,
        planCode: editForm.planCode,
        subscriptionStatus: editForm.subscriptionStatus,
        billingCycle: editForm.billingCycle,
        maxStores: Number(editForm.maxStores),
        maxMembers: Number(editForm.maxMembers),
        maxMonthlyOrders: Number(editForm.maxMonthlyOrders),
        ...(editForm.extendDays ? { extendDays: Number(editForm.extendDays) } : {}),
      };
      const res = await apiFetch(`/api/v1/platform/workspaces/${editingWs.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to update workspace."));
      setEditingWs(null);
      setNotice(`Updated workspace "${editingWs.name}" cleanly.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewInvoice(invoice, action, reason = "") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`/api/v1/platform/invoices/${invoice.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(reason ? { rejectionReason: reason } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, `Unable to ${action} invoice.`));
      setRejectingInvoice(null);
      setRejectReason("");
      setNotice(
        action === "approve"
          ? `Approved invoice ${invoice.invoiceNumber} — ${invoice.workspaceName} is now on ${invoice.planCode} plan.`
          : `Rejected invoice ${invoice.invoiceNumber}.`,
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBillingSettings(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/platform/billing-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(billingSettings),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to save payment settings."));
      setNotice("Platform bank transfer & card payment settings saved.");
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (tenant?.loading) {
    return (
      <main className="adminShell" data-theme={dashTheme} style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "1fr", placeItems: "center", background: "var(--dash-surface-2, #faf8f4)", color: "var(--dash-muted, #74635a)" }}>
        <span>
          <Loader2 size={18} style={{ verticalAlign: "middle", marginRight: "8px" }} />
          Loading MadeMinds Platform Console...
        </span>
      </main>
    );
  }

  if (!tenant?.authenticated) {
    return (
      <main className="adminShell" data-theme={dashTheme} style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "1fr", placeItems: "center", background: "var(--dash-surface-2, #faf8f4)", padding: "24px" }}>
        <div
          style={{
            maxWidth: 440,
            width: "100%",
            background: "var(--dash-surface-2, #fffdf9)",
            border: "1px solid var(--dash-border, #eadfd3)",
            borderRadius: 16,
            padding: 32,
            textAlign: "center",
            display: "grid",
            gap: 14,
            boxShadow: "0 18px 40px -20px rgba(32, 32, 30, 0.16)",
          }}
        >
          <img src="/mark.png" alt="MadeMinds" style={{ width: 40, height: 40, borderRadius: 10, margin: "0 auto" }} />
          <h1 style={{ margin: 0, fontSize: 21, color: "var(--dash-ink, #20201e)", fontFamily: "var(--font-display)" }}>
            MadeMinds Platform Super-Admin
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--dash-muted, #74635a)" }}>
            Sign in with your MadeMinds Platform Super-Admin account to manage all brand workspaces, subscriptions, plans, and payments.
          </p>
          <a href="/login?next=/platform" className="shopifyBtnPrimary" style={{ justifyContent: "center", padding: "10px 18px" }}>
            Sign In to Platform Console
          </a>
        </div>
      </main>
    );
  }

  if (!isSuperAdmin) {
    return (
      <main className="adminShell" data-theme={dashTheme} style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "1fr", placeItems: "center", background: "var(--dash-surface-2, #faf8f4)", padding: "24px" }}>
        <div
          style={{
            maxWidth: 460,
            width: "100%",
            background: "var(--dash-surface-2, #fffdf9)",
            border: "1px solid var(--dash-border, #eadfd3)",
            borderRadius: 16,
            padding: 32,
            textAlign: "center",
            display: "grid",
            gap: 14,
            boxShadow: "0 18px 40px -20px rgba(32, 32, 30, 0.16)",
          }}
        >
          <ShieldAlert size={36} color="#dc2626" style={{ margin: "0 auto" }} />
          <h1 style={{ margin: 0, fontSize: 21, color: "var(--dash-ink, #20201e)", fontFamily: "var(--font-display)" }}>
            Platform Super-Admin Only
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--dash-muted, #74635a)", lineHeight: 1.5 }}>
            Your account ({tenant.user?.email}) does not have Platform Super-Admin privileges. Return to your brand workspace to manage your stores and billing.
          </p>
          <a href="/workspace" className="shopifyBtnPrimary" style={{ justifyContent: "center", padding: "10px 18px" }}>
            Return to My Workspace
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="adminShell" data-theme={dashTheme} style={{ minHeight: "100vh", display: "block", background: "var(--dash-bg, #faf8f4)", color: "var(--dash-ink, #20201e)", fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>
      {/* Top Header */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          height: "62px",
          padding: "0 28px",
          background: "var(--dash-topbar-bg, rgba(255, 253, 249, 0.94))",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--dash-border, #eadfd3)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <img src="/mark.png" alt="MadeMinds" style={{ width: 30, height: 30, borderRadius: 8 }} />
          <div>
            <div style={{ fontSize: "15.5px", fontWeight: 750, color: "var(--dash-ink, #20201e)", letterSpacing: "-0.02em", fontFamily: "var(--font-display)" }}>
              MadeMinds Platform Super-Admin
            </div>
            <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #74635a)" }}>
              Manage all workspaces, subscriptions, SaaS plans &amp; payment approvals
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button type="button" className="shopifyBtnSecondary" onClick={loadAll} disabled={loading}>
            <RefreshCw size={13} /> Refresh
          </button>
          <a href="/workspace" className="shopifyBtnPrimary" style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: 34, padding: "0 14px" }}>
            <ArrowLeft size={13} /> Back to Workspace
          </a>
        </div>
      </header>

      <div style={{ maxWidth: "1340px", margin: "0 auto", padding: "26px 32px 52px", display: "grid", gap: "20px" }}>
        {error && <div className="adminErrorBanner">{error}</div>}
        {notice && (
          <div className="wsNoticeBanner" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={16} /> <span>{notice}</span>
          </div>
        )}

        {/* KPI Spotlight Cards */}
        <section className="dashboardWorkspaceKpis" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <SpotlightCard theme={dashTheme} spotlightColor="#c4511f" intensity={0.18} borderGlow={0.75} className="dashboardWorkspaceKpiCard ordersKpi mmSpotKpi">
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">Brand Workspaces</span>
              <div className="dashboardWorkspaceKpiIcon orders"><Building2 size={15} /></div>
            </div>
            <div className="dashboardWorkspaceKpiValue">
              <CountUp to={Number(overview?.totalWorkspaces || 0)} separator="," duration={0.8} trigger="mount" />
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <span className="dashboardWorkspaceTrendBadge neutral">
                {overview?.activePaidSubscriptions ?? 0} paid · {overview?.trialingSubscriptions ?? 0} trial
              </span>
            </div>
          </SpotlightCard>

          <SpotlightCard theme={dashTheme} spotlightColor="#c4511f" intensity={0.18} borderGlow={0.75} className="dashboardWorkspaceKpiCard receivableKpi mmSpotKpi">
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">Pending Bank Transfers</span>
              <div className="dashboardWorkspaceKpiIcon receivable"><Receipt size={15} /></div>
            </div>
            <div className="dashboardWorkspaceKpiValue" style={{ color: (overview?.pendingBankTransfers || 0) > 0 ? "var(--dash-accent-ink, #9a3d15)" : "var(--dash-ink, #20201e)" }}>
              <CountUp to={Number(overview?.pendingBankTransfers || 0)} separator="," duration={0.8} trigger="mount" />
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <span className="dashboardWorkspaceKpiHint">Awaiting Super-Admin approval</span>
            </div>
          </SpotlightCard>

          <SpotlightCard theme={dashTheme} spotlightColor="#c4511f" intensity={0.18} borderGlow={0.75} className="dashboardWorkspaceKpiCard salesKpi mmSpotKpi">
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">Estimated MRR (USD)</span>
              <div className="dashboardWorkspaceKpiIcon sales"><Sparkles size={15} /></div>
            </div>
            <div className="dashboardWorkspaceKpiValue">
              <CountUp to={Number(overview?.estimatedMrrUsdMinor || 0) / 100} prefix="$" separator="," duration={0.9} trigger="mount" />
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <span className="dashboardWorkspaceKpiHint">Active recurring subscriptions</span>
            </div>
          </SpotlightCard>

          <SpotlightCard theme={dashTheme} spotlightColor="#c4511f" intensity={0.18} borderGlow={0.75} className="dashboardWorkspaceKpiCard cashKpi mmSpotKpi">
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">Collected Revenue</span>
              <div className="dashboardWorkspaceKpiIcon cash"><CreditCard size={15} /></div>
            </div>
            <div className="dashboardWorkspaceKpiValue">
              <CountUp to={Number(overview?.paidRevenueUsdMinor || 0) / 100} prefix="$" separator="," duration={0.9} trigger="mount" />
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <span className="dashboardWorkspaceKpiHint">+ {formatMinor(overview?.paidRevenuePkrMinor || 0, "PKR")} PKR</span>
            </div>
          </SpotlightCard>

          <SpotlightCard theme={dashTheme} spotlightColor="#c4511f" intensity={0.18} borderGlow={0.75} className="dashboardWorkspaceKpiCard aovKpi mmSpotKpi">
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">Platform Scale</span>
              <div className="dashboardWorkspaceKpiIcon aov"><Layers size={15} /></div>
            </div>
            <div className="dashboardWorkspaceKpiValue">
              <CountUp to={Number(overview?.totalStores || 0)} separator="," duration={0.8} trigger="mount" />{" "}
              <small style={{ fontSize: "14px", fontWeight: 500, color: "var(--dash-muted, #74635a)" }}>stores</small>
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <span className="dashboardWorkspaceKpiHint">
                {overview?.totalUsers ?? 0} users · {overview?.monthlyPlatformOrders ?? 0} orders/mo
              </span>
            </div>
          </SpotlightCard>
        </section>

        {/* Navigation Tabs */}
        <div className="wsSubTabBar">
          {[
            { id: "workspaces", label: `Workspaces & Subscriptions (${workspaces.length})`, icon: Building2 },
            {
              id: "invoices",
              label: `Payments & Bank Approvals${overview?.pendingBankTransfers ? ` (${overview.pendingBankTransfers} Pending)` : ""}`,
              icon: Receipt,
            },
            { id: "plans", label: "SaaS Plans & Quotas", icon: Layers },
            { id: "themes", label: "Theme marketplace", icon: Palette },
            { id: "settings", label: "Payment Gateway & Bank", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`wsSubTab ${active ? "isActive" : ""}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>

        {tab === "themes" && <MarketplaceReview />}

        {/* TAB 1: BRAND WORKSPACES */}
        {tab === "workspaces" && (
          <section className="adminCard" style={{ padding: "20px", display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1 1 260px", maxWidth: "380px", background: "var(--dash-surface-2, #faf8f4)", border: "1px solid var(--dash-border-strong, #dccab8)", borderRadius: "9px", padding: "0 11px" }}>
                <Search size={14} color="#74635a" />
                <input
                  value={wsSearch}
                  onChange={(e) => setWsSearch(e.target.value)}
                  placeholder="Search brand name, slug, or plan..."
                  style={{ border: "none", outline: "none", background: "transparent", padding: "8px 0", width: "100%", fontSize: "13px", color: "var(--dash-ink, #20201e)" }}
                />
              </div>
              <select className="shopifySelect" value={wsStatus} onChange={(e) => setWsStatus(e.target.value)} style={{ height: "36px", padding: "0 10px" }}>
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="trialing">Trialing</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table className="adminTable" style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Workspace</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Plan &amp; Billing</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Usage Quotas</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Status</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Period End</th>
                    <th style={{ textAlign: "right", padding: "10px 12px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workspaces.map((ws) => (
                    <tr key={ws.id} style={{ borderBottom: "1px solid var(--dash-border, #f4ede3)" }}>
                      <td style={{ padding: "12px" }}>
                        <strong style={{ color: "var(--dash-ink, #20201e)" }}>{ws.name}</strong>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #74635a)" }}>
                          {ws.slug} · {ws.defaultCurrency}
                        </div>
                      </td>
                      <td style={{ padding: "12px", textTransform: "capitalize" }}>
                        <strong style={{ color: "var(--dash-accent-ink, #c4511f)" }}>{ws.subscription?.planCode || ws.planTier}</strong>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #74635a)" }}>
                          {ws.subscription?.billingCycle || "monthly"} · {ws.subscription?.paymentMethod || "card"}
                        </div>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                          <UsageBar used={ws.storesCount} max={ws.subscription?.maxStores ?? 1} label="Stores" />
                          <UsageBar used={ws.membersCount} max={ws.subscription?.maxMembers ?? 1} label="Seats" />
                          <UsageBar used={ws.monthlyOrdersCount} max={ws.subscription?.maxMonthlyOrders ?? 100} label="Orders" />
                        </div>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                          <Pill status={ws.status} />
                          {ws.subscription?.status && ws.subscription.status !== ws.status && (
                            <Pill status={ws.subscription.status} />
                          )}
                        </div>
                      </td>
                      <td style={{ padding: "12px", fontSize: "12px", color: "var(--dash-muted, #74635a)" }}>
                        {ws.subscription?.currentPeriodEnd
                          ? new Date(ws.subscription.currentPeriodEnd).toLocaleDateString(undefined, { dateStyle: "medium" })
                          : "—"}
                      </td>
                      <td style={{ padding: "12px", textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            type="button"
                            className={`shopifyRowBtn ${ws.status === "suspended" ? "primary" : "danger"}`}
                            disabled={busy}
                            onClick={() => handleQuickToggleStatus(ws)}
                            title={ws.status === "suspended" ? "Reactivate workspace" : "Suspend workspace"}
                          >
                            <Power size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
                            {ws.status === "suspended" ? "Activate" : "Suspend"}
                          </button>
                          <button type="button" className="shopifyRowBtn" onClick={() => openWorkspaceEditor(ws)}>
                            Manage Plan &amp; Limits
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {workspaces.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: "28px", textAlign: "center", color: "var(--dash-muted, #74635a)" }}>
                        No matching brand workspaces found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 2: INVOICES & BANK TRANSFER APPROVAL QUEUE */}
        {tab === "invoices" && (
          <section className="adminCard" style={{ padding: "20px", display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {[
                { id: "all", label: "All Invoices" },
                { id: "under_review", label: "Pending Bank Transfers" },
                { id: "paid", label: "Paid" },
                { id: "pending", label: "Pending Card" },
                { id: "rejected", label: "Rejected" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setInvStatus(f.id)}
                  className={invStatus === f.id ? "shopifyBtnPrimary" : "shopifyBtnSecondary"}
                  style={{ padding: "6px 12px", fontSize: "12px" }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div style={{ overflowX: "auto" }}>
              <table className="adminTable" style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Invoice &amp; Brand</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Plan</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Payment Proof</th>
                    <th style={{ textAlign: "right", padding: "10px 12px" }}>Amount</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>Status</th>
                    <th style={{ textAlign: "right", padding: "10px 12px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} style={{ borderBottom: "1px solid var(--dash-border, #f4ede3)" }}>
                      <td style={{ padding: "10px 12px" }}>
                        <strong style={{ fontFamily: "monospace", fontSize: "12px" }}>{inv.invoiceNumber}</strong>
                        <div style={{ fontSize: "12.5px", color: "var(--dash-ink, #20201e)", fontWeight: 600 }}>{inv.workspaceName}</div>
                      </td>
                      <td style={{ padding: "10px 12px", textTransform: "capitalize" }}>
                        <strong>{inv.planCode}</strong> ({inv.billingCycle})
                      </td>
                      <td style={{ padding: "10px 12px", fontSize: "12px", color: "var(--dash-ink, #382c26)" }}>
                        {inv.paymentMethod === "bank_transfer" ? (
                          <div>
                            <Landmark size={12} color="#c4511f" style={{ verticalAlign: "middle", marginRight: "4px" }} />
                            <strong>{inv.bankName}</strong> · Ref: <code>{inv.bankReference}</code>
                            <div style={{ color: "var(--dash-muted, #74635a)" }}>Sender: {inv.bankSenderName || "—"}</div>
                            {inv.receiptUrl && (
                              <a href={inv.receiptUrl} target="_blank" rel="noreferrer" style={{ color: "var(--dash-accent-ink, #c4511f)", fontWeight: 650 }}>
                                View Receipt →
                              </a>
                            )}
                          </div>
                        ) : (
                          <div>
                            <CreditCard size={12} color="#c4511f" style={{ verticalAlign: "middle", marginRight: "4px" }} />
                            Card {inv.cardLast4 ? `(${inv.cardBrand || "Card"} •••• ${inv.cardLast4})` : `(${inv.provider})`}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700 }}>
                        {formatMinor(inv.amountMinor, inv.currencyCode)}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <Pill status={inv.status} />
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "right" }}>
                        {(inv.status === "under_review" || inv.status === "pending") ? (
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <button
                              type="button"
                              className="shopifyBtnPrimary"
                              disabled={busy}
                              onClick={() => handleReviewInvoice(inv, "approve")}
                              style={{ padding: "5px 10px", fontSize: "12px" }}
                            >
                              <CheckCircle2 size={13} /> Approve
                            </button>
                            <button
                              type="button"
                              className="shopifyRowBtn danger"
                              disabled={busy}
                              onClick={() => { setRejectingInvoice(inv); setRejectReason(""); }}
                              style={{ padding: "5px 10px", fontSize: "12px" }}
                            >
                              <XCircle size={13} /> Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: "12px", color: "var(--dash-muted, #74635a)" }}>
                            {inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : inv.reviewedAt ? new Date(inv.reviewedAt).toLocaleDateString() : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: "28px", textAlign: "center", color: "var(--dash-muted, #74635a)" }}>
                        No invoices found for this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: SAAS PLANS & QUOTAS */}
        {tab === "plans" && (
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
            {Object.values(SAAS_PLANS).map((plan) => (
              <SpotlightCard
                key={plan.code}
                theme="light"
                spotlightColor="#c4511f"
                intensity={0.16}
                borderGlow={0.7}
                className="mmSpotPanel"
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 17, fontFamily: "var(--font-display)", color: "var(--dash-ink, #20201e)" }}>{plan.name}</strong>
                  <span style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: "var(--dash-surface-2, #fdf3ee)", color: "var(--dash-accent-ink, #9a3d15)", border: "1px solid #e9a47f" }}>
                    {planSubscriberCounts[plan.code] || 0} workspaces
                  </span>
                </div>
                <p style={{ margin: "6px 0 12px", fontSize: 12.5, color: "var(--dash-muted, #74635a)", lineHeight: 1.45 }}>{plan.tagline}</p>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 }}>
                  <strong style={{ fontSize: 26, fontFamily: "var(--font-display)", color: "var(--dash-ink, #20201e)" }}>
                    {PLAN_REGIONS.US.plans[plan.code] ? formatMinor(PLAN_REGIONS.US.plans[plan.code].monthly * 100, "USD") : "Custom"}
                  </strong>
                  {PLAN_REGIONS.PK.plans[plan.code] && (
                    <span style={{ fontSize: 12, color: "var(--dash-muted, #74635a)" }}>
                      / mo · {formatMinor(PLAN_REGIONS.PK.plans[plan.code].monthly * 100, "PKR")} in Pakistan
                    </span>
                  )}
                </div>
                <div style={{ display: "grid", gap: 6, padding: "10px 12px", borderRadius: 10, background: "var(--dash-surface-2, #faf8f4)", border: "1px solid var(--dash-border, #eadfd3)", fontSize: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--dash-muted, #74635a)" }}>Max Stores</span>
                    <b>{plan.limits.maxStores}</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--dash-muted, #74635a)" }}>Team Seats</span>
                    <b>{plan.limits.maxMembers}</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--dash-muted, #74635a)" }}>Monthly Orders</span>
                    <b>{isUnlimited(plan.limits.maxMonthlyOrders) ? "Unlimited" : plan.limits.maxMonthlyOrders.toLocaleString()}</b>
                  </div>
                </div>
              </SpotlightCard>
            ))}
          </section>
        )}

        {/* TAB 4: PLATFORM BANK TRANSFER & CARD SETTINGS */}
        {tab === "settings" && (
          <form
            onSubmit={handleSaveBillingSettings}
            className="adminCard"
            style={{
              padding: "24px",
              display: "grid",
              gap: "14px",
              maxWidth: "760px",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--dash-ink, #20201e)" }}>
                SaaS Payment Methods &amp; Official Bank Account
              </h3>
              <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--dash-muted, #74635a)" }}>
                These details are displayed to brands when they choose Bank Transfer inside Settings → Billing &amp; Plan.
              </p>
            </div>

            <div style={{ display: "flex", gap: "18px", flexWrap: "wrap", padding: "12px", background: "var(--dash-surface-2, #faf8f4)", borderRadius: "10px", border: "1px solid var(--dash-border, #eadfd3)" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={billingSettings.cardGatewayEnabled}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, cardGatewayEnabled: e.target.checked }))}
                />
                Enable Card Payments (Stripe / Direct Card)
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={billingSettings.bankTransferEnabled}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, bankTransferEnabled: e.target.checked }))}
                />
                Enable Bank Transfer (Manual Verification)
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
                Account Title
                <input
                  className="shopifyInput"
                  required
                  value={billingSettings.bankAccountTitle}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, bankAccountTitle: e.target.value }))}
                />
              </label>
              <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
                Bank Name
                <input
                  className="shopifyInput"
                  required
                  value={billingSettings.bankName}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, bankName: e.target.value }))}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
              <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
                Account Number
                <input
                  className="shopifyInput"
                  value={billingSettings.accountNumber}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, accountNumber: e.target.value }))}
                  placeholder="01020304050607"
                />
              </label>
              <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
                IBAN
                <input
                  className="shopifyInput"
                  value={billingSettings.iban}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, iban: e.target.value }))}
                  placeholder="PK00MEZN0000..."
                />
              </label>
              <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
                SWIFT / BIC
                <input
                  className="shopifyInput"
                  value={billingSettings.swiftBic}
                  onChange={(e) => setBillingSettings((s) => ({ ...s, swiftBic: e.target.value }))}
                  placeholder="MEZNPKKA"
                />
              </label>
            </div>

            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
              Transfer Instructions Shown to Brands
              <textarea
                rows={3}
                className="shopifyInput"
                value={billingSettings.instructions}
                onChange={(e) => setBillingSettings((s) => ({ ...s, instructions: e.target.value }))}
              />
            </label>

            <div>
              <button type="submit" className="shopifyBtnPrimary" disabled={busy}>
                {busy ? "Saving..." : "Save Payment Configuration"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Workspace Governance Modal */}
      {editingWs && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingWs(null); }}
          style={{ position: "fixed", inset: 0, background: "rgba(31,23,20,0.5)", backdropFilter: "blur(3px)", zIndex: 10500, display: "grid", placeItems: "center", padding: "16px" }}
        >
          <form
            onSubmit={handleSaveWorkspaceGovernance}
            style={{ width: "min(520px, 100%)", background: "var(--dash-surface-2, #fffdf9)", borderRadius: "16px", border: "1px solid var(--dash-border, #eadfd3)", padding: "22px", display: "grid", gap: "12px", boxShadow: "0 24px 60px rgba(31,23,20,0.22)" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "17px", color: "var(--dash-ink, #20201e)", fontFamily: "var(--font-display)" }}>
                Manage {editingWs.name}
              </h3>
              <button type="button" className="shopifyRowBtn" onClick={() => setEditingWs(null)}><X size={16} /></button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <label style={{ display: "grid", gap: "4px", fontSize: "12.5px", fontWeight: 600 }}>
                Workspace Status
                <select className="shopifySelect" value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12.5px", fontWeight: 600 }}>
                Plan Tier
                <select
                  className="shopifySelect"
                  value={editForm.planCode}
                  onChange={(e) => applyPlanPreset(e.target.value)}
                >
                  {Object.values(SAAS_PLANS).map((plan) => (
                    <option key={plan.code} value={plan.code}>{plan.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <label style={{ display: "grid", gap: "4px", fontSize: "12.5px", fontWeight: 600 }}>
                Subscription Status
                <select className="shopifySelect" value={editForm.subscriptionStatus} onChange={(e) => setEditForm((f) => ({ ...f, subscriptionStatus: e.target.value }))}>
                  <option value="active">Active</option>
                  <option value="trialing">Trialing</option>
                  <option value="past_due">Past Due</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12.5px", fontWeight: 600 }}>
                Billing Cycle
                <select className="shopifySelect" value={editForm.billingCycle} onChange={(e) => setEditForm((f) => ({ ...f, billingCycle: e.target.value }))}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12.5px", fontWeight: 600 }}>
                Extend Period (Days)
                <input
                  type="number"
                  min={1}
                  max={3650}
                  className="shopifyInput"
                  placeholder="e.g. 30"
                  value={editForm.extendDays}
                  onChange={(e) => setEditForm((f) => ({ ...f, extendDays: e.target.value }))}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                Max Stores
                <input type="number" min={1} className="shopifyInput" value={editForm.maxStores} onChange={(e) => setEditForm((f) => ({ ...f, maxStores: e.target.value }))} />
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                Max Seats
                <input type="number" min={1} className="shopifyInput" value={editForm.maxMembers} onChange={(e) => setEditForm((f) => ({ ...f, maxMembers: e.target.value }))} />
              </label>
              <label style={{ display: "grid", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                Orders/Mo
                <input type="number" min={50} className="shopifyInput" value={editForm.maxMonthlyOrders} onChange={(e) => setEditForm((f) => ({ ...f, maxMonthlyOrders: e.target.value }))} />
              </label>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", paddingTop: "6px" }}>
              <button type="button" className="shopifyBtnSecondary" onClick={() => setEditingWs(null)}>Cancel</button>
              <button type="submit" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving..." : "Save Plan & Overrides"}</button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Bank Transfer Modal */}
      {rejectingInvoice && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setRejectingInvoice(null); }}
          style={{ position: "fixed", inset: 0, background: "rgba(31,23,20,0.5)", backdropFilter: "blur(3px)", zIndex: 10500, display: "grid", placeItems: "center", padding: "16px" }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleReviewInvoice(rejectingInvoice, "reject", rejectReason);
            }}
            style={{ width: "min(440px, 100%)", background: "var(--dash-surface-2, #fffdf9)", borderRadius: "16px", border: "1px solid var(--dash-border, #eadfd3)", padding: "22px", display: "grid", gap: "12px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "16px", color: "var(--dash-ink, #20201e)" }}>Reject Transfer {rejectingInvoice.invoiceNumber}</h3>
              <button type="button" className="shopifyRowBtn" onClick={() => setRejectingInvoice(null)}><X size={16} /></button>
            </div>
            <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600 }}>
              Rejection Reason (shown to brand)
              <textarea
                rows={3}
                required
                className="shopifyInput"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Reference number not found on bank statement or amount mismatch."
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button type="button" className="shopifyBtnSecondary" onClick={() => setRejectingInvoice(null)}>Cancel</button>
              <button type="submit" className="shopifyRowBtn danger" disabled={busy}>{busy ? "Rejecting..." : "Confirm Rejection"}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
