"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Plus, RefreshCw, Search, Truck, X } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { getCurrencySymbol } from "../../lib/formatCurrency";

const courierProviderOptions = [
  ["postex", "PostEx"],
  ["leopards", "Leopards Courier"],
  ["tcs", "TCS"],
  ["mnp", "M&P"],
  ["trax", "Trax"],
  ["callcourier", "Call Courier"],
  ["blueex", "BlueEx"],
  ["manual", "Manual / Rider"],
  ["custom", "Custom API"],
];

const ALL_SHIPMENT_STATUSES = [
  "booked",
  "picked_up",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "attempted",
  "on_hold",
  "returned",
  "cancelled",
  "manual_delivery",
];

function formatStatusLabel(status) {
  const clean = String(status || "unassigned").replaceAll("_", " ");
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function statusBadgeTone(status) {
  const s = String(status || "").toLowerCase();
  if (s === "delivered") return "delivered";
  if (s === "returned" || s === "cancelled") return "cancelled";
  return "processing";
}

export function CourierOperationsPanel() {
  const [snapshot, setSnapshot] = useState({ couriers: [], shipments: [] });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState("");
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({ courier: "all", status: "all", queue: "all" });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/v1/couriers/operations", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(extractApiError(result, "Unable to load courier operations."));
      setSnapshot({
        couriers: result.couriers || [],
        shipments: result.shipments || [],
      });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function syncShipment(orderId) {
    setSyncing(orderId);
    setError("");
    try {
      const response = await apiFetch("/api/v1/couriers/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_shipment", orderId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(extractApiError(result, "Sync failed."));
      setSnapshot({ couriers: result.couriers || [], shipments: result.shipments || [] });
    } catch (syncError) {
      setError(syncError.message);
      await load();
    } finally {
      setSyncing("");
    }
  }

  const delayedCount = useMemo(
    () => snapshot.shipments.filter((s) => s.isDelayed).length,
    [snapshot.shipments],
  );
  const failedCount = useMemo(
    () => snapshot.shipments.filter((s) => Boolean(s.courier_sync_error)).length,
    [snapshot.shipments],
  );
  const deliveredCount = useMemo(
    () => snapshot.shipments.filter((s) => s.courier_normalized_status === "delivered").length,
    [snapshot.shipments],
  );
  const outForDeliveryCount = useMemo(
    () => snapshot.shipments.filter((s) => s.courier_normalized_status === "out_for_delivery").length,
    [snapshot.shipments],
  );
  const inTransitCount = useMemo(
    () =>
      snapshot.shipments.filter((s) =>
        ["booked", "picked_up", "in_transit", "out_for_delivery", "attempted", "on_hold"].includes(
          s.courier_normalized_status,
        ),
      ).length,
    [snapshot.shipments],
  );

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.shipments.filter((shipment) => {
      if (filters.courier !== "all" && shipment.provider !== filters.courier) return false;
      if (filters.status !== "all" && shipment.courier_normalized_status !== filters.status) return false;
      if (filters.queue === "delayed" && !shipment.isDelayed) return false;
      if (filters.queue === "failed" && !shipment.courier_sync_error) return false;
      if (
        filters.queue === "in_process" &&
        !["booked", "picked_up", "in_transit", "out_for_delivery", "attempted", "on_hold"].includes(
          shipment.courier_normalized_status,
        )
      ) {
        return false;
      }
      if (q) {
        const hay = `${shipment.order_number || ""} ${shipment.courier_tracking_number || ""} ${shipment.courierName || ""} ${shipment.shipping_city || ""} ${shipment.shipping_full_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.shipments, filters, searchQuery]);

  const syncableRows = useMemo(
    () => rows.filter((s) => s.provider === "postex" && s.courier_tracking_number),
    [rows],
  );

  async function syncVisiblePostex() {
    const targets = syncableRows.slice(0, 25);
    if (!targets.length) return;
    setBulkSyncing(true);
    setError("");
    try {
      for (const shipment of targets) {
        setSyncing(shipment.id);
        const response = await apiFetch("/api/v1/couriers/operations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sync_shipment", orderId: shipment.id }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(extractApiError(result, `Sync failed for ${shipment.order_number}.`));
        setSnapshot({ couriers: result.couriers || [], shipments: result.shipments || [] });
      }
    } catch (syncError) {
      setError(syncError.message);
      await load();
    } finally {
      setSyncing("");
      setBulkSyncing(false);
    }
  }

  function copyTracking(id, text) {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1600);
  }

  const hasActiveFilters =
    filters.courier !== "all" || filters.status !== "all" || filters.queue !== "all" || Boolean(searchQuery.trim());

  const quickTabs = [
    {
      id: "all",
      label: "All",
      count: snapshot.shipments.length,
      active: filters.queue === "all" && filters.status === "all",
      apply: () => setFilters((c) => ({ ...c, queue: "all", status: "all" })),
    },
    {
      id: "in_process",
      label: "In Transit",
      count: inTransitCount,
      active: filters.queue === "in_process" && filters.status === "all",
      apply: () => setFilters((c) => ({ ...c, queue: "in_process", status: "all" })),
    },
    {
      id: "ofd",
      label: "Out for Delivery",
      count: outForDeliveryCount,
      active: filters.status === "out_for_delivery" && filters.queue === "all",
      apply: () => setFilters((c) => ({ ...c, status: "out_for_delivery", queue: "all" })),
    },
    {
      id: "delivered",
      label: "Delivered",
      count: deliveredCount,
      active: filters.status === "delivered" && filters.queue === "all",
      apply: () => setFilters((c) => ({ ...c, status: "delivered", queue: "all" })),
    },
    {
      id: "delayed",
      label: "Delayed",
      count: delayedCount,
      active: filters.queue === "delayed",
      apply: () => setFilters((c) => ({ ...c, queue: "delayed", status: "all" })),
    },
    {
      id: "failed",
      label: "Sync Errors",
      count: failedCount,
      active: filters.queue === "failed",
      apply: () => setFilters((c) => ({ ...c, queue: "failed", status: "all" })),
    },
  ];

  return (
    <div className="wsScreenStack">
      <div className="wsPageHeader">
        <div>
          <h1>Courier Operations</h1>
          <p>Live shipment tracking, delivery SLA monitoring, and carrier sync queue.</p>
        </div>
        <div className="wsPageActions">
          <button
            type="button"
            className="shopifyBtnSecondary"
            onClick={syncVisiblePostex}
            disabled={bulkSyncing || loading || syncableRows.length === 0}
          >
            <RefreshCw size={13} className={bulkSyncing ? "animate-spin" : ""} />
            {bulkSyncing ? "Syncing..." : `Sync visible (${Math.min(syncableRows.length, 25)})`}
          </button>
          <button type="button" className="shopifyBtnPrimary" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="adminErrorBanner">{error}</div>}

      {/* Minimal Metric Strip */}
      <div className="wsMetricStrip wsMetricCols5">
        <div
          className="wsMetricCell isClickable"
          onClick={() => setFilters({ courier: "all", status: "all", queue: "all" })}
        >
          <span className="wsMetricLabel">Total Tracked</span>
          <strong className="wsMetricValue">{snapshot.shipments.length}</strong>
          <span className="wsMetricSub">Booked shipments</span>
        </div>
        <div
          className="wsMetricCell isClickable"
          onClick={() => setFilters((c) => ({ ...c, queue: "in_process", status: "all" }))}
        >
          <span className="wsMetricLabel">In Transit</span>
          <strong className="wsMetricValue">{inTransitCount}</strong>
          <span className="wsMetricSub">Active pipeline</span>
        </div>
        <div
          className="wsMetricCell isClickable"
          onClick={() => setFilters((c) => ({ ...c, status: "delivered", queue: "all" }))}
        >
          <span className="wsMetricLabel">Delivered</span>
          <strong className="wsMetricValue isAccent">{deliveredCount}</strong>
          <span className="wsMetricSub">Completed</span>
        </div>
        <div
          className="wsMetricCell isClickable"
          onClick={() => setFilters((c) => ({ ...c, queue: "delayed", status: "all" }))}
        >
          <span className="wsMetricLabel">Delayed</span>
          <strong className={`wsMetricValue ${delayedCount > 0 ? "isAlert" : ""}`}>{delayedCount}</strong>
          <span className="wsMetricSub">Overdue SLA</span>
        </div>
        <div
          className="wsMetricCell isClickable"
          onClick={() => setFilters((c) => ({ ...c, queue: "failed", status: "all" }))}
        >
          <span className="wsMetricLabel">Sync Errors</span>
          <strong className={`wsMetricValue ${failedCount > 0 ? "isAlert" : ""}`}>{failedCount}</strong>
          <span className="wsMetricSub">Needs retry</span>
        </div>
      </div>

      {/* Unified Queue Card */}
      <section className="adminCard" style={{ padding: 0, overflow: "hidden" }}>
        {/* Quick Filter Tabs */}
        <div
          style={{
            padding: "10px 16px",
            borderBottom: "1px solid var(--dash-border, #f3eee5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <div className="wsSubTabBar" style={{ borderBottom: "none", paddingBottom: 0 }}>
            {quickTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`wsSubTab ${t.active ? "isActive" : ""}`}
                onClick={t.apply}
              >
                <span>{t.label}</span>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 650,
                    padding: "1px 6px",
                    borderRadius: "999px",
                    background: t.active ? "var(--dash-accent-soft, #fbf1eb)" : "var(--dash-surface-2, #faf8f4)",
                    color: t.active ? "var(--dash-accent-ink, #c4511f)" : "var(--dash-muted, #77746d)",
                  }}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <span style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>
            {rows.length} {rows.length === 1 ? "shipment" : "shipments"}
          </span>
        </div>

        {/* Search & Filter Row */}
        <div
          style={{
            padding: "10px 16px",
            background: "var(--dash-surface-2, #faf8f4)",
            borderBottom: "1px solid var(--dash-border, #f3eee5)",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <div className="wsSearchBox" style={{ flex: "1 1 220px" }}>
            <Search size={14} />
            <input
              className="shopifyInput"
              style={{ width: "100%", height: "34px" }}
              placeholder="Search order #, AWB tracking, consignee, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="shopifySelect"
            style={{ width: "auto", minWidth: "155px", height: "34px" }}
            value={filters.courier}
            onChange={(e) => setFilters((c) => ({ ...c, courier: e.target.value }))}
            aria-label="Filter by carrier"
          >
            <option value="all">All carriers</option>
            {snapshot.couriers.map((c) => (
              <option key={c.id} value={c.provider}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="shopifySelect"
            style={{ width: "auto", minWidth: "165px", height: "34px" }}
            value={filters.status}
            onChange={(e) => setFilters((c) => ({ ...c, status: e.target.value }))}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {ALL_SHIPMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {formatStatusLabel(st)}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className="shopifyRowBtn"
              onClick={() => {
                setSearchQuery("");
                setFilters({ courier: "all", status: "all", queue: "all" });
              }}
            >
              Clear
            </button>
          )}
        </div>

        {/* Shipments Table */}
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr>
                <th>Order</th>
                <th>Tracking AWB</th>
                <th>Carrier</th>
                <th>Status</th>
                <th>Last Synced</th>
                <th>Exception</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((shipment) => {
                const awb = shipment.courier_tracking_number || "";
                return (
                  <tr key={shipment.id}>
                    <td>
                      <b>#{shipment.order_number}</b>
                      {shipment.shipping_city && (
                        <small style={{ display: "block", color: "var(--dash-muted, #77746d)", fontSize: "11.5px" }}>
                          {shipment.shipping_city}
                        </small>
                      )}
                    </td>
                    <td>
                      {awb ? (
                        <button
                          type="button"
                          className="wsOrderCopyChip"
                          onClick={() => copyTracking(shipment.id, awb)}
                          title="Copy tracking number"
                          style={{ fontFamily: "monospace", fontSize: "12px" }}
                        >
                          <span>{awb}</span>
                          {copiedId === shipment.id ? <Check size={11} color="#5c6e54" /> : <Copy size={11} />}
                        </button>
                      ) : (
                        <span style={{ color: "var(--dash-faint, #928d85)", fontSize: "12px" }}>Unassigned</span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: "var(--dash-ink, #141413)", fontSize: "12.5px" }}>
                        {shipment.courierName || shipment.provider || "—"}
                      </div>
                      {shipment.courier_service_type && (
                        <small style={{ color: "var(--dash-muted, #77746d)", fontSize: "11px" }}>{shipment.courier_service_type}</small>
                      )}
                    </td>
                    <td>
                      <span className={`statusBadge ${statusBadgeTone(shipment.courier_normalized_status)}`}>
                        {formatStatusLabel(shipment.courier_normalized_status)}
                      </span>
                      {shipment.courier_raw_status &&
                        shipment.courier_raw_status.toLowerCase() !==
                          formatStatusLabel(shipment.courier_normalized_status).toLowerCase() && (
                          <small style={{ display: "block", color: "var(--dash-muted, #77746d)", fontSize: "11px", marginTop: "2px" }}>
                            {shipment.courier_raw_status}
                          </small>
                        )}
                    </td>
                    <td style={{ fontSize: "12px", color: "var(--dash-muted, #66645e)", whiteSpace: "nowrap" }}>
                      {shipment.courier_last_synced_at
                        ? new Date(shipment.courier_last_synced_at).toLocaleString(undefined, {
                            day: "numeric",
                            month: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "Never"}
                    </td>
                    <td>
                      {shipment.courier_sync_error ? (
                        <span style={{ fontSize: "12px", color: "var(--dash-danger, #b91c1c)", fontWeight: 550 }}>
                          {shipment.courier_sync_error}
                        </span>
                      ) : shipment.isDelayed ? (
                        <span style={{ fontSize: "12px", color: "var(--dash-accent-ink, #9a3d15)", fontWeight: 600 }}>Delayed SLA</span>
                      ) : (
                        <span style={{ color: "var(--dash-faint, #a8a298)" }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {shipment.provider === "postex" && awb ? (
                        <button
                          type="button"
                          className="shopifyRowBtn"
                          onClick={() => syncShipment(shipment.id)}
                          disabled={syncing === shipment.id}
                        >
                          <RefreshCw size={12} className={syncing === shipment.id ? "animate-spin" : ""} />
                          {syncing === shipment.id ? "Syncing" : shipment.courier_sync_error ? "Retry" : "Sync"}
                        </button>
                      ) : (
                        <span style={{ color: "var(--dash-faint, #a8a298)", fontSize: "12px" }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center" }}>
                    <div
                      style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "10px",
                        background: "var(--dash-accent-soft, #fbf1eb)",
                        color: "var(--dash-accent-ink, #c4511f)",
                        display: "grid",
                        placeItems: "center",
                        margin: "0 auto 10px",
                      }}
                    >
                      <Truck size={18} />
                    </div>
                    <b style={{ display: "block", fontSize: "13.5px", color: "var(--dash-ink, #141413)" }}>
                      {hasActiveFilters ? "No shipments match your filters" : "No courier shipments tracked yet"}
                    </b>
                    <span style={{ fontSize: "12.5px", color: "var(--dash-muted, #77746d)" }}>
                      {hasActiveFilters
                        ? "Try clearing your status or carrier filters."
                        : "Booked orders with tracking numbers appear here automatically."}
                    </span>
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={7} className="emptyFinanceCell">
                    Loading courier shipments...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function CouriersPanel() {
  const sym = getCurrencySymbol();
  const [snapshot, setSnapshot] = useState({ setupAvailable: true, couriers: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState("postex");

  async function loadCouriers() {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/v1/couriers", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(extractApiError(result, "Unable to load couriers."));
      setSnapshot({
        setupAvailable: result.setupAvailable !== false,
        couriers: result.couriers || [],
      });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCouriers();
  }, []);

  useEffect(() => {
    if (!editing) return undefined;
    function handleEsc(e) {
      if (e.key === "Escape" && !saving) setEditing(null);
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [editing, saving]);

  function openCourierForm(account = null) {
    const next = account || {
      provider: "postex",
      status: "active",
      capabilities: { booking: true, tracking: true, settlements: true, cities: true, webhooks: false },
    };
    setEditing(next);
    setSelectedProvider(next.provider || "postex");
  }

  async function saveCourier(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const provider = String(data.get("provider") || "custom");
    const isPostex = provider === "postex";
    const name = String(data.get("name") || (isPostex ? "PostEx" : "")).trim();
    const code = String(data.get("code") || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    setSaving(true);
    setError("");
    try {
      const response = await apiFetch("/api/v1/couriers", {
        method: editing?.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          name,
          code,
          provider,
          status: data.get("status") || "active",
          isDefault: data.get("isDefault") === "on",
          apiBaseUrl: data.get("apiBaseUrl") || undefined,
          merchantId: data.get("merchantId") || undefined,
          pickupAddressCode: data.get("pickupAddressCode") || undefined,
          settings: {
            ...(editing?.settings || {}),
            coveredCities: String(data.get("coveredCities") || "")
              .split(",")
              .map((city) => city.trim())
              .filter(Boolean),
            estimatedCostPkr: Number(data.get("estimatedCostPkr") || 0),
            priority: Number(data.get("priority") || 0),
            codEnabled: isPostex ? true : data.get("codEnabled") === "on",
            prepaidEnabled: isPostex ? true : data.get("prepaidEnabled") === "on",
          },
          credentials: {
            apiToken: data.get("apiToken") || undefined,
            apiKey: data.get("apiKey") || undefined,
            apiSecret: data.get("apiSecret") || undefined,
            webhookSecret: data.get("webhookSecret") || undefined,
          },
          capabilities: isPostex
            ? { booking: true, tracking: true, settlements: true, cities: true, webhooks: false }
            : {
                booking: data.get("booking") === "on",
                tracking: data.get("tracking") === "on",
                settlements: data.get("settlements") === "on",
                cities: data.get("cities") === "on",
                webhooks: data.get("webhooks") === "on",
              },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(extractApiError(result, "Unable to save courier."));
      setEditing(null);
      await loadCouriers();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  const courier = editing || {
    provider: "postex",
    status: "active",
    capabilities: { booking: true, tracking: true, settlements: true, cities: true, webhooks: false },
  };
  const isPostex = selectedProvider === "postex";
  const activeCount = snapshot.couriers.filter((item) => item.status === "active").length;
  const defaultCarrier = snapshot.couriers.find((item) => item.isDefault)?.name || "None";

  return (
    <div className="wsScreenStack">
      <div className="wsPageHeader">
        <div>
          <h1>Carriers &amp; Couriers</h1>
          <p>Manage carrier API connections, city routing rules, and default dispatch accounts.</p>
        </div>
        <div className="wsPageActions">
          <button type="button" className="shopifyBtnSecondary" onClick={loadCouriers} disabled={loading}>
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <button type="button" className="shopifyBtnPrimary" onClick={() => openCourierForm(null)}>
            <Plus size={14} /> Add Carrier
          </button>
        </div>
      </div>

      {error && <div className="adminErrorBanner">{error}</div>}

      {!snapshot.setupAvailable && (
        <div className="inventoryAlert">
          <Truck size={16} />
          <div>
            <b>Courier database setup required</b>
            <span>
              Run <code>npm run db:migrate</code> to provision courier accounts.
            </span>
          </div>
        </div>
      )}

      {/* Minimal 3-Column Metric Strip */}
      <div className="wsMetricStrip" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div className="wsMetricCell">
          <span className="wsMetricLabel">Connected Carriers</span>
          <strong className="wsMetricValue">{snapshot.couriers.length}</strong>
          <span className="wsMetricSub">Configured integrations</span>
        </div>
        <div className="wsMetricCell">
          <span className="wsMetricLabel">Active for Dispatch</span>
          <strong className="wsMetricValue isAccent">{activeCount}</strong>
          <span className="wsMetricSub">Ready for AWB booking</span>
        </div>
        <div className="wsMetricCell">
          <span className="wsMetricLabel">Default Carrier</span>
          <strong className="wsMetricValue">{defaultCarrier}</strong>
          <span className="wsMetricSub">Primary dispatch account</span>
        </div>
      </div>

      {/* Carrier Directory Table */}
      <section className="adminCard" style={{ padding: 0, overflow: "hidden" }}>
        <div
          style={{
            padding: "14px 18px",
            borderBottom: "1px solid var(--dash-border, #f3eee5)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: "14.5px", fontWeight: 650, color: "var(--dash-ink, #141413)" }}>Carrier Accounts</h2>
            <span style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>
              API keys and secrets are encrypted server-side and never exposed in the browser.
            </span>
          </div>
          <button type="button" className="shopifyRowBtn" onClick={() => openCourierForm(null)}>
            <Plus size={13} /> New account
          </button>
        </div>

        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr>
                <th>Carrier</th>
                <th>Provider</th>
                <th>Routing &amp; Rate</th>
                <th>Capabilities</th>
                <th>Credentials</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.couriers.map((item) => {
                const activeCaps = Object.entries(item.capabilities || {})
                  .filter(([, active]) => active)
                  .map(([cap]) => cap);
                const hasCreds = Boolean(item.credentialState?.apiToken || item.credentialState?.apiKey);
                const cities = item.settings?.coveredCities;
                const citySummary =
                  Array.isArray(cities) && cities.length > 0
                    ? cities.length > 2
                      ? `${cities.slice(0, 2).join(", ")} +${cities.length - 2}`
                      : cities.join(", ")
                    : "All cities";

                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <b>{item.name}</b>
                        {item.isDefault && (
                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 650,
                              padding: "1px 7px",
                              borderRadius: "999px",
                              background: "var(--dash-accent-soft, #fbf1eb)",
                              color: "var(--dash-accent-ink, #c4511f)",
                              border: "1px solid var(--dash-border, #f4d9ca)",
                            }}
                          >
                            Default
                          </span>
                        )}
                      </div>
                      {item.code && (
                        <small style={{ fontFamily: "monospace", fontSize: "11px", color: "var(--dash-faint, #928d85)" }}>
                          {item.code}
                        </small>
                      )}
                    </td>
                    <td>
                      {courierProviderOptions.find(([id]) => id === item.provider)?.[1] || item.provider}
                    </td>
                    <td style={{ fontSize: "12px", color: "var(--dash-muted, #52504b)" }}>
                      <div>{citySummary}</div>
                      {Number(item.settings?.estimatedCostPkr || 0) > 0 && (
                        <small style={{ color: "var(--dash-faint, #928d85)" }}>
                          Est. {sym}{Number(item.settings.estimatedCostPkr).toLocaleString()} / parcel
                        </small>
                      )}
                    </td>
                    <td>
                      {activeCaps.length > 0 ? (
                        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                          {activeCaps.map((cap) => (
                            <span
                              key={cap}
                              style={{
                                fontSize: "11px",
                                fontWeight: 550,
                                padding: "1px 7px",
                                borderRadius: "6px",
                                background: "var(--dash-surface-2, #faf8f4)",
                                color: "var(--dash-muted, #52504b)",
                                border: "1px solid var(--dash-border, #e3e3e3)",
                                textTransform: "capitalize",
                              }}
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: "var(--dash-faint, #a8a298)" }}>—</span>
                      )}
                    </td>
                    <td>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "12px",
                          fontWeight: 600,
                          color: hasCreds ? "var(--dash-ok, #5c6e54)" : "var(--dash-muted, #77746d)",
                        }}
                      >
                        <span
                          style={{
                            width: "6px",
                            height: "6px",
                            borderRadius: "999px",
                            background: hasCreds ? "#97a88f" : "var(--dash-border, #d8cfc2)",
                          }}
                        />
                        {hasCreds ? "Saved" : item.provider === "manual" ? "Not required" : "Not added"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`statusBadge ${
                          item.status === "active"
                            ? "delivered"
                            : item.status === "paused"
                              ? "processing"
                              : "cancelled"
                        }`}
                      >
                        {formatStatusLabel(item.status)}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="shopifyRowBtn"
                        onClick={() => openCourierForm(item)}
                      >
                        Configure
                      </button>
                    </td>
                  </tr>
                );
              })}

              {!loading && snapshot.couriers.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center" }}>
                    <div
                      style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "10px",
                        background: "var(--dash-accent-soft, #fbf1eb)",
                        color: "var(--dash-accent-ink, #c4511f)",
                        display: "grid",
                        placeItems: "center",
                        margin: "0 auto 10px",
                      }}
                    >
                      <Truck size={18} />
                    </div>
                    <b style={{ display: "block", fontSize: "13.5px", color: "var(--dash-ink, #141413)" }}>
                      No carriers connected yet
                    </b>
                    <span style={{ display: "block", fontSize: "12.5px", color: "var(--dash-muted, #77746d)", marginBottom: "12px" }}>
                      Connect PostEx, TCS, Leopards, Trax, or a manual rider account to start booking shipments.
                    </span>
                    <button
                      type="button"
                      className="shopifyBtnPrimary"
                      onClick={() => openCourierForm(null)}
                    >
                      <Plus size={14} /> Connect Carrier
                    </button>
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={7} className="emptyFinanceCell">
                    Loading carrier accounts...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Clean Add / Edit Carrier Modal */}
      {editing && (
        <div
          className="wsModalScope"
          role="dialog"
          aria-modal="true"
          aria-label={editing.id ? "Edit carrier" : "Add carrier"}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(24, 24, 22, 0.45)",
            backdropFilter: "blur(3px)",
            zIndex: 10200,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setEditing(null);
          }}
        >
          <form
            key={editing.id || "new-carrier"}
            onSubmit={saveCourier}
            className="adminCard"
            style={{
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 0,
              borderRadius: "14px",
              boxShadow: "0 24px 56px rgba(24, 24, 22, 0.2)",
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid var(--dash-border, #f3eee5)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--dash-ink, #141413)" }}>
                  {editing.id ? `Configure ${editing.name}` : "Connect Carrier"}
                </h3>
                <span style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>
                  {isPostex
                    ? "Enter your PostEx merchant API token. Endpoints and settlements are preconfigured."
                    : "Configure credentials, city routing rules, and supported capabilities."}
                </span>
              </div>
              <button
                type="button"
                className="shopifyRowBtn"
                onClick={() => setEditing(null)}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "18px 20px", display: "grid", gap: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: isPostex ? "1fr" : "1fr 1fr", gap: "12px" }}>
                <label className="shopifyFieldLabel">
                  Provider
                  <select
                    name="provider"
                    className="shopifySelect"
                    value={selectedProvider}
                    onChange={(e) => setSelectedProvider(e.target.value)}
                  >
                    {courierProviderOptions.map(([id, label]) => (
                      <option value={id} key={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                {!isPostex && (
                  <label className="shopifyFieldLabel">
                    Display Name
                    <input
                      name="name"
                      required
                      className="shopifyInput"
                      defaultValue={courier.name || ""}
                      placeholder="e.g. Leopards COD"
                    />
                  </label>
                )}
              </div>

              {isPostex ? (
                <>
                  <input type="hidden" name="name" value={courier.name || "PostEx"} />
                  <input type="hidden" name="code" value={courier.code || "postex"} />
                  <input type="hidden" name="status" value="active" />

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <label className="shopifyFieldLabel">
                      PostEx API Token
                      <input
                        name="apiToken"
                        type="password"
                        className="shopifyInput"
                        autoComplete="new-password"
                        required={!courier.credentialState?.apiToken}
                        placeholder={courier.credentialPreview?.apiToken || "Paste API token"}
                      />
                    </label>
                    <label className="shopifyFieldLabel">
                      Pickup Address Code <span className="shopifyLabelHint">(optional)</span>
                      <input
                        name="pickupAddressCode"
                        className="shopifyInput"
                        defaultValue={courier.pickupAddressCode || ""}
                        placeholder="Optional PostEx pickup code"
                      />
                    </label>
                  </div>

                  <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "12.5px", fontWeight: 550, color: "var(--dash-ink-2, #353431)", cursor: "pointer" }}>
                    <input name="isDefault" type="checkbox" defaultChecked={Boolean(courier.isDefault)} />
                    Set PostEx as default dispatch carrier
                  </label>
                </>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <label className="shopifyFieldLabel">
                      Internal Code
                      <input
                        name="code"
                        required
                        className="shopifyInput"
                        defaultValue={courier.code || ""}
                        placeholder="leopards-cod"
                        pattern="[A-Za-z0-9_-]+"
                      />
                    </label>
                    <label className="shopifyFieldLabel">
                      Status
                      <select name="status" className="shopifySelect" defaultValue={courier.status || "active"}>
                        <option value="active">Active</option>
                        <option value="paused">Paused</option>
                        <option value="disconnected">Disconnected</option>
                      </select>
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <label className="shopifyFieldLabel">
                      API Base URL <span className="shopifyLabelHint">(optional)</span>
                      <input
                        name="apiBaseUrl"
                        type="url"
                        className="shopifyInput"
                        defaultValue={courier.apiBaseUrl || ""}
                        placeholder="https://api.carrier.com/v1"
                      />
                    </label>
                    <label className="shopifyFieldLabel">
                      Merchant / Account ID
                      <input
                        name="merchantId"
                        className="shopifyInput"
                        defaultValue={courier.merchantId || ""}
                        placeholder="Optional account ID"
                      />
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", alignItems: "end" }}>
                    <label className="shopifyFieldLabel">
                      Pickup Address Code
                      <input
                        name="pickupAddressCode"
                        className="shopifyInput"
                        defaultValue={courier.pickupAddressCode || ""}
                        placeholder="Optional"
                      />
                    </label>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", fontSize: "12.5px", fontWeight: 550, color: "var(--dash-ink-2, #353431)", cursor: "pointer" }}>
                      <input name="isDefault" type="checkbox" defaultChecked={Boolean(courier.isDefault)} />
                      Set as default carrier
                    </label>
                  </div>

                  <div style={{ borderTop: "1px solid var(--dash-border, #f3eee5)", paddingTop: "12px", display: "grid", gap: "10px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 650, color: "var(--dash-ink, #141413)" }}>Routing &amp; Cost Rules</span>
                    <div style={{ display: "grid", gridTemplateColumns: "1.3fr 0.7fr", gap: "12px" }}>
                      <label className="shopifyFieldLabel">
                        Covered Cities <span className="shopifyLabelHint">(blank = all)</span>
                        <input
                          name="coveredCities"
                          className="shopifyInput"
                          defaultValue={
                            Array.isArray(courier.settings?.coveredCities)
                              ? courier.settings.coveredCities.join(", ")
                              : ""
                          }
                          placeholder="Lahore, Karachi, Islamabad"
                        />
                      </label>
                      <label className="shopifyFieldLabel">
                        Est. Rate ({sym})
                        <input
                          name="estimatedCostPkr"
                          type="number"
                          min="0"
                          className="shopifyInput"
                          defaultValue={courier.settings?.estimatedCostPkr || 0}
                        />
                      </label>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: "12px", alignItems: "end" }}>
                      <label className="shopifyFieldLabel">
                        Priority
                        <input
                          name="priority"
                          type="number"
                          min="0"
                          className="shopifyInput"
                          defaultValue={courier.settings?.priority || 0}
                        />
                      </label>
                      <div style={{ display: "flex", gap: "16px", height: "36px", alignItems: "center", fontSize: "12.5px", color: "var(--dash-ink-2, #353431)" }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                          <input
                            name="codEnabled"
                            type="checkbox"
                            defaultChecked={courier.settings?.codEnabled !== false}
                          />
                          COD
                        </label>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                          <input
                            name="prepaidEnabled"
                            type="checkbox"
                            defaultChecked={courier.settings?.prepaidEnabled !== false}
                          />
                          Prepaid
                        </label>
                      </div>
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid var(--dash-border, #f3eee5)", paddingTop: "12px", display: "grid", gap: "10px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 650, color: "var(--dash-ink, #141413)" }}>
                      API Credentials <span style={{ fontWeight: 400, color: "var(--dash-faint, #928d85)" }}>(leave blank to keep existing)</span>
                    </span>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <label className="shopifyFieldLabel">
                        API Token
                        <input
                          name="apiToken"
                          type="password"
                          className="shopifyInput"
                          autoComplete="new-password"
                          placeholder={courier.credentialPreview?.apiToken || "Optional token"}
                        />
                      </label>
                      <label className="shopifyFieldLabel">
                        API Key
                        <input
                          name="apiKey"
                          type="password"
                          className="shopifyInput"
                          autoComplete="new-password"
                          placeholder={courier.credentialPreview?.apiKey || "Optional key"}
                        />
                      </label>
                      <label className="shopifyFieldLabel">
                        API Secret
                        <input
                          name="apiSecret"
                          type="password"
                          className="shopifyInput"
                          autoComplete="new-password"
                          placeholder={courier.credentialState?.apiSecret ? "Saved — enter to replace" : "Optional secret"}
                        />
                      </label>
                      <label className="shopifyFieldLabel">
                        Webhook Secret
                        <input
                          name="webhookSecret"
                          type="password"
                          className="shopifyInput"
                          autoComplete="new-password"
                          placeholder={courier.credentialState?.webhookSecret ? "Saved — enter to replace" : "Optional secret"}
                        />
                      </label>
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid var(--dash-border, #f3eee5)", paddingTop: "12px", display: "grid", gap: "8px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 650, color: "var(--dash-ink, #141413)" }}>Capabilities</span>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "8px", fontSize: "12.5px", color: "var(--dash-ink-2, #353431)" }}>
                      {[
                        ["booking", "Create shipment"],
                        ["tracking", "Tracking sync"],
                        ["settlements", "COD settlements"],
                        ["cities", "City lookup"],
                        ["webhooks", "Webhook updates"],
                      ].map(([key, label]) => (
                        <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                          <input name={key} type="checkbox" defaultChecked={Boolean(courier.capabilities?.[key])} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: "14px 20px",
                background: "var(--dash-surface-2, #faf8f4)",
                borderTop: "1px solid var(--dash-border, #f3eee5)",
                display: "flex",
                justifyContent: "flex-end",
                gap: "8px",
              }}
            >
              <button
                type="button"
                className="shopifyBtnSecondary"
                onClick={() => setEditing(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="shopifyBtnPrimary"
                disabled={saving || !snapshot.setupAvailable}
              >
                {saving ? "Saving..." : editing.id ? "Save Changes" : "Connect Carrier"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
