"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Clock,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";

const COD_STATUS_PILL = {
  pending: { label: "Pending", cls: "isWarn" },
  confirmed: { label: "Confirmed", cls: "isPaid" },
  no_answer: { label: "No Answer", cls: "isWarn" },
  callback_requested: { label: "Callback", cls: "isInfo" },
  rejected: { label: "Rejected", cls: "isDanger" },
};

function formatShortDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function CodConfirmationWorkspace() {
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    noAnswer: 0,
    callbackRequested: 0,
    rejected: 0,
    highRisk: 0,
    suspectedDuplicates: 0,
  });
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [aiScanningId, setAiScanningId] = useState("");
  const [batchScanning, setBatchScanning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Fixed-position row action dropdown (never clipped by table overflow)
  const [openMenu, setOpenMenu] = useState(null); // { item, top, right }
  const menuRef = useRef(null);

  // Clean in-app Reject & Cancel modal (replaces window.prompt)
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("Customer cancelled / unverified COD");

  // Messaging channels modal
  const [showChannelsModal, setShowChannelsModal] = useState(false);
  const [messagingAccounts, setMessagingAccounts] = useState([]);
  const [chanForm, setChanForm] = useState({
    provider: "whatsapp_cloud",
    name: "",
    status: "active",
    apiKey: "",
    phoneNumberId: "",
    codTemplate: "Hello {{name}}, please reply YES to confirm order {{order_number}} ({{amount}}).",
  });

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (searchQuery.trim()) qs.set("search", searchQuery.trim());
      const res = await apiFetch(`/api/v1/cod/queue?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to load COD confirmation queue.");
      setSummary(data.summary || {});
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  const loadMessagingAccounts = useCallback(async () => {
    try {
      const res = await apiFetch("/api/v1/cod/messaging-accounts", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setMessagingAccounts(d.accounts || []);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  // Close row dropdown on outside click, scroll, or Escape
  useEffect(() => {
    if (!openMenu) return undefined;
    function onDocClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpenMenu(null);
    }
    function onScroll() {
      setOpenMenu(null);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [openMenu]);

  function toggleRowMenu(e, item) {
    e.stopPropagation();
    if (openMenu?.item?.orderId === item.orderId) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 178;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < menuHeight + 12 ? Math.max(12, rect.top - menuHeight - 6) : rect.bottom + 6;
    const right = Math.max(12, window.innerWidth - rect.right);
    setOpenMenu({ item, top, right });
  }

  async function handleScanSingleOrder(item) {
    setOpenMenu(null);
    setAiScanningId(item.orderId);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`/api/v1/cod/${item.orderId}/ai-scan`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || data?.message || "COD risk scan failed.");
      if (!data.configured) {
        setNotice(data.message || "Add TYPESAFE_API_KEY in .env to enable automated COD risk scoring.");
      } else {
        setNotice(
          `Risk scan complete for #${item.orderNumber}: ${data.recommendedActionLabel || data.riskLevel} (Score ${data.riskScore}/100).`,
        );
      }
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setAiScanningId("");
    }
  }

  async function handleScanBatchQueue() {
    setBatchScanning(true);
    setError("");
    setNotice("");
    try {
      const unscannedIds = items
        .filter((i) => i.codStatus !== "rejected" && !i.jevShield?.ok)
        .slice(0, 8)
        .map((i) => i.orderId);
      const targetIds = unscannedIds.length > 0 ? unscannedIds : items.slice(0, 6).map((i) => i.orderId);
      const res = await apiFetch("/api/v1/cod/ai-scan-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderIds: targetIds, limit: 8 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || data?.message || "Batch risk scan failed.");
      if (!data.configured) {
        setNotice(data.message || "Add TYPESAFE_API_KEY in .env to enable automated COD risk scoring.");
      } else {
        setNotice(`Analyzed ${data.scannedCount || 0} COD order(s) for RTO and address risk.`);
      }
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setBatchScanning(false);
    }
  }

  async function handleCodAction(item, action, channel = "call", explicitReason = "") {
    setOpenMenu(null);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`/api/v1/cod/${item.orderId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          channel,
          reason: explicitReason,
          note: action === "send_prompt" ? `Sent WhatsApp confirmation prompt for #${item.orderNumber}` : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Action failed.");
      setNotice(`Order #${item.orderNumber} updated: ${action.replace(/_/g, " ")}.`);
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReject(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    const target = rejectTarget;
    const reason = rejectReason.trim() || "Customer cancelled / unverified COD";
    setRejectTarget(null);
    await handleCodAction(target, "reject_cancel", "call", reason);
  }

  async function handleSaveChannel(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const credentials = {};
      if (chanForm.apiKey.trim()) credentials.apiKey = chanForm.apiKey.trim();
      if (chanForm.phoneNumberId.trim()) credentials.phoneNumberId = chanForm.phoneNumberId.trim();

      const res = await apiFetch("/api/v1/cod/messaging-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: chanForm.provider,
          name: chanForm.name,
          status: chanForm.status,
          credentials,
          templates: { codConfirmation: chanForm.codTemplate },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to save messaging channel.");
      setChanForm((p) => ({ ...p, name: "", apiKey: "", phoneNumberId: "" }));
      setNotice("Messaging channel credentials encrypted and saved.");
      await loadMessagingAccounts();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteChannel(id) {
    setBusy(true);
    try {
      const res = await apiFetch(`/api/v1/cod/messaging-accounts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Unable to delete channel.");
      await loadMessagingAccounts();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const tabs = [
    { id: "all", label: "All", count: summary.total || 0 },
    { id: "pending", label: "Pending", count: summary.pending || 0 },
    { id: "high_risk", label: "High Risk", count: summary.highRisk || 0 },
    { id: "duplicates", label: "Duplicates", count: summary.suspectedDuplicates || 0 },
    { id: "no_answer", label: "No Answer", count: summary.noAnswer || 0 },
    { id: "callback_requested", label: "Callback", count: summary.callbackRequested || 0 },
    { id: "confirmed", label: "Confirmed", count: summary.confirmed || 0 },
    { id: "rejected", label: "Rejected", count: summary.rejected || 0 },
  ];

  return (
    <div className="wsScreenStack">
      <div className="wsPageHeader">
        <div>
          <h1>COD Confirmation &amp; Risk Queue</h1>
          <p>Verify high-risk or duplicate COD orders before dispatch and auto-release stock on rejection.</p>
        </div>
        <div className="wsPageActions">
          <button
            type="button"
            className="shopifyBtnPrimary"
            onClick={handleScanBatchQueue}
            disabled={batchScanning || loading || items.length === 0}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            title="Score pending COD orders for address quality, duplicate phones, and RTO risk"
          >
            {batchScanning ? <Loader2 size={14} className="spinIcon" /> : <ShieldCheck size={14} />}
            <span>{batchScanning ? "Scanning..." : "Run Risk Scan"}</span>
          </button>
          <button
            type="button"
            className="shopifyBtnSecondary"
            onClick={() => {
              loadMessagingAccounts();
              setShowChannelsModal(true);
            }}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <Settings size={13} />
            <span>Channels</span>
          </button>
          <button
            type="button"
            className="shopifyBtnSecondary"
            onClick={loadQueue}
            disabled={loading}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && <div className="adminErrorBanner">{error}</div>}
      {notice && <div className="wsNoticeBanner">{notice}</div>}

      {/* Minimalist Unified 5-Column KPI Strip (Click to Filter) */}
      <div className="wsMetricStrip wsMetricCols5">
        {[
          { label: "Pending Verification", value: summary.pending || 0, sub: `${summary.total || 0} total COD orders`, filter: "pending" },
          { label: "High Risk Alerts", value: summary.highRisk || 0, sub: "Score >= 55", alert: (summary.highRisk || 0) > 0, filter: "high_risk" },
          { label: "Suspected Duplicates", value: summary.suspectedDuplicates || 0, sub: "48h phone window", alert: (summary.suspectedDuplicates || 0) > 0, filter: "duplicates" },
          { label: "Follow-Up Needed", value: (summary.noAnswer || 0) + (summary.callbackRequested || 0), sub: "No answer / callback", filter: "no_answer" },
          { label: "Confirmed Ready", value: summary.confirmed || 0, sub: "Cleared for dispatch", accent: true, filter: "confirmed" },
        ].map((k) => (
          <div
            key={k.label}
            className="wsMetricCell isClickable"
            role="button"
            tabIndex={0}
            onClick={() => setStatusFilter(statusFilter === k.filter ? "all" : k.filter)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setStatusFilter(statusFilter === k.filter ? "all" : k.filter);
              }
            }}
          >
            <span className="wsMetricLabel">{k.label}</span>
            <strong className={`wsMetricValue ${k.alert ? "isAlert" : k.accent ? "isAccent" : ""}`}>{k.value}</strong>
            <span className="wsMetricSub">{k.sub}</span>
          </div>
        ))}
      </div>

      {/* Flush Polaris Index Card: Filter Bar + Full-Width Table */}
      <section className="adminCard codIndexCard">
        <div className="codToolbar">
          <div className="codTabRow" role="tablist" aria-label="COD status filters">
            {tabs.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === f.id}
                className={`codTab ${statusFilter === f.id ? "isActive" : ""}`}
                onClick={() => setStatusFilter(f.id)}
              >
                <span>{f.label}</span>
                <span className="codTabCount">{f.count}</span>
              </button>
            ))}
          </div>

          <div className="codSearchWrap">
            <Search size={13} />
            <input
              placeholder="Search order #, buyer, phone, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search COD queue"
            />
          </div>
        </div>

        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr>
                <th style={{ width: "17%" }}>Order</th>
                <th style={{ width: "23%" }}>Customer</th>
                <th style={{ width: "10%", textAlign: "right" }}>COD Due</th>
                <th style={{ width: "21%" }}>Risk</th>
                <th style={{ width: "12%" }}>Status</th>
                <th style={{ width: "17%", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: "24px 16px" }}>
                    {loading ? (
                      <div style={{ display: "grid", gap: "10px" }} aria-busy="true">
                        {Array.from({ length: 4 }).map((_, idx) => (
                          <div key={idx} className="adminSkeleton" style={{ height: 38, borderRadius: 8 }} />
                        ))}
                      </div>
                    ) : (
                      <div className="unifiedEmptyState" style={{ padding: "24px 16px" }}>
                        <div className="emptyStateIcon"><PhoneCall /></div>
                        <h3>No COD orders in this queue</h3>
                        <p>No COD verification tasks match your current status filter.</p>
                        <button type="button" className="emptyStateAction" onClick={() => { setStatusFilter("all"); setSearchQuery(""); }}>
                          Show All COD Orders
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const st = COD_STATUS_PILL[item.codStatus] || COD_STATUS_PILL.pending;
                  const riskCls = item.riskLevel === "high" ? "isHigh" : item.riskLevel === "medium" ? "isMedium" : "isLow";
                  const riskLabel = item.riskLevel ? item.riskLevel.charAt(0).toUpperCase() + item.riskLevel.slice(1) : "Low";
                  const itemsSummary = item.items?.map((i) => `${i.title} ×${i.quantity}`).join(", ") || "—";
                  const addressLine = [item.shippingCity, item.shippingAddress].filter(Boolean).join(" — ") || "No address";
                  const riskDetail = [
                    item.jevShield?.ok ? (item.jevShield.recommendedActionLabel || item.jevShield.recommendedAction) : "",
                    ...(item.riskReasons || []),
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr key={item.orderId}>
                      <td>
                        <div className="codCellPrimary">#{item.orderNumber}</div>
                        <div className="codCellSub">{formatShortDate(item.createdAt)}</div>
                        <div className="codCellSub" title={itemsSummary}>{itemsSummary}</div>
                      </td>

                      <td>
                        <div className="codCellPrimary">{item.customerName || "Guest"}</div>
                        {item.customerPhone ? (
                          <a href={`tel:${item.customerPhone}`} className="codPhoneLink">
                            {item.customerPhone}
                          </a>
                        ) : (
                          <div className="codCellSub">No phone</div>
                        )}
                        <div className="codCellSub" title={addressLine}>{addressLine}</div>
                      </td>

                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <span className="codCellPrimary" style={{ fontVariantNumeric: "tabular-nums" }}>
                          {formatTenantMoney(item.codDue, item.currencyCode)}
                        </span>
                      </td>

                      <td>
                        <div className="codRiskRow">
                          <span className={`codRiskPill ${riskCls}`}>
                            {riskLabel} · {item.riskScore}
                          </span>
                          {item.isSuspectedDuplicate && (
                            <span className="codDupTag" title="Suspected duplicate phone within 48 hours">
                              Duplicate
                            </span>
                          )}
                        </div>
                        {riskDetail && (
                          <div className="codCellSub" title={riskDetail} style={{ marginTop: "4px" }}>
                            {riskDetail}
                          </div>
                        )}
                      </td>

                      <td style={{ whiteSpace: "nowrap" }}>
                        <span className={`wsStatusPill ${st.cls}`}>
                          <span className="wsStatusDot" />
                          {st.label}
                        </span>
                        <div className="codCellSub" style={{ marginTop: "4px" }}>
                          {item.attemptsCount || 0} {item.attemptsCount === 1 ? "attempt" : "attempts"}
                        </div>
                      </td>

                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div className="codRowActions">
                          {item.codStatus !== "confirmed" && item.codStatus !== "rejected" && (
                            <button
                              type="button"
                              className="codConfirmBtn"
                              disabled={busy}
                              onClick={() => handleCodAction(item, "confirm", "call")}
                            >
                              <Check size={12} />
                              <span>Confirm</span>
                            </button>
                          )}

                          {item.codStatus !== "rejected" && item.whatsappClickUrl && (
                            <a
                              href={item.whatsappClickUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="codIconBtn isWa"
                              title="Send WhatsApp confirmation"
                              aria-label="Send WhatsApp confirmation"
                              onClick={() => handleCodAction(item, "send_prompt", "whatsapp")}
                            >
                              <MessageCircle size={13} />
                            </a>
                          )}

                          <button
                            type="button"
                            className="codIconBtn"
                            disabled={busy || aiScanningId === item.orderId}
                            onClick={() => handleScanSingleOrder(item)}
                            title={item.jevShield?.ok ? "Re-run risk scan" : "Run risk scan"}
                            aria-label="Run risk scan"
                          >
                            {aiScanningId === item.orderId ? (
                              <Loader2 size={13} className="spinIcon" />
                            ) : (
                              <ShieldAlert size={13} />
                            )}
                          </button>

                          {item.codStatus !== "rejected" && (
                            <button
                              type="button"
                              className="codIconBtn"
                              disabled={busy}
                              aria-label="More verification actions"
                              aria-expanded={openMenu?.item?.orderId === item.orderId}
                              title="More actions"
                              onClick={(e) => toggleRowMenu(e, item)}
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Fixed-Position Row Action Popover (Never Clipped by Table Overflow) */}
      {openMenu && (
        <div
          ref={menuRef}
          className="codActionMenu"
          role="menu"
          style={{ top: `${openMenu.top}px`, right: `${openMenu.right}px` }}
        >
          <button
            type="button"
            role="menuitem"
            className="codActionMenuItem"
            disabled={busy}
            onClick={() => handleCodAction(openMenu.item, "no_answer", "call")}
          >
            <PhoneOff size={13} />
            <span>Log No Answer</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="codActionMenuItem"
            disabled={busy}
            onClick={() => handleCodAction(openMenu.item, "callback_requested", "call")}
          >
            <Clock size={13} />
            <span>Request Callback</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="codActionMenuItem"
            disabled={busy || aiScanningId === openMenu.item.orderId}
            onClick={() => handleScanSingleOrder(openMenu.item)}
          >
            <ShieldCheck size={13} />
            <span>{openMenu.item.jevShield?.ok ? "Re-scan Risk" : "Run Risk Scan"}</span>
          </button>
          <div className="codActionMenuSep" />
          <button
            type="button"
            role="menuitem"
            className="codActionMenuItem isDanger"
            disabled={busy}
            onClick={() => {
              const target = openMenu.item;
              setOpenMenu(null);
              setRejectReason("Customer cancelled / unverified COD");
              setRejectTarget(target);
            }}
          >
            <XCircle size={13} />
            <span>Reject &amp; Release Stock</span>
          </button>
        </div>
      )}

      {/* Clean In-App Reject & Cancel Confirmation Modal */}
      {rejectTarget && (
        <div
          className="wsModalScope"
          style={{ position: "fixed", inset: 0, background: "rgba(26,26,26,0.48)", backdropFilter: "blur(3px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setRejectTarget(null);
          }}
        >
          <form
            onSubmit={handleConfirmReject}
            className="adminCard"
            style={{ width: "100%", maxWidth: "440px", padding: "20px", display: "grid", gap: "14px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700, color: "var(--dash-ink, #1a1a1a)" }}>
                  Reject COD Order #{rejectTarget.orderNumber}
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--dash-muted, #616161)" }}>
                  This cancels the order and automatically releases reserved inventory.
                </p>
              </div>
              <button type="button" className="codIconBtn" onClick={() => setRejectTarget(null)} aria-label="Close">
                <X size={14} />
              </button>
            </div>

            <label className="shopifyFieldLabel" style={{ display: "grid", gap: "6px" }}>
              <span>Rejection reason</span>
              <input
                className="shopifyInput"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Customer cancelled / unverified COD"
                autoFocus
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button type="button" className="shopifyBtnSecondary" onClick={() => setRejectTarget(null)} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="shopifyDangerBtn" disabled={busy} style={{ padding: "0 14px", height: "34px" }}>
                {busy ? "Rejecting..." : "Reject & Release Stock"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Messaging Channels Config Modal */}
      {showChannelsModal && (
        <div
          className="wsModalScope"
          style={{ position: "fixed", inset: 0, background: "rgba(26,26,26,0.48)", backdropFilter: "blur(3px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChannelsModal(false);
          }}
        >
          <div className="adminCard" style={{ width: "100%", maxWidth: "580px", maxHeight: "90vh", overflowY: "auto", padding: "20px", display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700, display: "flex", alignItems: "center", gap: "7px", color: "var(--dash-ink, #1a1a1a)" }}>
                <PhoneCall size={15} /> COD Messaging Channels &amp; Templates
              </h3>
              <button type="button" className="codIconBtn" onClick={() => setShowChannelsModal(false)} aria-label="Close">
                <X size={14} />
              </button>
            </div>

            {messagingAccounts.length > 0 && (
              <div style={{ display: "grid", gap: "8px" }}>
                {messagingAccounts.map((acc) => (
                  <div key={acc.id} style={{ padding: "10px 12px", border: "1px solid var(--dash-border, #e3e3e3)", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: "13px", color: "var(--dash-ink, #1a1a1a)" }}>{acc.name}</b>{" "}
                      <code style={{ fontSize: "11px", color: "var(--dash-muted, #616161)" }}>({acc.provider})</code>
                      <span className="wsStatusPill isPaid" style={{ marginLeft: "8px" }}>{acc.status}</span>
                      <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #616161)", marginTop: "2px" }}>
                        {acc.hasCredentials ? "Encrypted API credentials saved" : "Template-only / Click-to-chat"}
                      </div>
                    </div>
                    <button type="button" className="shopifyRowBtn danger" disabled={busy} onClick={() => handleDeleteChannel(acc.id)} aria-label="Delete channel">
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveChannel} style={{ borderTop: "1px solid var(--dash-border, #ededed)", paddingTop: "14px", display: "grid", gap: "10px" }}>
              <h4 style={{ margin: 0, fontSize: "13.5px", fontWeight: 650, color: "var(--dash-ink, #1a1a1a)" }}>Connect WhatsApp / SMS Channel</h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <label className="shopifyFieldLabel">
                  Provider
                  <select className="shopifyInput" value={chanForm.provider} onChange={(e) => setChanForm((p) => ({ ...p, provider: e.target.value }))}>
                    <option value="whatsapp_cloud">WhatsApp Cloud API</option>
                    <option value="twilio_sms">Twilio SMS</option>
                    <option value="wati">WATI Business WhatsApp</option>
                    <option value="custom_webhook">Custom Webhook</option>
                  </select>
                </label>
                <label className="shopifyFieldLabel">
                  Channel Label *
                  <input className="shopifyInput" required placeholder="e.g. Primary WhatsApp" value={chanForm.name} onChange={(e) => setChanForm((p) => ({ ...p, name: e.target.value }))} />
                </label>
                <label className="shopifyFieldLabel">
                  API Token / Secret
                  <input className="shopifyInput" type="password" placeholder="Optional API token (AES-256 encrypted)" value={chanForm.apiKey} onChange={(e) => setChanForm((p) => ({ ...p, apiKey: e.target.value }))} />
                </label>
                <label className="shopifyFieldLabel">
                  Sender / Phone ID
                  <input className="shopifyInput" placeholder="e.g. +1 555 0100 or Phone ID" value={chanForm.phoneNumberId} onChange={(e) => setChanForm((p) => ({ ...p, phoneNumberId: e.target.value }))} />
                </label>
              </div>
              <label className="shopifyFieldLabel">
                COD Confirmation Template
                <textarea className="shopifyInput" rows={2} value={chanForm.codTemplate} onChange={(e) => setChanForm((p) => ({ ...p, codTemplate: e.target.value }))} />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="shopifyBtnSecondary" onClick={() => setShowChannelsModal(false)}>Cancel</button>
                <button type="submit" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving..." : "Save Channel"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
