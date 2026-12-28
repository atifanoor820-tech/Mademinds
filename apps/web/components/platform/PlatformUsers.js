"use client";

import { useEffect, useState } from "react";
import { SAAS_PLANS } from "@commerce-os/shared";
import { Search } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import Pill from "./StatusPill";

const cell = { padding: "12px", verticalAlign: "top" };
const head = { textAlign: "left", padding: "10px 12px" };
const small = { fontSize: "11.5px", color: "var(--dash-muted, #74635a)" };
const day = (value) => (value ? new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" }) : "");

/** "starter" is what Launch was called before. */
const planName = (code) => SAAS_PLANS[code === "starter" ? "launch" : code]?.name || code;

const endOf = (ws) => {
  if (ws.subscriptionStatus === "trialing" && ws.trialEndsAt) return ` · trial ends ${day(ws.trialEndsAt)}`;
  return ws.currentPeriodEnd ? ` · until ${day(ws.currentPeriodEnd)}` : "";
};

/** Every registered account with its workspaces and plans. The list is searched and paged on the server. */
export default function PlatformUsers({ onOpenWorkspace }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ search: "", plan: "all", page: 1 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setQuery((q) => (q.search === search.trim() ? q : { ...q, search: search.trim(), page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let current = true; // a slow answer to an older search must not replace a newer one
    setLoading(true);
    setError("");
    (async () => {
      try {
        const res = await apiFetch(`/api/v1/platform/users?${new URLSearchParams(query)}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(extractApiError(json, "Unable to load users."));
        if (current) setData(json);
      } catch (err) {
        if (current) setError(err.message);
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => {
      current = false;
    };
  }, [query]);

  const users = data?.users || [];
  const total = data?.total || 0;
  const pages = Math.max(1, Math.ceil(total / (data?.pageSize || 50)));

  return (
    <section className="adminCard" style={{ padding: "20px", display: "grid", gap: "14px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1 1 260px", maxWidth: "380px", background: "var(--dash-surface-2, #faf8f4)", border: "1px solid var(--dash-border-strong, #dccab8)", borderRadius: "9px", padding: "0 11px" }}>
          <Search size={14} color="#74635a" />
          <input
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or workspace..."
            style={{ border: "none", outline: "none", background: "transparent", padding: "8px 0", width: "100%", fontSize: "13px", color: "var(--dash-ink, #20201e)" }}
          />
        </div>
        <select
          aria-label="Plan"
          className="shopifySelect"
          value={query.plan}
          onChange={(e) => setQuery((q) => ({ ...q, plan: e.target.value, page: 1 }))}
          style={{ height: "36px", padding: "0 10px", width: "auto" }}
        >
          <option value="all">All plans</option>
          {Object.values(SAAS_PLANS).map((plan) => (
            <option key={plan.code} value={plan.code}>{plan.name}</option>
          ))}
        </select>
      </div>

      {error && <p role="alert" style={{ margin: 0, color: "var(--dash-danger, #be123c)", fontSize: "13px" }}>{error}</p>}

      <div style={{ overflowX: "auto", opacity: loading && data ? 0.6 : 1 }} aria-busy={loading}>
        <table className="adminTable" style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
          <thead>
            <tr>
              <th style={head}>User</th>
              <th style={head}>Workspace &amp; role</th>
              <th style={head}>Billing plan</th>
              <th style={head}>Registered</th>
              <th style={head}>Last login</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} style={{ borderBottom: "1px solid var(--dash-border, #f4ede3)" }}>
                <td style={cell}>
                  <strong style={{ color: "var(--dash-ink, #20201e)" }}>{user.name}</strong>
                  <div style={{ ...small, overflowWrap: "anywhere" }}>{user.email}</div>
                  {user.isPlatformSuperAdmin && <div style={{ ...small, color: "var(--dash-accent-ink, #9a3d15)" }}>Super-Admin</div>}
                  {user.status !== "active" && <Pill status={user.status} />}
                </td>
                <td style={cell}>
                  {user.workspaces.length === 0 && <span style={small}>No workspace</span>}
                  {user.workspaces.map((ws) => (
                    <div key={ws.workspaceId} style={{ minHeight: "42px" }}>
                      <button
                        type="button"
                        onClick={() => onOpenWorkspace(ws)}
                        title="Open this workspace to manage its plan"
                        style={{ border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 650, color: "var(--dash-accent-ink, #c4511f)", cursor: "pointer", textAlign: "left" }}
                      >
                        {ws.name}
                      </button>
                      <div style={small}>
                        {ws.roleName}
                        {ws.memberStatus !== "active" && ` · ${ws.memberStatus}`}
                        {ws.status !== "active" && ` · workspace ${ws.status}`}
                      </div>
                    </div>
                  ))}
                </td>
                <td style={cell}>
                  {user.workspaces.map((ws) => (
                    <div key={ws.workspaceId} style={{ minHeight: "42px", whiteSpace: "nowrap" }}>
                      <strong style={{ color: "var(--dash-ink, #20201e)", marginRight: "6px" }}>{planName(ws.planCode)}</strong>
                      {ws.subscriptionStatus && <Pill status={ws.subscriptionStatus} />}
                      <div style={small}>
                        {ws.subscriptionStatus ? ws.billingCycle : "No subscription"}
                        {endOf(ws)}
                      </div>
                    </div>
                  ))}
                </td>
                <td style={{ ...cell, whiteSpace: "nowrap" }}>{day(user.createdAt)}</td>
                <td style={{ ...cell, whiteSpace: "nowrap" }}>{day(user.lastLoginAt) || "Never"}</td>
              </tr>
            ))}
            {users.length === 0 && !error && (
              <tr>
                <td colSpan={5} style={{ padding: "28px", textAlign: "center", color: "var(--dash-muted, #74635a)" }}>
                  {loading ? "Loading users..." : "No matching users found."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {total > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "12.5px", color: "var(--dash-muted, #74635a)" }}>
          <span>{total} {total === 1 ? "user" : "users"} · page {query.page} of {pages}</span>
          <span style={{ display: "inline-flex", gap: "6px" }}>
            <button type="button" className="shopifyRowBtn" disabled={loading || query.page <= 1} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}>Previous</button>
            <button type="button" className="shopifyRowBtn" disabled={loading || query.page >= pages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}>Next</button>
          </span>
        </div>
      )}
    </section>
  );
}
