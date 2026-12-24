"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";

export default function BackendHealthPanel() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadHealth() {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/v1/system-health", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(extractApiError(result, "Unable to run backend health check."));
      setHealth(result);
    } catch (healthError) {
      setError(healthError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHealth();
  }, []);

  const summary = health?.summary || { passed: 0, warnings: 0, failed: 0, total: 0 };
  const checks = Array.isArray(health?.checks) ? health.checks : [];
  const securitySummary = health?.securitySummary || { passed: 0, total: 0 };
  const securityAudit = Array.isArray(health?.securityAudit) ? health.securityAudit : [];
  const okCount = Number(summary.passed ?? summary.ok ?? 0);
  const warnCount = Number(summary.warnings ?? summary.warning ?? 0);
  const failCount = Number(summary.failed ?? summary.fail ?? 0);
  const totalCount = Math.max(1, Number(summary.total || okCount + warnCount + failCount));
  const secTotal = Math.max(1, Number(securitySummary.total || securityAudit.length));
  const statusClass = (status) => (status === "ok" ? "activeStatus" : status === "warning" ? "processing" : "cancelled");

  return (
    <div className="settingsStack">
      <section className="adminCard settingsForm settingsWideForm">
        <div className="inventoryListHead">
          <div>
            <h2>System Infrastructure &amp; Database Health</h2>
            <span>{health?.architecture || "Live health checks across PostgreSQL (RLS), Redis/Valkey, Object Storage, and Background Queues."}</span>
          </div>
          <button type="button" className="shopifyRowBtn" onClick={loadHealth} disabled={loading} aria-busy={loading} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> {loading ? "Checking..." : "Refresh"}
          </button>
        </div>
        {error && <div className="adminErrorBanner">{error}</div>}
        <div className="wsMetricStrip" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginBottom: "16px" }}>
          <div className="wsMetricCell">
            <span className="wsMetricLabel">Healthy Services</span>
            <strong className="wsMetricValue" style={{ color: "var(--dash-ok, #5c6e54)" }}>{okCount}</strong>
            <span className="wsMetricSub">Passing live checks</span>
          </div>
          <div className="wsMetricCell">
            <span className="wsMetricLabel">Degraded / Optional</span>
            <strong className="wsMetricValue" style={{ color: warnCount > 0 ? "var(--dash-accent-ink, #9a3d15)" : "var(--dash-ink, #141413)" }}>{warnCount}</strong>
            <span className="wsMetricSub">Warnings or fallbacks</span>
          </div>
          <div className="wsMetricCell">
            <span className="wsMetricLabel">Errors</span>
            <strong className={`wsMetricValue ${failCount > 0 ? "isAlert" : ""}`}>{failCount}</strong>
            <span className="wsMetricSub">Action needed</span>
          </div>
        </div>
        <div className="visualProgressGrid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px", marginBottom: "16px" }}>
          <div style={{ padding: "12px 14px", borderRadius: "10px", background: "var(--dash-surface-2, #f7f7f7)", border: "1px solid var(--dash-border, #e3e3e3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>
              <span>Infrastructure health</span>
              <span>{Math.round((okCount / totalCount) * 100)}%</span>
            </div>
            <div style={{ height: "8px", borderRadius: "999px", background: "var(--dash-border, #e3e3e3)", overflow: "hidden" }}>
              <div style={{ width: `${Math.round((okCount / totalCount) * 100)}%`, height: "100%", background: "#c4511f" }} />
            </div>
            <small style={{ color: "var(--dash-muted, #77746d)", fontSize: "12px" }}>{okCount} passing · {warnCount} warnings · {failCount} errors</small>
          </div>
          <div style={{ padding: "12px 14px", borderRadius: "10px", background: "var(--dash-surface-2, #f7f7f7)", border: "1px solid var(--dash-border, #e3e3e3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>
              <span>Security controls</span>
              <span>{Math.round((Number(securitySummary.passed || 0) / secTotal) * 100)}%</span>
            </div>
            <div style={{ height: "8px", borderRadius: "999px", background: "var(--dash-border, #e3e3e3)", overflow: "hidden" }}>
              <div style={{ width: `${Math.round((Number(securitySummary.passed || 0) / secTotal) * 100)}%`, height: "100%", background: "#c4511f" }} />
            </div>
            <small style={{ color: "var(--dash-muted, #77746d)", fontSize: "12px" }}>{securitySummary.passed || 0} of {secTotal} security controls enforced</small>
          </div>
        </div>
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr><th>Service</th><th>Status</th><th>Latency</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {checks.map((check) => (
                <tr key={check.id || check.name}>
                  <td><b>{check.name}</b></td>
                  <td><span className={`statusBadge ${statusClass(check.status)}`}>{check.status}</span></td>
                  <td>{check.latencyMs ? `${check.latencyMs}ms` : "—"}</td>
                  <td>{check.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!checks.length && <div className="inventoryEmpty">{loading ? "Running infrastructure checks..." : "No health checks available."}</div>}
        </div>
      </section>

      <section className="adminCard settingsForm settingsWideForm">
        <div className="inventoryListHead">
          <div>
            <h2>Authentication &amp; Multi-Tenant Security Controls</h2>
            <span>PostgreSQL RLS isolation, credential encryption, revocable sessions, and CSRF protection.</span>
          </div>
        </div>
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr><th>Security Control</th><th>Status</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {securityAudit.map((item) => (
                <tr key={item.id || item.name}>
                  <td><b>{item.name}</b></td>
                  <td><span className={`statusBadge ${statusClass(item.status)}`}>{item.status}</span></td>
                  <td>{item.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!securityAudit.length && <div className="inventoryEmpty">{loading ? "Checking security posture..." : "No security audit data available."}</div>}
        </div>
      </section>
    </div>
  );
}
