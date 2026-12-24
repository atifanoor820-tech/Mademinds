"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  FileSpreadsheet,
  Filter,
  Globe,
  Layers,
  Percent,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  X,
} from "lucide-react";
import { apiFetch } from "../../lib/apiClient";
import { formatTenantMoney, getActiveCurrencyCode } from "../../lib/formatCurrency";
import StoreFunnelReport, { funnelCsv } from "./StoreFunnelReport";

const REPORT_TABS = [
  { id: "salesOverTime", label: "Sales Over Time", icon: TrendingUp },
  { id: "storeFunnel", label: "Store Funnel", icon: Filter },
  { id: "orderFunnel", label: "Order Funnel", icon: Layers },
  { id: "codAndRtoByCity", label: "COD & RTO by City", icon: Globe },
  { id: "productPerformance", label: "SKU Performance", icon: BarChart3 },
  { id: "categoryBreakdown", label: "Categories", icon: Layers },
  { id: "inventoryValuation", label: "Inventory Valuation", icon: FileSpreadsheet },
  { id: "customerCohorts", label: "Customer Cohorts", icon: Users },
  { id: "courierSla", label: "Courier SLA", icon: Truck },
  { id: "marketingRoas", label: "Meta Ads & ROAS", icon: Target },
  { id: "returnsBreakdown", label: "Returns & Reasons", icon: RotateCcw },
  { id: "pnlAndTaxSummary", label: "P&L, Tax & Profit", icon: Coins },
];

function downloadCsv(filename, headers, rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function DeltaPill({ value }) {
  if (value === null || value === undefined) return null;
  const pos = value >= 0;
  return (
    <span
      style={{
        padding: "2px 7px",
        borderRadius: "999px",
        fontSize: "11px",
        fontWeight: 700,
        background: pos ? "var(--dash-ok-bg, #edf1ea)" : "var(--dash-danger-bg, #fee2e2)",
        color: pos ? "var(--dash-muted, #4d5c45)" : "var(--dash-danger, #991b1b)",
      }}
    >
      {pos ? `+${value}%` : `${value}%`} vs prior
    </span>
  );
}

export default function AnalyticsSuiteWorkspace() {
  const [topView, setTopView] = useState("reports"); // "reports" | "financial_completeness"
  const [activeReport, setActiveReport] = useState("salesOverTime");
  const [period, setPeriod] = useState("30");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [baseCurrency, setBaseCurrency] = useState(() => getActiveCurrencyCode());

  const [suiteData, setSuiteData] = useState(null);
  const [finConfig, setFinConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Forms for Financial Completeness & Meta Ads Logger
  const [payForm, setPayForm] = useState({ orderId: "", amount: "", method: "bank_transfer", accountId: "", reference: "", notes: "" });
  const [taxForm, setTaxForm] = useState({ name: "GST / Sales Tax", code: "GST", countryCode: "PK", region: "", ratePct: "16", isInclusive: true });
  const [fxForm, setFxForm] = useState({ baseCurrency: "USD", quoteCurrency: "PKR", rate: "278.5" });
  const [showMetaForm, setShowMetaForm] = useState(false);
  const [metaForm, setMetaForm] = useState({
    name: "",
    platform: "Meta Ads",
    utmCampaign: "",
    adSetName: "",
    occurredOn: new Date().toISOString().slice(0, 10),
    spend: "",
    impressions: "",
    linkClicks: "",
    landingPageViews: "",
    metaPurchases: "",
    attributedSales: "",
    notesText: "",
  });

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ period, currency: baseCurrency });
      if (period === "custom" && fromDate && toDate) {
        qs.set("from", fromDate);
        qs.set("to", toDate);
      }
      const res = await apiFetch(`/api/v1/analytics/reports?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to load 11-report analytics suite.");
      setSuiteData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [period, fromDate, toDate, baseCurrency]);

  const loadFinanceCompleteness = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/v1/finance/completeness", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to load financial completeness config.");
      setFinConfig(data);
      if (data.recentOrders?.[0] && !payForm.orderId) {
        setPayForm((p) => ({
          ...p,
          orderId: data.recentOrders[0].id,
          amount: String(data.recentOrders[0].total || ""),
          accountId: data.accounts?.[0]?.id || "",
        }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [payForm.orderId]);

  useEffect(() => {
    if (topView === "reports") {
      loadAnalytics();
    } else {
      loadFinanceCompleteness();
    }
  }, [topView, loadAnalytics, loadFinanceCompleteness]);

  async function handleRecordPayment(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: payForm.orderId,
          amount: Number(payForm.amount),
          method: payForm.method,
          accountId: payForm.accountId || null,
          reference: payForm.reference,
          notes: payForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to record payment.");
      setNotice("Order payment captured and posted to Finance Cashbook.");
      setPayForm((p) => ({ ...p, reference: "", notes: "" }));
      await loadFinanceCompleteness();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTaxRate(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/finance/tax-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: taxForm.name,
          code: taxForm.code,
          countryCode: taxForm.countryCode,
          region: taxForm.region,
          ratePct: Number(taxForm.ratePct),
          isInclusive: taxForm.isInclusive,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to save tax rate.");
      setNotice(`Tax rule "${taxForm.name} (${taxForm.ratePct}%)" saved.`);
      await loadFinanceCompleteness();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTaxRate(id) {
    setBusy(true);
    try {
      await apiFetch(`/api/v1/finance/tax-rates/${id}`, { method: "DELETE" });
      await loadFinanceCompleteness();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveFxRate(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/finance/fx-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseCurrency: fxForm.baseCurrency,
          quoteCurrency: fxForm.quoteCurrency,
          rate: Number(fxForm.rate),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to save FX rate.");
      setNotice(`FX rate 1 ${fxForm.baseCurrency} = ${fxForm.rate} ${fxForm.quoteCurrency} saved.`);
      await loadFinanceCompleteness();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReconcileBatch(batch) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`/api/v1/finance/reconcile-batch/${batch.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: finConfig?.accounts?.[0]?.id || null,
          receivedAmount: batch.expectedBank,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Reconciliation failed.");
      setNotice(`Settlement batch ${batch.batchNumber} reconciled and linked to bank ledger.`);
      await loadFinanceCompleteness();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMetaCampaign(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/analytics/meta-campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: metaForm.name.trim(),
          platform: metaForm.platform,
          currencyCode: cur,
          occurredOn: metaForm.occurredOn,
          utmCampaign: metaForm.utmCampaign.trim(),
          adSetName: metaForm.adSetName.trim(),
          spend: Number(metaForm.spend || 0),
          impressions: Number(metaForm.impressions || 0),
          linkClicks: Number(metaForm.linkClicks || 0),
          landingPageViews: Number(metaForm.landingPageViews || 0),
          metaPurchases: Number(metaForm.metaPurchases || 0),
          attributedSales: Number(metaForm.attributedSales || 0),
          newCustomers: Number(metaForm.metaPurchases || 0),
          notesText: metaForm.notesText.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || data?.error || "Unable to save Meta campaign metrics.");
      setNotice(`Saved campaign "${metaForm.name.trim()}" — ROAS, CPA & profit updated.`);
      setMetaForm((p) => ({
        ...p,
        name: "",
        utmCampaign: "",
        adSetName: "",
        spend: "",
        impressions: "",
        linkClicks: "",
        landingPageViews: "",
        metaPurchases: "",
        attributedSales: "",
        notesText: "",
      }));
      setShowMetaForm(false);
      await loadAnalytics();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMetaCampaign(id) {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/api/v1/analytics/meta-campaigns/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.error?.message || d?.error || "Unable to delete campaign entry.");
      }
      await loadAnalytics();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const cur = suiteData?.currencyCode || baseCurrency || "USD";
  const r = suiteData?.reports || {};

  function exportActiveReportCsv() {
    if (!r) return;
    if (activeReport === "salesOverTime") {
      downloadCsv(
        "report-1-sales-over-time.csv",
        ["Date", "Orders", "Gross Sales", "Delivered Revenue", "Refunds", "Net Revenue"],
        (r.salesOverTime?.series || []).map((d) => [d.date, d.orders, d.grossSales, d.deliveredRevenue, d.refunds, d.netRevenue]),
      );
    } else if (activeReport === "storeFunnel" && r.storeFunnel) {
      downloadCsv("report-store-funnel.csv", ...funnelCsv(r.storeFunnel));
    } else if (activeReport === "codAndRtoByCity") {
      downloadCsv(
        "report-3-cod-rto-by-city.csv",
        ["City", "Total Orders", "COD Orders", "Prepaid Orders", "Delivered", "RTO Count", "RTO %", "Revenue"],
        (r.codAndRtoByCity || []).map((c) => [c.city, c.totalOrders, c.codOrders, c.prepaidOrders, c.delivered, c.rtoCount, c.rtoRatePct, c.revenue]),
      );
    } else if (activeReport === "productPerformance") {
      downloadCsv(
        "report-4-sku-performance.csv",
        ["Product", "SKU", "Category", "Units Sold", "Revenue", "COGS", "Gross Profit", "Margin %", "Return %"],
        (r.productPerformance || []).map((p) => [p.title, p.sku, p.category, p.unitsSold, p.revenue, p.cogs, p.grossProfit, p.marginPct, p.returnRatePct]),
      );
    } else if (activeReport === "marketingRoas") {
      downloadCsv(
        "report-9-meta-ads-roas.csv",
        [
          "Campaign",
          "Platform",
          "UTM Campaign",
          "Date",
          "Spend",
          "Impressions",
          "Link Clicks",
          "CPM",
          "CTR %",
          "CPC",
          "Placed Orders",
          "Delivered Orders",
          "RTO %",
          "Placed ROAS",
          "Delivered ROAS",
          "Real CPA",
          "Est. Net Profit",
          "Decision Verdict",
        ],
        (r.marketingRoas?.campaigns || []).map((c) => [
          c.name,
          c.platform,
          c.utmCampaign || "",
          c.occurredOn,
          c.spend,
          c.impressions || 0,
          c.linkClicks || 0,
          c.cpm || 0,
          c.ctrPct || 0,
          c.cpc || 0,
          c.placedOrders || 0,
          c.deliveredOrders || 0,
          c.rtoRatePct || 0,
          c.placedRoas ?? c.roas,
          c.deliveredRoas ?? c.roas,
          c.deliveredCpa ?? c.cpa,
          c.estNetProfit ?? 0,
          c.verdict?.label || "",
        ]),
      );
    } else if (activeReport === "pnlAndTaxSummary") {
      downloadCsv(
        "report-11-order-profitability.csv",
        ["Order #", "Date", "Customer", "Status", "Revenue", "COGS", "Courier Fee", "Est. Tax", "Net Profit", "Margin %"],
        (r.pnlAndTaxSummary?.orderProfitability || []).map((o) => [o.orderNumber, o.date, o.customer, o.status, o.revenue, o.cogs, o.courierFee, o.estimatedTax, o.netProfit, o.marginPct]),
      );
    } else {
      downloadCsv(
        `analytics-${activeReport}.csv`,
        ["Report", "Currency", "Generated At"],
        [[activeReport, cur, new Date().toISOString()]],
      );
    }
  }

  return (
    <div className="wsScreenStack">
      {/* Clean Page Header */}
      <div className="wsPageHeader">
        <div>
          <h1>Analytics &amp; Reports</h1>
          <p>Multi-currency revenue, cohort retention, courier SLA, and order-level P&amp;L.</p>
        </div>

        <div className="wsSubTabBar" style={{ borderBottom: "none", paddingBottom: 0 }}>
          <button
            type="button"
            className={`wsSubTab ${topView === "reports" && activeReport !== "marketingRoas" ? "isActive" : ""}`}
            onClick={() => {
              setTopView("reports");
              if (activeReport === "marketingRoas") setActiveReport("salesOverTime");
            }}
          >
            <BarChart3 size={14} /> Reports
          </button>
          <button
            type="button"
            className={`wsSubTab ${topView === "reports" && activeReport === "marketingRoas" ? "isActive" : ""}`}
            onClick={() => {
              setTopView("reports");
              setActiveReport("marketingRoas");
            }}
          >
            <Target size={14} /> Meta Ads &amp; ROAS
          </button>
          <button
            type="button"
            className={`wsSubTab ${topView === "financial_completeness" ? "isActive" : ""}`}
            onClick={() => setTopView("financial_completeness")}
          >
            <CreditCard size={14} /> Payments, Tax &amp; FX
          </button>
        </div>
      </div>

      {error && <div className="adminErrorBanner">{error}</div>}
      {notice && <div className="wsNoticeBanner">{notice}</div>}

      {/* ================================================================= */}
      {/* VIEW 1: 11-REPORT ANALYTICS SUITE                                 */}
      {/* ================================================================= */}
      {topView === "reports" && (
        <>
          {/* Period & Consolidated Currency Controls */}
          <section className="adminCard" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <div className="wsSubTabBar" style={{ borderBottom: "none", paddingBottom: 0 }}>
              {[
                { id: "today", label: "Today" },
                { id: "7", label: "7D" },
                { id: "30", label: "30D" },
                { id: "90", label: "90D" },
                { id: "all", label: "All" },
                { id: "custom", label: "Custom" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`wsSubTab ${period === p.id ? "isActive" : ""}`}
                  onClick={() => setPeriod(p.id)}
                >
                  {p.label}
                </button>
              ))}
              {period === "custom" && (
                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                  <input type="date" className="shopifyInput" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                  <span>to</span>
                  <input type="date" className="shopifyInput" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <label style={{ fontSize: "12px", fontWeight: 600, color: "var(--dash-muted, #66645e)", display: "flex", alignItems: "center", gap: "6px" }}>
                Currency
                <select className="shopifyInput" style={{ width: "86px", height: "32px" }} value={baseCurrency} onChange={(e) => setBaseCurrency(e.target.value)}>
                  {["USD", "PKR", "AED", "SAR", "GBP", "EUR", "CAD", "AUD", "INR"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <button type="button" className="shopifyRowBtn" onClick={exportActiveReportCsv}>
                <Download size={13} /> Export
              </button>
              <button type="button" className="shopifyRowBtn" onClick={() => window.print()}>
                <Printer size={13} /> Print
              </button>
              <button type="button" className="shopifyRowBtn" onClick={loadAnalytics} disabled={loading}>
                <RefreshCw size={13} />
              </button>
            </div>
          </section>

          {/* 2-Column Minimalist Reports Studio */}
          <div className="wsSettingsShell">
            <aside className="wsSettingsRail" aria-label="Analytics reports">
              <div className="wsSettingsGroup">
                <div className="wsSettingsGroupLabel">Reports</div>
                {REPORT_TABS.map((t) => {
                  const Icon = t.icon;
                  const active = activeReport === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`wsSettingsNavBtn ${active ? "isActive" : ""}`}
                      onClick={() => setActiveReport(t.id)}
                    >
                      <Icon size={14} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="wsSettingsCanvas">
              {loading || !suiteData ? (
                <div className="adminCard" style={{ padding: "40px", textAlign: "center", color: "var(--dash-muted, #66645e)" }}>
                  Loading analytics report...
                </div>
              ) : (
                <section className="adminCard" style={{ padding: "22px", display: "grid", gap: "18px" }}>
              {/* REPORT 1: SALES OVER TIME */}
              {activeReport === "salesOverTime" && r.salesOverTime && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px" }}>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Gross Placed Sales</div>
                      <div style={{ fontSize: "22px", fontWeight: 700, margin: "4px 0" }}>{formatTenantMoney(r.salesOverTime.grossSales, cur)}</div>
                      <DeltaPill value={r.salesOverTime.grossSalesChangePct} />
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Delivered Revenue</div>
                      <div style={{ fontSize: "22px", fontWeight: 700, margin: "4px 0", color: "var(--dash-ok, #62745a)" }}>{formatTenantMoney(r.salesOverTime.deliveredRevenue, cur)}</div>
                      <DeltaPill value={r.salesOverTime.deliveredChangePct} />
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Refunds Issued</div>
                      <div style={{ fontSize: "22px", fontWeight: 700, margin: "4px 0", color: "var(--dash-danger, #b91c1c)" }}>{formatTenantMoney(r.salesOverTime.refunds, cur)}</div>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Net Recognized Revenue</div>
                      <div style={{ fontSize: "22px", fontWeight: 700, margin: "4px 0" }}>{formatTenantMoney(r.salesOverTime.netRevenue, cur)}</div>
                      <DeltaPill value={r.salesOverTime.ordersChangePct} />
                    </div>
                  </div>
                  <div className="adminTableWrap">
                    <table className="adminTable">
                      <thead>
                        <tr><th>Date</th><th>Orders</th><th>Gross Sales</th><th>Delivered Revenue</th><th>Refunds</th><th>Net Revenue</th></tr>
                      </thead>
                      <tbody>
                        {(r.salesOverTime.series || []).map((d) => (
                          <tr key={d.date}>
                            <td><b>{d.date}</b></td>
                            <td>{d.orders}</td>
                            <td>{formatTenantMoney(d.grossSales, cur)}</td>
                            <td>{formatTenantMoney(d.deliveredRevenue, cur)}</td>
                            <td>{formatTenantMoney(d.refunds, cur)}</td>
                            <td><b>{formatTenantMoney(d.netRevenue, cur)}</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {activeReport === "storeFunnel" && r.storeFunnel && <StoreFunnelReport report={r.storeFunnel} />}

              {/* REPORT 2: ORDER FUNNEL */}
              {activeReport === "orderFunnel" && r.orderFunnel && (
                <div style={{ display: "grid", gap: "10px" }}>
                  <h3 style={{ margin: 0, fontSize: "16px" }}>Order Lifecycle &amp; Fulfillment Conversion Funnel</h3>
                  {(r.orderFunnel.stages || []).map((st) => (
                    <div key={st.stage} style={{ padding: "12px 14px", border: "1px solid var(--dash-border, #e3e3e3)", borderRadius: "8px", display: "grid", gap: "6px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "13.5px" }}>
                        <span>{st.stage}</span>
                        <span>{st.count} orders ({st.conversionPct}%)</span>
                      </div>
                      <div style={{ height: "6px", background: "var(--dash-surface-2, #ededed)", borderRadius: "3px", overflow: "hidden" }}>
                        <div style={{ width: `${Math.min(100, st.conversionPct)}%`, height: "100%", background: "#c4511f", borderRadius: "3px" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* REPORT 3: COD & RTO BY CITY */}
              {activeReport === "codAndRtoByCity" && (
                <div className="adminTableWrap">
                  <table className="adminTable">
                    <thead>
                      <tr><th>City</th><th>Total Orders</th><th>COD Orders</th><th>Prepaid</th><th>Delivered</th><th>RTO / Returned</th><th>RTO Rate %</th><th>Total Volume</th></tr>
                    </thead>
                    <tbody>
                      {(r.codAndRtoByCity || []).map((c) => (
                        <tr key={c.city}>
                          <td><b>{c.city}</b></td>
                          <td>{c.totalOrders}</td>
                          <td>{c.codOrders}</td>
                          <td>{c.prepaidOrders}</td>
                          <td style={{ color: "var(--dash-ok, #62745a)", fontWeight: 700 }}>{c.delivered}</td>
                          <td style={{ color: c.rtoCount > 0 ? "var(--dash-danger, #b91c1c)" : "var(--dash-muted, #77746d)", fontWeight: 700 }}>{c.rtoCount}</td>
                          <td><b>{c.rtoRatePct}%</b></td>
                          <td>{formatTenantMoney(c.revenue, cur)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* REPORT 4: PRODUCT & SKU PERFORMANCE */}
              {activeReport === "productPerformance" && (
                <div className="adminTableWrap">
                  <table className="adminTable">
                    <thead>
                      <tr><th>Product / Title</th><th>SKU</th><th>Category</th><th>Units Sold</th><th>Revenue</th><th>COGS</th><th>Gross Profit</th><th>Margin %</th><th>Return Rate</th></tr>
                    </thead>
                    <tbody>
                      {(r.productPerformance || []).map((p) => (
                        <tr key={p.key}>
                          <td><b>{p.title}</b></td>
                          <td><code>{p.sku}</code></td>
                          <td>{p.category}</td>
                          <td><b>{p.unitsSold}</b></td>
                          <td>{formatTenantMoney(p.revenue, cur)}</td>
                          <td>{formatTenantMoney(p.cogs, cur)}</td>
                          <td style={{ color: p.grossProfit >= 0 ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)", fontWeight: 700 }}>{formatTenantMoney(p.grossProfit, cur)}</td>
                          <td><b>{p.marginPct}%</b></td>
                          <td>{p.returnRatePct}% ({p.returnedUnits})</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* REPORT 5: CATEGORY BREAKDOWN */}
              {activeReport === "categoryBreakdown" && (
                <div className="adminTableWrap">
                  <table className="adminTable">
                    <thead>
                      <tr><th>Category</th><th>Units Sold</th><th>Revenue</th><th>COGS</th><th>Gross Profit</th><th>Revenue Share %</th></tr>
                    </thead>
                    <tbody>
                      {(r.categoryBreakdown || []).map((c) => (
                        <tr key={c.category}>
                          <td><b>{c.category}</b></td>
                          <td>{c.unitsSold}</td>
                          <td>{formatTenantMoney(c.revenue, cur)}</td>
                          <td>{formatTenantMoney(c.cogs, cur)}</td>
                          <td><b>{formatTenantMoney(c.grossProfit, cur)}</b></td>
                          <td>{c.sharePct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* REPORT 6: INVENTORY VALUATION */}
              {activeReport === "inventoryValuation" && r.inventoryValuation && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "12px" }}>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>On-Hand / Available</div>
                      <div style={{ fontSize: "20px", fontWeight: 700 }}>{r.inventoryValuation.onHandUnits} / {r.inventoryValuation.availableUnits}</div>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Cost Valuation (COGS)</div>
                      <div style={{ fontSize: "20px", fontWeight: 700 }}>{formatTenantMoney(r.inventoryValuation.costValuation, cur)}</div>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Retail Valuation</div>
                      <div style={{ fontSize: "20px", fontWeight: 700 }}>{formatTenantMoney(r.inventoryValuation.retailValuation, cur)}</div>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Projected Gross Profit</div>
                      <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--dash-ok, #62745a)" }}>{formatTenantMoney(r.inventoryValuation.projectedProfit, cur)}</div>
                    </div>
                  </div>
                  <div className="adminTableWrap">
                    <table className="adminTable">
                      <thead>
                        <tr><th>SKU</th><th>Product Variant</th><th>On Hand</th><th>Reserved</th><th>Available</th><th>Cost Val</th><th>Retail Val</th><th>Health / Aging</th></tr>
                      </thead>
                      <tbody>
                        {(r.inventoryValuation.items || []).map((it) => (
                          <tr key={it.variantId}>
                            <td><code>{it.sku}</code></td>
                            <td><b>{it.title}</b></td>
                            <td>{it.onHand}</td>
                            <td>{it.reserved}</td>
                            <td><b>{it.available}</b></td>
                            <td>{formatTenantMoney(it.costValuation, cur)}</td>
                            <td>{formatTenantMoney(it.retailValuation, cur)}</td>
                            <td>
                              <span className={`statusBadge ${it.status === "Healthy" ? "activeStatus" : "cancelled"}`}>{it.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* REPORT 7: CUSTOMER COHORTS */}
              {activeReport === "customerCohorts" && r.customerCohorts && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "12px" }}>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Total Buyers</div><div style={{ fontSize: "20px", fontWeight: 700 }}>{r.customerCohorts.totalCustomers}</div></div>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Repeat Purchase Rate</div><div style={{ fontSize: "20px", fontWeight: 700, color: "var(--dash-ok, #62745a)" }}>{r.customerCohorts.repeatRatePct}%</div></div>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>VIP Buyers</div><div style={{ fontSize: "20px", fontWeight: 700 }}>{r.customerCohorts.vipCount}</div></div>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>At-Risk COD Buyers</div><div style={{ fontSize: "20px", fontWeight: 700, color: "var(--dash-danger, #b91c1c)" }}>{r.customerCohorts.atRiskCount}</div></div>
                  </div>
                  <div className="adminTableWrap">
                    <table className="adminTable">
                      <thead>
                        <tr><th>Top Customer</th><th>City</th><th>Orders</th><th>COD Reliability</th><th>Lifetime Value</th><th>Segments</th></tr>
                      </thead>
                      <tbody>
                        {(r.customerCohorts.topCustomers || []).map((c) => (
                          <tr key={c.id}>
                            <td><b>{c.fullName}</b><div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)" }}>{c.phone}</div></td>
                            <td>{c.city || "—"}</td>
                            <td><b>{c.ordersCount}</b></td>
                            <td>{c.codReliabilityPct}%</td>
                            <td><b>{formatTenantMoney(c.lifetimeValue, cur)}</b></td>
                            <td>{(c.segments || []).join(", ")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* REPORT 8: COURIER SLA */}
              {activeReport === "courierSla" && (
                <div className="adminTableWrap">
                  <table className="adminTable">
                    <thead>
                      <tr><th>Carrier</th><th>Shipments</th><th>Delivered</th><th>In Transit</th><th>RTO / Failed</th><th>Delayed &gt;5d</th><th>Delivery Success %</th><th>COD Volume</th></tr>
                    </thead>
                    <tbody>
                      {(r.courierSla || []).map((c) => (
                        <tr key={c.carrier}>
                          <td><b>{c.carrier}</b></td>
                          <td>{c.shipments}</td>
                          <td style={{ color: "var(--dash-ok, #62745a)", fontWeight: 700 }}>{c.delivered}</td>
                          <td>{c.inTransit}</td>
                          <td style={{ color: "var(--dash-danger, #b91c1c)", fontWeight: 700 }}>{c.rtoOrFailed}</td>
                          <td>{c.delayedCount}</td>
                          <td><b>{c.deliverySuccessPct}%</b></td>
                          <td>{formatTenantMoney(c.codVolume, cur)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* REPORT 9: META ADS, TRUE DELIVERED ROAS & ATTRIBUTION COMMAND CENTER */}
              {activeReport === "marketingRoas" && r.marketingRoas && (() => {
                const m = r.marketingRoas;
                const cm = m.creativeMetrics || {};
                const fn = m.funnel || {};
                const capi = m.capiHealth || {};
                const vTone = m.accountVerdict?.tone || "slate";
                const verdictBg =
                  vTone === "green" ? "#edf1ea" : vTone === "blue" ? "#fbf1eb" : vTone === "amber" ? "#fbf1eb" : vTone === "red" ? "#fef2f2" : "#f7f7f7";
                const verdictBorder =
                  vTone === "green" ? "#e6ebe2" : vTone === "blue" ? "#f3d2c0" : vTone === "amber" ? "#f7e3d7" : vTone === "red" ? "#fecaca" : "#e3e3e3";
                const verdictColor =
                  vTone === "green" ? "#4d5c45" : vTone === "blue" ? "#7a3415" : vTone === "amber" ? "#9a3d15" : vTone === "red" ? "#991b1b" : "#353431";

                return (
                  <div style={{ display: "grid", gap: "16px", minWidth: 0 }}>
                    {/* 1. Account Scaling Verdict + Log Meta Campaign Action */}
                    <div
                      style={{
                        padding: "14px 16px",
                        borderRadius: "10px",
                        background: verdictBg,
                        border: `1px solid ${verdictBorder}`,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: "1 1 320px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "2px 9px",
                              borderRadius: "999px",
                              background: "var(--dash-surface, #ffffff)",
                              border: `1px solid ${verdictBorder}`,
                              color: verdictColor,
                              fontSize: "11.5px",
                              fontWeight: 700,
                            }}
                          >
                            <Sparkles size={12} />
                            {m.accountVerdict?.label || "Meta Ads Overview"}
                          </span>
                          <span style={{ fontSize: "12px", color: "var(--dash-muted, #52504b)", fontWeight: 600 }}>
                            Break-Even ROAS: <b>{m.breakEvenRoas ?? 2}x</b> · Max Safe CPA: <b>{formatTenantMoney(m.maxAffordableCpa || 0, cur)}</b>
                          </span>
                        </div>
                        <div style={{ fontSize: "12.5px", color: "var(--dash-ink-2, #353431)", lineHeight: 1.45 }}>
                          {m.accountVerdict?.advice || "Log your Meta Ads campaign spend & clicks to calculate True Delivered ROAS, Real CPA, and Net Profit."}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="shopifyBtnPrimary"
                        onClick={() => setShowMetaForm((prev) => !prev)}
                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}
                      >
                        {showMetaForm ? <X size={14} /> : <Plus size={14} />}
                        <span>{showMetaForm ? "Close Form" : "Log Meta Campaign"}</span>
                      </button>
                    </div>

                    {/* 2. Collapsible Log Meta Campaign Metrics Form */}
                    {showMetaForm && (
                      <form
                        onSubmit={handleSaveMetaCampaign}
                        className="adminCard"
                        style={{ padding: "16px", display: "grid", gap: "12px", border: "1px solid var(--dash-border, #e3e3e3)", background: "var(--dash-surface, #ffffff)" }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <h3 style={{ margin: 0, fontSize: "14.5px", color: "var(--dash-ink, #141413)" }}>Log Meta / Paid Campaign Metrics</h3>
                            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>
                              Enter campaign spend &amp; Ads Manager traffic numbers. Matching <code>utm_campaign</code> orders link automatically!
                            </p>
                          </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "10px" }}>
                          <label className="shopifyFieldLabel">
                            Campaign Name *
                            <input
                              className="shopifyInput"
                              required
                              placeholder="e.g. Eid Lawn Broad CBO"
                              value={metaForm.name}
                              onChange={(e) => setMetaForm((p) => ({ ...p, name: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Platform
                            <select
                              className="shopifyInput"
                              value={metaForm.platform}
                              onChange={(e) => setMetaForm((p) => ({ ...p, platform: e.target.value }))}
                            >
                              <option value="Meta Ads">Meta Ads (FB + IG)</option>
                              <option value="Instagram Reels">Instagram Reels</option>
                              <option value="TikTok Ads">TikTok Ads</option>
                              <option value="Google Ads">Google Ads</option>
                            </select>
                          </label>
                          <label className="shopifyFieldLabel">
                            UTM Campaign Tag (Optional)
                            <input
                              className="shopifyInput"
                              placeholder="e.g. eid_lawn_cbo"
                              value={metaForm.utmCampaign}
                              onChange={(e) => setMetaForm((p) => ({ ...p, utmCampaign: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Date
                            <input
                              className="shopifyInput"
                              type="date"
                              value={metaForm.occurredOn}
                              onChange={(e) => setMetaForm((p) => ({ ...p, occurredOn: e.target.value }))}
                            />
                          </label>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: "10px" }}>
                          <label className="shopifyFieldLabel">
                            Ad Spend ({cur}) *
                            <input
                              className="shopifyInput"
                              required
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="120.00"
                              value={metaForm.spend}
                              onChange={(e) => setMetaForm((p) => ({ ...p, spend: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Impressions
                            <input
                              className="shopifyInput"
                              type="number"
                              min="0"
                              placeholder="18500"
                              value={metaForm.impressions}
                              onChange={(e) => setMetaForm((p) => ({ ...p, impressions: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Link Clicks
                            <input
                              className="shopifyInput"
                              type="number"
                              min="0"
                              placeholder="340"
                              value={metaForm.linkClicks}
                              onChange={(e) => setMetaForm((p) => ({ ...p, linkClicks: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Landing Page Views
                            <input
                              className="shopifyInput"
                              type="number"
                              min="0"
                              placeholder="290"
                              value={metaForm.landingPageViews}
                              onChange={(e) => setMetaForm((p) => ({ ...p, landingPageViews: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Meta Purchases
                            <input
                              className="shopifyInput"
                              type="number"
                              min="0"
                              placeholder="14"
                              value={metaForm.metaPurchases}
                              onChange={(e) => setMetaForm((p) => ({ ...p, metaPurchases: e.target.value }))}
                            />
                          </label>
                          <label className="shopifyFieldLabel">
                            Attributed Sales ({cur})
                            <input
                              className="shopifyInput"
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="680.00"
                              value={metaForm.attributedSales}
                              onChange={(e) => setMetaForm((p) => ({ ...p, attributedSales: e.target.value }))}
                            />
                          </label>
                        </div>

                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                          <button type="button" className="shopifyRowBtn" onClick={() => setShowMetaForm(false)}>
                            Cancel
                          </button>
                          <button type="submit" className="shopifyBtnPrimary" disabled={busy}>
                            {busy ? "Saving..." : "Save Campaign Metrics"}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* 3. Core 8 Founder & Media-Buyer KPI Cards */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: "10px" }}>
                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>Meta Ad Spend</div>
                        <div style={{ fontSize: "19px", fontWeight: 700, color: "var(--dash-ink, #141413)", marginTop: "3px" }}>
                          {formatTenantMoney(m.totalSpend, cur)}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          TACoS: <b>{m.adSpendRatioPct || 0}%</b> of delivered sales
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>True Delivered ROAS</div>
                        <div
                          style={{
                            fontSize: "19px",
                            fontWeight: 700,
                            color: (m.deliveredRoas || 0) >= (m.breakEvenRoas || 2) ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)",
                            marginTop: "3px",
                          }}
                        >
                          {m.deliveredRoas ?? m.campaignRoas}x
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          Placed ROAS: <b>{m.placedRoas ?? m.campaignRoas}x</b>
                          {m.roasLeakagePct > 0 ? ` (−${m.roasLeakagePct}% RTO)` : ""}
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>Blended MER (Store ROAS)</div>
                        <div style={{ fontSize: "19px", fontWeight: 700, color: "var(--dash-accent-ink, #c4511f)", marginTop: "3px" }}>
                          {m.mer ?? m.blendedRoas}x
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          Break-even target: <b>{m.breakEvenRoas || 2}x</b> ({m.contributionMarginPct || 45}% margin)
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>Real Delivered CPA (CAC)</div>
                        <div style={{ fontSize: "19px", fontWeight: 700, color: "var(--dash-ink, #141413)", marginTop: "3px" }}>
                          {formatTenantMoney(m.deliveredCpa || 0, cur)}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          Placed CPA: {formatTenantMoney(m.placedCpa || 0, cur)} · Max: {formatTenantMoney(m.maxAffordableCpa || 0, cur)}
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>Net Profit After Ads</div>
                        <div
                          style={{
                            fontSize: "19px",
                            fontWeight: 700,
                            color: (m.netProfitAfterAds || 0) >= 0 ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)",
                            marginTop: "3px",
                          }}
                        >
                          {formatTenantMoney(m.netProfitAfterAds || 0, cur)}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          POAS: <b>{m.poas || 0}x</b> (after COGS &amp; courier)
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>Link CTR &amp; Hook Rate</div>
                        <div style={{ fontSize: "19px", fontWeight: 700, color: "var(--dash-ink, #141413)", marginTop: "3px" }}>
                          {cm.ctrPct || 0}%
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          {(cm.linkClicks || 0).toLocaleString()} clicks / {(cm.impressions || 0).toLocaleString()} impr.
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>CPM &amp; CPC (Auction Cost)</div>
                        <div style={{ fontSize: "19px", fontWeight: 700, color: "var(--dash-ink, #141413)", marginTop: "3px" }}>
                          {formatTenantMoney(cm.cpm || 0, cur)} <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--dash-muted, #77746d)" }}>CPM</span>
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          CPC: <b>{formatTenantMoney(cm.cpc || 0, cur)}</b>
                          {cm.lpLoadRatePct !== null && cm.lpLoadRatePct !== undefined ? ` · LP Load: ${cm.lpLoadRatePct}%` : ""}
                        </div>
                      </div>

                      <div className="adminCard" style={{ padding: "13px 14px" }}>
                        <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>Meta CAPI &amp; Signal Quality</div>
                        <div style={{ fontSize: "19px", fontWeight: 700, color: "var(--dash-accent-ink, #c4511f)", marginTop: "3px" }}>
                          {capi.totalEvents > 0 ? `${capi.estimatedEmqScore}/10 EMQ` : "Ready"}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", marginTop: "3px" }}>
                          {capi.totalEvents || 0} server events · {capi.deliveryRatePct ?? 100}% delivered
                        </div>
                      </div>
                    </div>

                    {/* 4. Storefront & Ad Conversion Funnel */}
                    <div className="adminCard" style={{ padding: "15px 16px", display: "grid", gap: "10px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: "13.5px", color: "var(--dash-ink, #141413)" }}>Meta Pixel &amp; Storefront Conversion Funnel</h4>
                          <span style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)" }}>
                            Identify whether ad traffic drops off on Product Page (offer/price) or Checkout (shipping fee/trust)
                          </span>
                        </div>
                        <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--dash-ok, #62745a)", background: "var(--dash-ok-bg, #edf1ea)", padding: "2px 9px", borderRadius: "999px" }}>
                          Overall CVR: {fn.overallConversionPct || 0}%
                        </span>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))", gap: "8px" }}>
                        {[
                          { label: "Page Views", val: fn.pageViews || 0, sub: "Landing sessions" },
                          { label: "View Content", val: fn.viewContent || 0, sub: "Product viewed" },
                          { label: "Add to Cart", val: fn.addToCart || 0, sub: `${fn.viewToAtcPct || 0}% of views` },
                          { label: "Initiate Checkout", val: fn.initiateCheckout || 0, sub: `${fn.atcToCheckoutPct || 0}% of carts` },
                          { label: "Purchases", val: fn.purchases || 0, sub: `${fn.checkoutToPurchasePct || 0}% of checkouts` },
                        ].map((step) => (
                          <div
                            key={step.label}
                            style={{
                              padding: "10px 11px",
                              borderRadius: "8px",
                              background: "var(--dash-surface-2, #f7f7f7)",
                              border: "1px solid var(--dash-border, #e3e3e3)",
                            }}
                          >
                            <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)", fontWeight: 600 }}>{step.label}</div>
                            <div style={{ fontSize: "17px", fontWeight: 700, color: "var(--dash-ink, #141413)", marginTop: "2px" }}>
                              {Number(step.val).toLocaleString()}
                            </div>
                            <div style={{ fontSize: "11px", color: "var(--dash-muted, #52504b)", marginTop: "2px" }}>{step.sub}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 5. Campaign Scaling & Profitability Decision Table */}
                    <div className="adminCard" style={{ padding: "15px 16px", display: "grid", gap: "10px", minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: "13.5px", color: "var(--dash-ink, #141413)" }}>Campaign Performance &amp; Scale / Pause Verdicts</h4>
                          <span style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)" }}>
                            Compares Placed ROAS vs True Delivered ROAS (after COD RTOs) against your {m.breakEvenRoas || 2}x break-even threshold
                          </span>
                        </div>
                      </div>

                      <div className="adminTableWrap">
                        <table className="adminTable">
                          <thead>
                            <tr>
                              <th>Campaign</th>
                              <th>Spend</th>
                              <th>CPM / CTR / CPC</th>
                              <th>Orders (Deliv / Placed)</th>
                              <th>RTO %</th>
                              <th>Placed ROAS</th>
                              <th>Delivered ROAS</th>
                              <th>Real CPA</th>
                              <th>Est. Profit</th>
                              <th>Verdict</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {(m.campaigns || []).length === 0 ? (
                              <tr>
                                <td colSpan={11} style={{ textAlign: "center", padding: "22px", color: "var(--dash-muted, #77746d)" }}>
                                  No campaign spend logged in this period yet. Click <b>Log Meta Campaign</b> above to analyze ROAS, CPM, CTR, CPA &amp; scaling verdicts.
                                </td>
                              </tr>
                            ) : (
                              (m.campaigns || []).map((c) => {
                                const vt = c.verdict?.tone || "slate";
                                const pillBg =
                                  vt === "green" ? "#edf1ea" : vt === "blue" ? "#f8e5db" : vt === "amber" ? "#fbf1eb" : vt === "red" ? "#fee2e2" : "#faf8f4";
                                const pillCol =
                                  vt === "green" ? "#4d5c45" : vt === "blue" ? "#7a3415" : vt === "amber" ? "#9a3d15" : vt === "red" ? "#991b1b" : "#52504b";

                                return (
                                  <tr key={c.id}>
                                    <td>
                                      <b>{c.name}</b>
                                      <div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)" }}>
                                        {c.platform} · {c.occurredOn}
                                        {c.utmCampaign ? ` · utm: ${c.utmCampaign}` : ""}
                                      </div>
                                    </td>
                                    <td><b>{formatTenantMoney(c.spend, cur)}</b></td>
                                    <td style={{ fontSize: "11.5px", whiteSpace: "nowrap" }}>
                                      {c.impressions > 0 ? (
                                        <>
                                          <b>{c.ctrPct}%</b> CTR · {formatTenantMoney(c.cpc, cur)} CPC
                                          <div style={{ color: "var(--dash-muted, #77746d)", fontSize: "11px" }}>
                                            CPM {formatTenantMoney(c.cpm, cur)}
                                            {c.lpLoadRatePct ? ` · LP ${c.lpLoadRatePct}%` : ""}
                                          </div>
                                        </>
                                      ) : (
                                        <span style={{ color: "var(--dash-faint, #a8a298)" }}>Spend only</span>
                                      )}
                                    </td>
                                    <td>
                                      <b>{c.deliveredOrders ?? c.newCustomers}</b> / {c.placedOrders ?? c.newCustomers}
                                    </td>
                                    <td style={{ color: (c.rtoRatePct || 0) >= 30 ? "var(--dash-danger, #b91c1c)" : "var(--dash-muted, #52504b)", fontWeight: 600 }}>
                                      {c.rtoRatePct || 0}%
                                    </td>
                                    <td>{c.placedRoas ?? c.roas}x</td>
                                    <td
                                      style={{
                                        fontWeight: 700,
                                        color: (c.deliveredRoas ?? c.roas) >= (m.breakEvenRoas || 2) ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)",
                                      }}
                                    >
                                      {c.deliveredRoas ?? c.roas}x
                                    </td>
                                    <td>{formatTenantMoney(c.deliveredCpa ?? c.cpa, cur)}</td>
                                    <td style={{ fontWeight: 700, color: (c.estNetProfit || 0) >= 0 ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)" }}>
                                      {formatTenantMoney(c.estNetProfit || 0, cur)}
                                    </td>
                                    <td>
                                      <span
                                        title={c.verdict?.advice || ""}
                                        style={{
                                          display: "inline-block",
                                          padding: "2px 8px",
                                          borderRadius: "999px",
                                          fontSize: "11px",
                                          fontWeight: 700,
                                          background: pillBg,
                                          color: pillCol,
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {c.verdict?.label || "Tracked"}
                                      </span>
                                    </td>
                                    <td>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteMetaCampaign(c.id)}
                                        disabled={busy}
                                        style={{ background: "none", border: "none", color: "var(--dash-danger, #dc2626)", cursor: "pointer", padding: "4px" }}
                                        title="Delete campaign entry"
                                        aria-label="Delete campaign entry"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* 6. Live UTM & fbclid Order Attribution Breakdown */}
                    {(m.utmBreakdown || []).length > 0 && (
                      <div className="adminCard" style={{ padding: "15px 16px", display: "grid", gap: "10px", minWidth: 0 }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: "13.5px", color: "var(--dash-ink, #141413)" }}>Live UTM &amp; Meta Click-ID Order Attribution</h4>
                          <span style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)" }}>
                            Automatically captured from <code>?utm_campaign=...&amp;utm_content=...&amp;fbclid=...</code> across your Storefront &amp; Universal SDK landing pages
                          </span>
                        </div>
                        <div className="adminTableWrap">
                          <table className="adminTable">
                            <thead>
                              <tr>
                                <th>Source</th>
                                <th>UTM Campaign</th>
                                <th>Ad / Creative (utm_content)</th>
                                <th>Placed Orders</th>
                                <th>Delivered</th>
                                <th>RTO / Cancel %</th>
                                <th>Placed Sales</th>
                                <th>Delivered Sales</th>
                              </tr>
                            </thead>
                            <tbody>
                              {m.utmBreakdown.map((u) => (
                                <tr key={u.key}>
                                  <td><code>{u.source}</code></td>
                                  <td><b>{u.campaign}</b></td>
                                  <td>{u.adContent}</td>
                                  <td>{u.placedOrders}</td>
                                  <td style={{ color: "var(--dash-ok, #62745a)", fontWeight: 700 }}>{u.deliveredOrders}</td>
                                  <td style={{ color: u.rtoRatePct >= 30 ? "var(--dash-danger, #b91c1c)" : "var(--dash-muted, #52504b)" }}>{u.rtoRatePct}%</td>
                                  <td>{formatTenantMoney(u.placedRevenue, cur)}</td>
                                  <td><b>{formatTenantMoney(u.deliveredRevenue, cur)}</b></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* REPORT 10: RETURNS & REASONS */}
              {activeReport === "returnsBreakdown" && r.returnsBreakdown && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "12px" }}>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Total RMAs</div><div style={{ fontSize: "20px", fontWeight: 700 }}>{r.returnsBreakdown.totalReturns} ({r.returnsBreakdown.returnRatePct}%)</div></div>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Total Refunded</div><div style={{ fontSize: "20px", fontWeight: 700, color: "var(--dash-danger, #b91c1c)" }}>{formatTenantMoney(r.returnsBreakdown.totalRefunded, cur)}</div></div>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Restocked Units</div><div style={{ fontSize: "20px", fontWeight: 700, color: "var(--dash-ok, #62745a)" }}>{r.returnsBreakdown.restockedUnits}</div></div>
                    <div className="adminCard" style={{ padding: "14px" }}><div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Damaged QC Units</div><div style={{ fontSize: "20px", fontWeight: 700 }}>{r.returnsBreakdown.damagedUnits}</div></div>
                  </div>
                  <div className="adminTableWrap">
                    <table className="adminTable">
                      <thead><tr><th>Return Reason</th><th>Occurrences</th></tr></thead>
                      <tbody>
                        {(r.returnsBreakdown.topReasons || []).map((tr) => (
                          <tr key={tr.reason}><td><b>{tr.reason}</b></td><td>{tr.count}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* REPORT 11: ACCRUAL P&L, TAX SUMMARY & ORDER-LEVEL PROFITABILITY */}
              {activeReport === "pnlAndTaxSummary" && r.pnlAndTaxSummary && (
                <div style={{ display: "grid", gap: "16px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Net Recognized Revenue</div>
                      <div style={{ fontSize: "22px", fontWeight: 700 }}>{formatTenantMoney(r.pnlAndTaxSummary.netRevenue, cur)}</div>
                      <small style={{ color: "var(--dash-muted, #77746d)" }}>After refunds ({formatTenantMoney(r.pnlAndTaxSummary.refunds, cur)})</small>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Gross Profit ({r.pnlAndTaxSummary.grossMarginPct}%)</div>
                      <div style={{ fontSize: "22px", fontWeight: 700, color: "var(--dash-ok, #62745a)" }}>{formatTenantMoney(r.pnlAndTaxSummary.grossProfit, cur)}</div>
                      <small style={{ color: "var(--dash-muted, #77746d)" }}>COGS: {formatTenantMoney(r.pnlAndTaxSummary.cogs, cur)}</small>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Estimated Tax Liability</div>
                      <div style={{ fontSize: "22px", fontWeight: 700 }}>{formatTenantMoney(r.pnlAndTaxSummary.estimatedTax, cur)}</div>
                      <small style={{ color: "var(--dash-muted, #77746d)" }}>{r.pnlAndTaxSummary.activeTaxLabel}</small>
                    </div>
                    <div className="adminCard" style={{ padding: "14px" }}>
                      <div style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>Net Operating Profit ({r.pnlAndTaxSummary.netMarginPct}%)</div>
                      <div style={{ fontSize: "22px", fontWeight: 700, color: r.pnlAndTaxSummary.netOperatingProfit >= 0 ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)" }}>
                        {formatTenantMoney(r.pnlAndTaxSummary.netOperatingProfit, cur)}
                      </div>
                      <small style={{ color: "var(--dash-muted, #77746d)" }}>After Courier, Ads &amp; OpEx</small>
                    </div>
                  </div>

                  <h4 style={{ margin: "4px 0 0", fontSize: "15px" }}>Order-Level Profitability &amp; Tax Breakdown</h4>
                  <div className="adminTableWrap">
                    <table className="adminTable">
                      <thead>
                        <tr><th>Order #</th><th>Date</th><th>Customer</th><th>Status</th><th>Revenue</th><th>COGS</th><th>Courier Fee</th><th>Est. Tax</th><th>Net Profit</th><th>Margin %</th></tr>
                      </thead>
                      <tbody>
                        {(r.pnlAndTaxSummary.orderProfitability || []).map((o) => (
                          <tr key={o.orderId}>
                            <td><b>#{o.orderNumber}</b></td>
                            <td>{o.date}</td>
                            <td>{o.customer}</td>
                            <td><span className="statusBadge">{o.status}</span></td>
                            <td>{formatTenantMoney(o.revenue, cur)}</td>
                            <td>{formatTenantMoney(o.cogs, cur)}</td>
                            <td>{formatTenantMoney(o.courierFee, cur)}</td>
                            <td>{formatTenantMoney(o.estimatedTax, cur)}</td>
                            <td style={{ fontWeight: 700, color: o.netProfit >= 0 ? "var(--dash-ok, #62745a)" : "var(--dash-danger, #b91c1c)" }}>
                              {formatTenantMoney(o.netProfit, cur)}
                            </td>
                            <td><b>{o.marginPct}%</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
                </section>
              )}
            </div>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: PAYMENTS, TAX RATES, FX & SETTLEMENT RECONCILIATION        */}
      {/* ================================================================= */}
      {topView === "financial_completeness" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "16px", alignItems: "start" }}>
          {/* 1. Record Order Payment */}
          <section className="adminCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", display: "flex", alignItems: "center", gap: "6px" }}>
              <CreditCard size={16} /> Order Payments Ledger
            </h3>
            <form onSubmit={handleRecordPayment} style={{ display: "grid", gap: "10px" }}>
              <label className="shopifyFieldLabel">Order
                <select
                  className="shopifyInput"
                  required
                  value={payForm.orderId}
                  onChange={(e) => {
                    const ord = finConfig?.recentOrders?.find((o) => o.id === e.target.value);
                    setPayForm((p) => ({ ...p, orderId: e.target.value, amount: ord ? String(ord.total) : p.amount }));
                  }}
                >
                  {(finConfig?.recentOrders || []).map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.orderNumber} — {o.customer} ({formatTenantMoney(o.total, o.currencyCode)} · {o.paymentStatus})
                    </option>
                  ))}
                </select>
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <label className="shopifyFieldLabel">Amount *
                  <input className="shopifyInput" type="number" step="0.01" min="0.01" required value={payForm.amount} onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))} />
                </label>
                <label className="shopifyFieldLabel">Method
                  <select className="shopifyInput" value={payForm.method} onChange={(e) => setPayForm((p) => ({ ...p, method: e.target.value }))}>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cod">COD Remittance</option>
                    <option value="card">Card / Gateway</option>
                    <option value="wallet">Mobile Wallet</option>
                    <option value="cash">Cash</option>
                  </select>
                </label>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <label className="shopifyFieldLabel">Deposit Account
                  <select className="shopifyInput" value={payForm.accountId} onChange={(e) => setPayForm((p) => ({ ...p, accountId: e.target.value }))}>
                    {(finConfig?.accounts || []).map((a) => (
                      <option key={a.id} value={a.id}>{a.name} ({a.currencyCode})</option>
                    ))}
                  </select>
                </label>
                <label className="shopifyFieldLabel">Transaction Ref
                  <input className="shopifyInput" placeholder="Bank / Receipt #" value={payForm.reference} onChange={(e) => setPayForm((p) => ({ ...p, reference: e.target.value }))} />
                </label>
              </div>
              <button type="submit" className="shopifyBtnPrimary" disabled={busy}>
                <Plus size={13} /> Capture Payment &amp; Post to Cashbook
              </button>
            </form>

            {(finConfig?.payments || []).length > 0 && (
              <div className="adminTableWrap" style={{ maxHeight: "220px", overflowY: "auto" }}>
                <table className="adminTable">
                  <thead><tr><th>Order</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead>
                  <tbody>
                    {finConfig.payments.map((p) => (
                      <tr key={p.id}>
                        <td><b>#{p.orderNumber}</b></td>
                        <td>{p.method}</td>
                        <td><b>{formatTenantMoney(p.amount, p.currencyCode)}</b></td>
                        <td>{new Date(p.paidAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2. Tax Rates & Multi-Currency FX Rates */}
          <section className="adminCard" style={{ padding: "18px", display: "grid", gap: "14px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", display: "flex", alignItems: "center", gap: "6px" }}>
              <Percent size={16} /> Tax Rules &amp; FX Exchange Rates
            </h3>

            <form onSubmit={handleSaveTaxRate} style={{ display: "grid", gap: "8px", background: "var(--dash-surface-2, #f7f7f7)", padding: "12px", borderRadius: "8px", border: "1px solid var(--dash-border, #e3e3e3)" }}>
              <div style={{ fontWeight: 700, fontSize: "13px" }}>Add Tax Rule</div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "8px" }}>
                <input className="shopifyInput" required placeholder="Tax Name (e.g. GST)" value={taxForm.name} onChange={(e) => setTaxForm((p) => ({ ...p, name: e.target.value }))} />
                <input className="shopifyInput" required placeholder="Code" value={taxForm.code} onChange={(e) => setTaxForm((p) => ({ ...p, code: e.target.value }))} />
                <input className="shopifyInput" type="number" step="0.01" required placeholder="Rate %" value={taxForm.ratePct} onChange={(e) => setTaxForm((p) => ({ ...p, ratePct: e.target.value }))} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label style={{ fontSize: "12.5px", display: "flex", gap: "6px", alignItems: "center" }}>
                  <input type="checkbox" checked={taxForm.isInclusive} onChange={(e) => setTaxForm((p) => ({ ...p, isInclusive: e.target.checked }))} /> Tax Inclusive in Product Prices
                </label>
                <button type="submit" className="shopifyBtnPrimary" disabled={busy}>Save Tax Rule</button>
              </div>
            </form>

            {(finConfig?.taxRates || []).map((t) => (
              <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", border: "1px solid var(--dash-border, #e3e3e3)", borderRadius: "6px", fontSize: "13px" }}>
                <div><b>{t.name} ({t.code})</b> — {t.ratePct}% ({t.isInclusive ? "Inclusive" : "Exclusive"})</div>
                <button type="button" className="shopifyRowBtn danger" onClick={() => handleDeleteTaxRate(t.id)}><Trash2 size={12} /></button>
              </div>
            ))}

            <form onSubmit={handleSaveFxRate} style={{ display: "grid", gap: "8px", background: "var(--dash-surface-2, #f7f7f7)", padding: "12px", borderRadius: "8px", border: "1px solid var(--dash-border, #e3e3e3)", marginTop: "6px" }}>
              <div style={{ fontWeight: 700, fontSize: "13px" }}>Multi-Currency FX Override</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.5fr auto", gap: "8px", alignItems: "center" }}>
                <select className="shopifyInput" value={fxForm.baseCurrency} onChange={(e) => setFxForm((p) => ({ ...p, baseCurrency: e.target.value }))}>
                  {["USD", "EUR", "GBP", "AED", "SAR", "PKR"].map((c) => <option key={c} value={c}>1 {c}</option>)}
                </select>
                <select className="shopifyInput" value={fxForm.quoteCurrency} onChange={(e) => setFxForm((p) => ({ ...p, quoteCurrency: e.target.value }))}>
                  {["PKR", "USD", "AED", "SAR", "EUR", "GBP", "INR"].map((c) => <option key={c} value={c}>to {c}</option>)}
                </select>
                <input className="shopifyInput" type="number" step="0.0001" required value={fxForm.rate} onChange={(e) => setFxForm((p) => ({ ...p, rate: e.target.value }))} />
                <button type="submit" className="shopifyBtnPrimary" disabled={busy}>Set FX</button>
              </div>
            </form>

            {(finConfig?.fxRates || []).map((f) => (
              <div key={f.id} style={{ fontSize: "12.5px", color: "var(--dash-ink-2, #353431)", padding: "6px 10px", background: "var(--dash-accent-soft, #fbf1eb)", borderRadius: "6px" }}>
                Custom FX: <b>1 {f.baseCurrency} = {f.rate} {f.quoteCurrency}</b>
              </div>
            ))}
          </section>

          {/* 3. COD Settlement Batch Bank Reconciliation */}
          <section className="adminCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", display: "flex", alignItems: "center", gap: "6px" }}>
              <CheckCircle2 size={16} /> Courier COD Settlement Bank Reconciliation
            </h3>
            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--dash-muted, #66645e)" }}>
              Reconcile courier settlement batches directly into your operating bank account ledger (Unsettled COD orders: {finConfig?.unsettledCodCount || 0}).
            </p>
            {(finConfig?.settlementBatches || []).length === 0 ? (
              <div style={{ padding: "18px", background: "var(--dash-surface-2, #f7f7f7)", borderRadius: "8px", fontSize: "13px", color: "var(--dash-muted, #77746d)" }}>
                No courier settlement batches recorded yet.
              </div>
            ) : (
              <div className="adminTableWrap">
                <table className="adminTable">
                  <thead><tr><th>Batch #</th><th>Expected Bank</th><th>Received</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {finConfig.settlementBatches.map((b) => (
                      <tr key={b.id}>
                        <td><b>{b.batchNumber}</b><div style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)" }}>{b.courierProvider}</div></td>
                        <td>{formatTenantMoney(b.expectedBank, b.currencyCode)}</td>
                        <td><b>{formatTenantMoney(b.bankReceived, b.currencyCode)}</b></td>
                        <td><span className={`statusBadge ${b.status === "reconciled" ? "activeStatus" : "pending"}`}>{b.status}</span></td>
                        <td>
                          {b.status !== "reconciled" && (
                            <button type="button" className="shopifyRowBtn primary" disabled={busy} onClick={() => handleReconcileBatch(b)}>
                              Reconcile to Bank
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
