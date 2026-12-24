"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { isUnlimited } from "@commerce-os/shared";
import { useTenant } from "../../lib/tenantContext";

function detectCardBrand(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("4")) return "Visa";
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "Amex";
  if (/^6(?:011|5)/.test(digits)) return "Discover";
  return "Card";
}

function formatMinor(amountMinor, currencyCode = "USD") {
  return formatTenantMoney(Number(amountMinor || 0) / 100, currencyCode);
}

function StatusBadge({ status }) {
  const map = {
    active: { bg: "var(--dash-accent-soft)", color: "var(--dash-accent)", border: "var(--dash-border)", label: "Active" },
    paid: { bg: "#edf1ea", color: "var(--dash-ok, #5c6e54)", border: "var(--dash-border-strong, #dee5db)", label: "Paid" },
    trialing: { bg: "var(--dash-surface-2)", color: "var(--dash-ink-2)", border: "var(--dash-border)", label: "Trialing" },
    under_review: { bg: "#fbf1eb", color: "var(--dash-accent-ink, #9a3d15)", border: "var(--dash-border, #f7e3d7)", label: "Under Review" },
    pending: { bg: "var(--dash-surface-2)", color: "var(--dash-muted)", border: "var(--dash-border)", label: "Pending" },
    past_due: { bg: "#fef2f2", color: "var(--dash-danger, #b91c1c)", border: "#fecaca", label: "Past Due" },
    rejected: { bg: "#fef2f2", color: "var(--dash-danger, #b91c1c)", border: "#fecaca", label: "Rejected" },
    cancelled: { bg: "var(--dash-surface-2)", color: "var(--dash-muted)", border: "var(--dash-border)", label: "Cancelled" },
  };
  const style = map[String(status || "").toLowerCase()] || map.pending;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 9px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 650,
        background: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
        textTransform: "capitalize",
        whiteSpace: "nowrap",
      }}
    >
      {style.label}
    </span>
  );
}

function QuotaMeterCard({ label, metric }) {
  if (!metric) return null;
  const pct = Math.min(100, Number(metric.percentUsed || 0));
  const barColor =
    metric.status === "blocked"
      ? "#dc2626"
      : metric.status === "grace_overage" || metric.status === "warning"
        ? "#c4511f"
        : "var(--dash-accent)";

  return (
    <div
      style={{
        background: "var(--dash-surface)",
        border: "1px solid var(--dash-border)",
        borderRadius: "12px",
        padding: "16px",
        display: "grid",
        gap: "8px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
        <span style={{ fontSize: "12.5px", fontWeight: 650, color: "var(--dash-muted)" }}>{label}</span>
        <strong style={{ fontSize: "15px", color: "var(--dash-ink)", fontVariantNumeric: "tabular-nums" }}>
          {Number(metric.used || 0).toLocaleString()} / {isUnlimited(metric.limit) ? "∞" : Number(metric.limit || 0).toLocaleString()}
        </strong>
      </div>
      <div style={{ height: "7px", borderRadius: "999px", background: "var(--dash-surface-2)", overflow: "hidden" }}>
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: barColor,
            borderRadius: "999px",
            transition: "width 0.25s ease",
          }}
        />
      </div>
      <div style={{ fontSize: "11.5px", color: metric.message ? barColor : "var(--dash-muted)" }}>
        {metric.message || (isUnlimited(metric.limit) ? "No limit on your plan" : `${Number(metric.remaining || 0).toLocaleString()} remaining on current plan`)}
      </div>
    </div>
  );
}

export default function BillingSettingsPanel() {
  const tenant = useTenant();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [billingCycle, setBillingCycle] = useState("monthly");

  // Payment modal state
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentTab, setPaymentTab] = useState("card"); // "card" | "bank_transfer"
  const [submitting, setSubmitting] = useState(false);
  const [copiedField, setCopiedField] = useState("");

  // Card form fields (client-only formatting; only last4 + brand + holder sent in sandbox mode)
  const [cardholderName, setCardholderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  // Bank transfer form fields
  const [bankName, setBankName] = useState("");
  const [bankSenderName, setBankSenderName] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [bankNotes, setBankNotes] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/v1/billing/summary", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to load billing summary."));
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  function openCheckout(plan) {
    setError("");
    setNotice("");
    setSelectedPlan(plan);
    const cfg = summary?.paymentConfig;
    if (cfg && !cfg.cardGatewayEnabled && cfg.bankTransferEnabled) {
      setPaymentTab("bank_transfer");
    } else {
      setPaymentTab("card");
    }
  }

  function copyText(key, value) {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(""), 1800);
  }

  async function handleCardCheckout(e) {
    e.preventDefault();
    if (!selectedPlan || submitting) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const stripeConfigured = Boolean(summary?.paymentConfig?.stripeConfigured);
      let payload = {
        planCode: selectedPlan.code,
        billingCycle,
      };

      if (!stripeConfigured) {
        const digits = cardNumber.replace(/\D/g, "");
        if (digits.length < 12 || digits.length > 19) {
          throw new Error("Please enter a valid card number.");
        }
        if (!cardholderName.trim()) {
          throw new Error("Cardholder name is required.");
        }
        payload = {
          ...payload,
          cardholderName: cardholderName.trim(),
          cardLast4: digits.slice(-4),
          cardBrand: detectCardBrand(digits),
        };
      }

      const res = await apiFetch("/api/v1/billing/checkout/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Card checkout failed."));

      if (data.mode === "stripe_redirect" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      setSelectedPlan(null);
      setCardNumber("");
      setCardExpiry("");
      setCardCvc("");
      setNotice(
        `Payment confirmed! ${selectedPlan.name} plan is now active (Invoice ${data.invoice?.invoiceNumber || ""}).`,
      );
      await loadSummary();
      await tenant?.refreshContext?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBankTransferSubmit(e) {
    e.preventDefault();
    if (!selectedPlan || submitting) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/billing/checkout/bank-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planCode: selectedPlan.code,
          billingCycle,
          bankName: bankName.trim(),
          bankSenderName: bankSenderName.trim(),
          bankReference: bankReference.trim(),
          receiptUrl: receiptUrl.trim() || undefined,
          notes: bankNotes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to submit bank transfer."));

      setSelectedPlan(null);
      setBankName("");
      setBankSenderName("");
      setBankReference("");
      setReceiptUrl("");
      setBankNotes("");
      setNotice(
        data.message ||
          `Bank transfer submitted (${data.invoice?.invoiceNumber}). Our billing team will verify and activate your ${selectedPlan.name} plan shortly.`,
      );
      await loadSummary();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleCancel(resume = false) {
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to update subscription renewal."));
      setNotice(resume ? "Auto-renewal resumed." : "Subscription scheduled to stop renewing at period end.");
      await loadSummary();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !summary) {
    return (
      <div style={{ padding: "32px", textAlign: "center", color: "var(--dash-muted)", background: "var(--dash-surface)", borderRadius: "12px", border: "1px solid var(--dash-border)" }}>
        <Loader2 size={20} style={{ animation: "spin 1s linear infinite", verticalAlign: "middle", marginRight: "8px" }} />
        Loading workspace plan, usage quotas, and invoices...
      </div>
    );
  }

  const sub = summary?.subscription;
  const activePlan = summary?.activePlan;
  const quota = summary?.quota;
  const plans = summary?.plans || [];
  const invoices = summary?.invoices || [];
  const paymentConfig = summary?.paymentConfig || {};
  const bankDetails = paymentConfig.bankDetails || {};

  const quoteFor = (plan) => summary?.quotes?.[plan.code]?.[billingCycle] || { amountMinor: 0, setupMinor: 0, recurringMinor: 0, currencyCode: "USD" };
  const priceOf = (plan, part = "amountMinor") => formatMinor(quoteFor(plan)[part], quoteFor(plan).currencyCode);
  const period = billingCycle === "yearly" ? "year" : "month";
  const currencyCode = plans[0] ? quoteFor(plans[0]).currencyCode : "";

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {error && <div className="adminErrorBanner">{error}</div>}
      {notice && (
        <div
          style={{
            background: "var(--dash-surface-2)",
            border: "1px solid var(--dash-border)",
            color: "var(--dash-ink)",
            padding: "11px 14px",
            borderRadius: "10px",
            fontSize: "13px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Current Subscription Banner */}
      <section
        style={{
          background: "var(--dash-surface)",
          border: "1px solid var(--dash-border)",
          borderRadius: "12px",
          padding: "20px 22px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
        }}
      >
        <div style={{ display: "grid", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--dash-accent)" }}>
              Current Subscription
            </span>
            <StatusBadge status={sub?.status || "trialing"} />
            {sub?.cancelAtPeriodEnd && (
              <span style={{ fontSize: "11.5px", fontWeight: 600, color: "var(--dash-accent-ink, #9a3d15)", background: "var(--dash-accent-soft, #fbf1eb)", border: "1px solid var(--dash-border, #f7e3d7)", padding: "2px 8px", borderRadius: "999px" }}>
                Cancels at period end
              </span>
            )}
          </div>
          <h2 style={{ margin: 0, fontSize: "21px", fontWeight: 750, color: "var(--dash-ink)", letterSpacing: "-0.02em" }}>
            {activePlan?.name || "Launch"} Plan{" "}
            <span style={{ fontSize: "13.5px", fontWeight: 500, color: "var(--dash-muted)" }}>
              · {sub?.billingCycle === "yearly" ? "Annual billing" : "Monthly billing"} ·{" "}
              {sub?.paymentMethod === "bank_transfer" ? "Bank Transfer" : "Card Billing"}
            </span>
          </h2>
          <div style={{ fontSize: "12.5px", color: "var(--dash-muted)" }}>
            {sub?.currentPeriodEnd
              ? `Current period ends ${new Date(sub.currentPeriodEnd).toLocaleDateString(undefined, { dateStyle: "medium" })}`
              : sub?.trialEndsAt
                ? `Trial active through ${new Date(sub.trialEndsAt).toLocaleDateString(undefined, { dateStyle: "medium" })}`
                : "Upgrade anytime via Card Payment or Bank Transfer."}
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="button" className="shopifyBtnSecondary" onClick={loadSummary} disabled={loading}>
            <RefreshCw size={13} /> Refresh
          </button>
          {sub?.status === "active" && (
            <button
              type="button"
              className="shopifyBtnSecondary"
              disabled={submitting}
              onClick={() => handleToggleCancel(Boolean(sub?.cancelAtPeriodEnd))}
            >
              {sub?.cancelAtPeriodEnd ? "Resume Renewal" : "Cancel Renewal"}
            </button>
          )}
        </div>
      </section>

      {/* Live Usage Quota Meters */}
      {summary?.grandfathered && (
        <div style={{ background: "var(--dash-surface-2)", border: "1px solid var(--dash-border-strong)", borderRadius: "10px", padding: "11px 14px", fontSize: "12.5px", color: "var(--dash-ink-2)", lineHeight: 1.5 }}>
          Your workspace started before plan limits, so every feature stays open. The limits of a plan start when you pay for it here.
        </div>
      )}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
        <QuotaMeterCard label="Active Stores" metric={quota?.stores} />
        <QuotaMeterCard label="Team Seats" metric={quota?.members} />
        <QuotaMeterCard label="Orders This Month" metric={quota?.monthlyOrders} />
        <QuotaMeterCard label="Products" metric={quota?.products} />
        <QuotaMeterCard label="Collections" metric={quota?.collections} />
      </section>

      {/* Plan Catalog & Billing Controls */}
      <section
        style={{
          background: "var(--dash-surface)",
          border: "1px solid var(--dash-border)",
          borderRadius: "12px",
          padding: "22px",
          display: "grid",
          gap: "18px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "16.5px", fontWeight: 700, color: "var(--dash-ink)" }}>
              Choose or Upgrade Your Plan
            </h3>
            <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--dash-muted)" }}>
              Prices in {currencyCode} for your store&apos;s country. The setup fee is paid once; moving up only adds the difference.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div style={{ display: "inline-flex", background: "var(--dash-surface-2)", padding: "3px", borderRadius: "9px", border: "1px solid var(--dash-border)" }}>
              {[
                { id: "monthly", label: "Monthly" },
                { id: "yearly", label: "Yearly · 12 months for 10" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBillingCycle(opt.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "7px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: 650,
                    cursor: "pointer",
                    background: billingCycle === opt.id ? "var(--dash-surface)" : "transparent",
                    color: billingCycle === opt.id ? "var(--dash-accent)" : "var(--dash-muted)",
                    boxShadow: billingCycle === opt.id ? "0 1px 3px rgba(20,20,19,0.08)" : "none",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "14px" }}>
          {plans.map((plan) => {
            const isCurrent = activePlan?.code === plan.code && sub?.status === "active";
            return (
              <div
                key={plan.code}
                style={{
                  borderRadius: "12px",
                  padding: "18px",
                  border: plan.recommended ? "1.5px solid var(--dash-accent)" : "1px solid var(--dash-border)",
                  background: plan.recommended ? "var(--dash-surface-2)" : "var(--dash-surface)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "14px",
                }}
              >
                <div style={{ display: "grid", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                    <strong style={{ fontSize: "15.5px", color: "var(--dash-ink)" }}>{plan.name}</strong>
                    {plan.recommended && (
                      <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "var(--dash-accent)", color: "#ffffff" }}>
                        Popular
                      </span>
                    )}
                  </div>
                  <div>
                    <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--dash-ink)", letterSpacing: "-0.02em" }}>
                      {priceOf(plan, "recurringMinor")}
                    </span>
                    <span style={{ fontSize: "12px", color: "var(--dash-muted)" }}>/{period}</span>
                    <div style={{ fontSize: "12px", color: "var(--dash-muted)", marginTop: "2px" }}>
                      {quoteFor(plan).setupMinor > 0 ? `+ ${priceOf(plan, "setupMinor")} one-time setup` : "Setup fee already paid"}
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: "12.5px", color: "var(--dash-muted)", lineHeight: 1.45 }}>{plan.tagline}</p>
                  <ul style={{ margin: "4px 0 0", padding: 0, listStyle: "none", display: "grid", gap: "6px" }}>
                    {(plan.features || []).map((f) => (
                      <li key={f} style={{ display: "flex", alignItems: "flex-start", gap: "7px", fontSize: "12px", color: "var(--dash-ink-2)" }}>
                        <Check size={14} color="var(--dash-accent)" style={{ flexShrink: 0, marginTop: "2px" }} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => openCheckout(plan)}
                  className={plan.recommended || !isCurrent ? "shopifyBtnPrimary" : "shopifyBtnSecondary"}
                  style={{ width: "100%", justifyContent: "center", padding: "9px 14px" }}
                >
                  {isCurrent ? "Renew / Change Billing" : `Select ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Invoices & Bank Transfer History */}
      <section
        style={{
          background: "var(--dash-surface)",
          border: "1px solid var(--dash-border)",
          borderRadius: "12px",
          padding: "20px 22px",
          display: "grid",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700, color: "var(--dash-ink)", display: "flex", alignItems: "center", gap: "8px" }}>
            <Receipt size={16} color="var(--dash-accent)" /> Billing History &amp; Invoices ({invoices.length})
          </h3>
        </div>

        {invoices.length === 0 ? (
          <div style={{ padding: "24px", textAlign: "center", color: "var(--dash-muted)", background: "var(--dash-surface-2)", borderRadius: "10px", fontSize: "13px" }}>
            No invoices yet. Upgrade via Card Payment or Bank Transfer above to view billing receipts here.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="adminTable" style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "10px 12px" }}>Invoice</th>
                  <th style={{ textAlign: "left", padding: "10px 12px" }}>Plan</th>
                  <th style={{ textAlign: "left", padding: "10px 12px" }}>Method &amp; Reference</th>
                  <th style={{ textAlign: "right", padding: "10px 12px" }}>Amount</th>
                  <th style={{ textAlign: "left", padding: "10px 12px" }}>Status</th>
                  <th style={{ textAlign: "left", padding: "10px 12px" }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} style={{ borderBottom: "1px solid var(--dash-border)" }}>
                    <td style={{ padding: "10px 12px", fontWeight: 650, color: "var(--dash-ink)", fontFamily: "monospace", fontSize: "12px" }}>
                      {inv.invoiceNumber}
                    </td>
                    <td style={{ padding: "10px 12px", textTransform: "capitalize" }}>
                      <strong>{inv.planCode}</strong>{" "}
                      <span style={{ color: "var(--dash-muted)", fontSize: "12px" }}>({inv.billingCycle})</span>
                    </td>
                    <td style={{ padding: "10px 12px", color: "var(--dash-ink-2)" }}>
                      {inv.paymentMethod === "bank_transfer" ? (
                        <div>
                          <span style={{ fontWeight: 600 }}>Bank Transfer</span> · {inv.bankName || "Bank"}
                          <div style={{ fontSize: "11.5px", color: "var(--dash-muted)" }}>Ref: {inv.bankReference || "—"}</div>
                        </div>
                      ) : (
                        <div>
                          <span style={{ fontWeight: 600 }}>Card</span>
                          {inv.cardLast4 ? ` (${inv.cardBrand || "Card"} •••• ${inv.cardLast4})` : ""}
                        </div>
                      )}
                      {inv.rejectionReason && (
                        <div style={{ fontSize: "11.5px", color: "var(--dash-danger, #b91c1c)", marginTop: "3px" }}>
                          Reason: {inv.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700, color: "var(--dash-ink)" }}>
                      {formatMinor(inv.amountMinor, inv.currencyCode)}
                    </td>
                    <td style={{ padding: "10px 12px" }}>
                      <StatusBadge status={inv.status} />
                    </td>
                    <td style={{ padding: "10px 12px", color: "var(--dash-muted)", fontSize: "12px" }}>
                      {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dual Checkout Modal: Card Payment + Bank Transfer */}
      {selectedPlan && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget && !submitting) setSelectedPlan(null); }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(20, 20, 19, 0.52)",
            backdropFilter: "blur(3px)",
            zIndex: 10450,
            display: "grid",
            placeItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "min(540px, 100%)",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "var(--dash-surface)",
              borderRadius: "14px",
              border: "1px solid var(--dash-border)",
              padding: "24px",
              boxShadow: "0 24px 60px rgba(20, 20, 19, 0.24)",
              display: "grid",
              gap: "16px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 750, color: "var(--dash-ink)" }}>
                  Activate {selectedPlan.name} Plan
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--dash-muted)" }}>
                  {priceOf(selectedPlan)} now
                  {quoteFor(selectedPlan).setupMinor > 0 && ` (${priceOf(selectedPlan, "setupMinor")} setup + ${priceOf(selectedPlan, "recurringMinor")} for the first ${period})`}
                  , then {priceOf(selectedPlan, "recurringMinor")} a {period}
                </p>
              </div>
              <button type="button" className="shopifyRowBtn" onClick={() => setSelectedPlan(null)} aria-label="Close billing modal">
                <X size={16} />
              </button>
            </div>

            {error && <div className="adminErrorBanner">{error}</div>}

            {/* Payment Method Switcher */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                disabled={paymentConfig.cardGatewayEnabled === false}
                onClick={() => setPaymentTab("card")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "7px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: paymentTab === "card" ? "1.5px solid var(--dash-accent)" : "1px solid var(--dash-border)",
                  background: paymentTab === "card" ? "var(--dash-surface-2)" : "var(--dash-surface)",
                  color: paymentTab === "card" ? "var(--dash-accent)" : "var(--dash-ink-2)",
                  fontSize: "13px",
                  fontWeight: 650,
                  cursor: "pointer",
                }}
              >
                <CreditCard size={15} /> Card Payment
              </button>
              <button
                type="button"
                disabled={paymentConfig.bankTransferEnabled === false}
                onClick={() => setPaymentTab("bank_transfer")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "7px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: paymentTab === "bank_transfer" ? "1.5px solid var(--dash-accent)" : "1px solid var(--dash-border)",
                  background: paymentTab === "bank_transfer" ? "var(--dash-surface-2)" : "var(--dash-surface)",
                  color: paymentTab === "bank_transfer" ? "var(--dash-accent)" : "var(--dash-ink-2)",
                  fontSize: "13px",
                  fontWeight: 650,
                  cursor: "pointer",
                }}
              >
                <Landmark size={15} /> Bank Transfer
              </button>
            </div>

            {paymentTab === "card" && (
              <form onSubmit={handleCardCheckout} style={{ display: "grid", gap: "12px" }}>
                {paymentConfig.stripeConfigured ? (
                  <div style={{ padding: "14px", background: "var(--dash-surface-2)", borderRadius: "10px", border: "1px solid var(--dash-border)", fontSize: "13px", color: "var(--dash-ink-2)", lineHeight: 1.5 }}>
                    <ShieldCheck size={16} color="var(--dash-accent)" style={{ verticalAlign: "middle", marginRight: "6px" }} />
                    You will be redirected to Stripe&apos;s encrypted checkout page to pay{" "}
                    <strong>{priceOf(selectedPlan)}</strong>. Your plan activates immediately on completion.
                  </div>
                ) : (
                  <>
                    <div style={{ padding: "10px 12px", background: "var(--dash-surface-2)", borderRadius: "8px", border: "1px solid var(--dash-border)", fontSize: "12px", color: "var(--dash-muted)" }}>
                      <ShieldCheck size={14} color="var(--dash-accent)" style={{ verticalAlign: "middle", marginRight: "5px" }} />
                      Test form for development: no money is taken. Live card payments start once Stripe is connected.
                    </div>
                    <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                      Cardholder Name
                      <input
                        className="shopifyInput"
                        required
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Full name on card"
                      />
                    </label>
                    <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                      Card Number
                      <input
                        className="shopifyInput"
                        required
                        inputMode="numeric"
                        maxLength={23}
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 4242 4242 4242"
                      />
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                      <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                        Expiry (MM/YY)
                        <input
                          className="shopifyInput"
                          required
                          maxLength={7}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="12/28"
                        />
                      </label>
                      <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                        CVC
                        <input
                          className="shopifyInput"
                          required
                          type="password"
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="•••"
                        />
                      </label>
                    </div>
                  </>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", paddingTop: "6px" }}>
                  <button type="button" className="shopifyBtnSecondary" onClick={() => setSelectedPlan(null)} disabled={submitting}>
                    Cancel
                  </button>
                  <button type="submit" className="shopifyBtnPrimary" disabled={submitting}>
                    {submitting
                      ? "Processing..."
                      : `Pay ${priceOf(selectedPlan)} by Card`}
                  </button>
                </div>
              </form>
            )}

            {paymentTab === "bank_transfer" && (
              <form onSubmit={handleBankTransferSubmit} style={{ display: "grid", gap: "12px" }}>
                {/* Official Bank Account Details */}
                <div
                  style={{
                    background: "var(--dash-surface-2)",
                    border: "1px solid var(--dash-border)",
                    borderRadius: "10px",
                    padding: "14px",
                    display: "grid",
                    gap: "7px",
                    fontSize: "12.5px",
                  }}
                >
                  <div style={{ fontWeight: 700, color: "var(--dash-ink)", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Building2 size={14} color="var(--dash-accent)" /> Transfer Details
                  </div>
                  <div style={{ display: "grid", gap: "4px", color: "var(--dash-ink-2)" }}>
                    <div><strong>Account Title:</strong> {bankDetails.bankAccountTitle || "CommerceOS Technologies"}</div>
                    <div><strong>Bank Name:</strong> {bankDetails.bankName || "Configured in Platform Console"}</div>
                    {bankDetails.accountNumber && (
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span><strong>Account #:</strong> <code>{bankDetails.accountNumber}</code></span>
                        <button type="button" onClick={() => copyText("acc", bankDetails.accountNumber)} style={{ background: "none", border: "none", color: "var(--dash-accent)", cursor: "pointer", padding: 0 }}>
                          {copiedField === "acc" ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                    )}
                    {bankDetails.iban && (
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span><strong>IBAN:</strong> <code>{bankDetails.iban}</code></span>
                        <button type="button" onClick={() => copyText("iban", bankDetails.iban)} style={{ background: "none", border: "none", color: "var(--dash-accent)", cursor: "pointer", padding: 0 }}>
                          {copiedField === "iban" ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                    )}
                    {bankDetails.swiftBic && (
                      <div><strong>SWIFT / BIC:</strong> <code>{bankDetails.swiftBic}</code></div>
                    )}
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--dash-muted)", lineHeight: 1.45 }}>
                    {bankDetails.instructions}
                  </p>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                    Sending Bank Name
                    <input
                      className="shopifyInput"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. Meezan Bank / HBL / Wise"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                    Sender Account Title
                    <input
                      className="shopifyInput"
                      required
                      value={bankSenderName}
                      onChange={(e) => setBankSenderName(e.target.value)}
                      placeholder="Name on sending account"
                    />
                  </label>
                </div>

                <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                  Transfer Reference / Transaction ID (TID)
                  <input
                    className="shopifyInput"
                    required
                    value={bankReference}
                    onChange={(e) => setBankReference(e.target.value)}
                    placeholder="e.g. FT-983412098"
                  />
                </label>

                <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                  Payment Receipt Link <span style={{ fontWeight: 400, color: "var(--dash-muted)" }}>(optional)</span>
                  <input
                    className="shopifyInput"
                    type="url"
                    value={receiptUrl}
                    onChange={(e) => setReceiptUrl(e.target.value)}
                    placeholder="https://... screenshot or bank slip link"
                  />
                </label>

                <label style={{ display: "grid", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "var(--dash-ink-2)" }}>
                  Notes <span style={{ fontWeight: 400, color: "var(--dash-muted)" }}>(optional)</span>
                  <input
                    className="shopifyInput"
                    value={bankNotes}
                    onChange={(e) => setBankNotes(e.target.value)}
                    placeholder="Any helpful details for billing review"
                  />
                </label>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", paddingTop: "6px" }}>
                  <button type="button" className="shopifyBtnSecondary" onClick={() => setSelectedPlan(null)} disabled={submitting}>
                    Cancel
                  </button>
                  <button type="submit" className="shopifyBtnPrimary" disabled={submitting}>
                    {submitting ? "Submitting..." : "Submit Bank Transfer for Verification"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
