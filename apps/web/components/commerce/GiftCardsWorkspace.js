"use client";

import { useState } from "react";
import { Check, Copy, Gift, Mail, Plus, RefreshCw } from "lucide-react";
import GiftCardBatchesPanel from "./GiftCardBatchesPanel";
import {
  api,
  Badge,
  Banners,
  Card,
  copyText,
  Empty,
  Field,
  fmtDate,
  localInputToIso,
  Modal,
  money,
  PageHeader,
  Stat,
  SubTabs,
  TableSkeleton,
  useApiResource,
  useStoreInfo,
} from "./commerceUi";

function IssueModal({ currency, onClose, onIssued }) {
  const [form, setForm] = useState({ value: "1000", quantity: "1", customCode: "", recipientName: "", recipientEmail: "", note: "", expiresAt: "", sendEmail: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("gift-cards", {
        method: "POST",
        body: {
          valueMinor: Math.round(Number(form.value) * 100),
          quantity: Number(form.quantity || 1),
          code: form.customCode || undefined,
          recipientName: form.recipientName,
          recipientEmail: form.recipientEmail,
          note: form.note,
          expiresAt: localInputToIso(form.expiresAt),
          sendEmail: form.sendEmail && Boolean(form.recipientEmail),
        },
      });
      onIssued(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Issue gift card"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="giftForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Issuing…" : "Issue gift card"}</button>
        </>
      }
    >
      <form id="giftForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <div className="pcGrid2">
          <Field label={`Value (${currency || "store currency"}) *`}>
            <input className="shopifyInput" type="number" min="1" step="0.01" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          </Field>
          <Field label="How many cards" hint="Bulk-issue up to 200 identical cards.">
            <input className="shopifyInput" type="number" min="1" max="200" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value, customCode: e.target.value === "1" ? form.customCode : "" })} />
          </Field>
        </div>
        {String(form.quantity) === "1" && (
          <Field label="Custom code (optional)" hint="Leave blank for a secure random 16-character code.">
            <input className="shopifyInput" value={form.customCode} onChange={(e) => setForm({ ...form, customCode: e.target.value.toUpperCase() })} placeholder="EID2026GIFT" />
          </Field>
        )}
        <div className="pcGrid2">
          <Field label="Recipient name">
            <input className="shopifyInput" value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} />
          </Field>
          <Field label="Recipient email">
            <input className="shopifyInput" type="email" value={form.recipientEmail} onChange={(e) => setForm({ ...form, recipientEmail: e.target.value })} />
          </Field>
        </div>
        <div className="pcGrid2">
          <Field label="Expires on (optional)">
            <input className="shopifyInput" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
          </Field>
          <Field label="Internal note">
            <input className="shopifyInput" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Compensation for late delivery" />
          </Field>
        </div>
        <label className="pcCheck">
          <input type="checkbox" checked={form.sendEmail} disabled={!form.recipientEmail} onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })} />
          Email the gift card to the recipient (uses your “Gift card issued” email template)
        </label>
      </form>
    </Modal>
  );
}

function CardDetail({ id, onClose, onChanged }) {
  const { data, error, reload } = useApiResource(`gift-cards/${id}`);
  const [adjust, setAdjust] = useState({ amount: "", note: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const card = data?.giftCard;
  async function run(fn, success) {
    setErr("");
    try {
      const r = await fn();
      setMsg(r?.message || success);
      reload();
      onChanged();
    } catch (e) {
      setErr(e.message);
    }
  }
  return (
    <Modal title={card ? `Gift card ${card.maskedCode}` : "Gift card"} onClose={onClose} width={640}>
      <Banners error={error || err} notice={msg} />
      {!card ? (
        <div className="pcMuted">Loading…</div>
      ) : (
        <div className="pcForm">
          <div className="pcStats">
            <Stat label="Balance" value={money(card.balanceMinor, card.currencyCode)} hint={`of ${money(card.initialValueMinor, card.currencyCode)}`} />
            <Stat label="Status" value={<Badge status={card.expiresAt && new Date(card.expiresAt) < new Date() ? "expired" : card.status} />} />
            <Stat label="Expires" value={card.expiresAt ? fmtDate(card.expiresAt) : "Never"} />
          </div>
          <div className="pcRowWrap">
            <button type="button" className="shopifyRowBtn" onClick={() => run(() => api(`gift-cards/${id}`, { method: "PATCH", body: { status: card.status === "active" ? "disabled" : "active" } }), card.status === "active" ? "Gift card disabled." : "Gift card re-enabled.")}>
              {card.status === "active" ? "Disable card" : "Enable card"}
            </button>
            {card.recipientEmail && (
              <button type="button" className="shopifyRowBtn" onClick={() => run(() => api(`gift-cards/${id}/send`, { method: "POST" }), "Email sent.")}>
                <Mail size={13} /> Resend to {card.recipientEmail}
              </button>
            )}
          </div>
          <div className="pcBox">
            <strong>Adjust balance</strong>
            <div className="pcGrid2">
              <Field label="Amount (use − to deduct)">
                <input className="shopifyInput" type="number" step="0.01" value={adjust.amount} onChange={(e) => setAdjust({ ...adjust, amount: e.target.value })} placeholder="-500" />
              </Field>
              <Field label="Reason *">
                <input className="shopifyInput" value={adjust.note} onChange={(e) => setAdjust({ ...adjust, note: e.target.value })} placeholder="Used in-store" />
              </Field>
            </div>
            <div>
              <button
                type="button"
                className="shopifyBtnPrimary"
                disabled={!Number(adjust.amount) || adjust.note.trim().length < 2}
                onClick={() =>
                  run(
                    () => api(`gift-cards/${id}/adjust`, { method: "POST", body: { amountMinor: Math.round(Number(adjust.amount) * 100), note: adjust.note } }),
                    "Balance adjusted.",
                  ).then(() => setAdjust({ amount: "", note: "" }))
                }
              >
                Apply adjustment
              </button>
            </div>
          </div>
          <strong>History</strong>
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead>
                <tr><th>Date</th><th>Activity</th><th>Amount</th><th>Balance</th><th>Note</th></tr>
              </thead>
              <tbody>
                {(data.transactions || []).map((t) => (
                  <tr key={t.id}>
                    <td>{fmtDate(t.createdAt, true)}</td>
                    <td style={{ textTransform: "capitalize" }}>{t.kind}</td>
                    <td className={t.amountMinor < 0 ? "pcNeg" : "pcPos"}>{t.amountMinor > 0 ? "+" : ""}{money(t.amountMinor, card.currencyCode)}</td>
                    <td>{money(t.balanceAfterMinor, card.currencyCode)}</td>
                    <td className="pcMuted">{t.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function GiftCardsWorkspace() {
  const info = useStoreInfo();
  const [tab, setTab] = useState("cards");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const { data, loading, error, reload } = useApiResource(`gift-cards?status=${status}&q=${encodeURIComponent(query)}`);
  const [issuing, setIssuing] = useState(false);
  const [issued, setIssued] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [copied, setCopied] = useState("");
  const cards = data?.giftCards || [];
  const totals = data?.totals;
  const currency = info?.currencyCode;

  return (
    <div className="wsScreenStack">
      <PageHeader title="Gift cards" subtitle="Issue store credit codes customers can spend at checkout — for gifting, refunds as credit, or giveaways.">
        <button type="button" className="shopifyRowBtn" onClick={reload}><RefreshCw size={14} /> Refresh</button>
        <button type="button" className="shopifyBtnPrimary" onClick={() => setIssuing(true)}><Plus size={14} /> Issue gift card</button>
      </PageHeader>
      <Banners error={error} />
      <SubTabs active={tab} onChange={setTab} tabs={[{ id: "cards", label: "Gift cards" }, { id: "bulk", label: "Bulk" }]} />

      {issued && (
        <Card title="Gift card codes — copy them now" subtitle="For security, full codes are only shown once. Afterwards you'll see only the last 4 characters.">
          <div className="pcCodeList">
            {issued.giftCards.map((c) => (
              <div key={c.id} className="pcCodeRow">
                <code>{c.code}</code>
                <span>{money(c.initialValueMinor, c.currencyCode)}</span>
                <button type="button" className="shopifyRowBtn" onClick={() => copyText(c.code) && setCopied(c.id)}>
                  {copied === c.id ? <Check size={13} /> : <Copy size={13} />} {copied === c.id ? "Copied" : "Copy"}
                </button>
              </div>
            ))}
          </div>
          <div className="pcRowWrap">
            {issued.giftCards.length > 1 && (
              <button type="button" className="shopifyRowBtn" onClick={() => copyText(issued.giftCards.map((c) => c.code).join("\n")) && setCopied("all")}>
                <Copy size={13} /> {copied === "all" ? "All copied" : "Copy all codes"}
              </button>
            )}
            {issued.emailed > 0 && <span className="pcMuted">Emailed to recipient.</span>}
            <button type="button" className="shopifyRowBtn" onClick={() => setIssued(null)}>Done</button>
          </div>
        </Card>
      )}

      {totals && (
        <div className="pcStats">
          <Stat label="Gift cards issued" value={totals.count} />
          <Stat label="Total value issued" value={money(totals.issuedMinor, currency)} />
          <Stat label="Outstanding balance" value={money(totals.outstandingMinor, currency)} hint="Unspent value on active cards (a liability)" />
        </div>
      )}

      {tab === "bulk" && <GiftCardBatchesPanel currency={currency} onCreated={reload} />}
      {tab === "cards" && <Card>
        <form className="pcToolbar" onSubmit={(e) => { e.preventDefault(); setQuery(q); }}>
          <input className="shopifyInput" placeholder="Last 4 characters, name or email" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 280 }} />
          <select className="shopifySelect" value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 170 }}>
            <option value="">All gift cards</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
            <option value="used_up">Fully used</option>
            <option value="expired">Expired</option>
          </select>
        </form>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : cards.length === 0 ? (
          <Empty
            icon={Gift}
            title="No gift cards yet"
            text="Customers enter a gift card code at checkout; it's applied like a payment and the remaining balance stays on the card."
            action={
              <button type="button" className="emptyStateAction" onClick={() => setIssuing(true)}>
                <Plus size={14} /> Issue gift card
              </button>
            }
          />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead>
                <tr><th>Code</th><th>Recipient</th><th>Balance</th><th>Status</th><th>Expires</th><th>Created</th></tr>
              </thead>
              <tbody>
                {cards.map((c) => {
                  const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
                  return (
                    <tr key={c.id} className="pcClickRow" onClick={() => setOpenId(c.id)}>
                      <td><code>{c.maskedCode}</code></td>
                      <td>{c.recipientName || c.customerName || <span className="pcMuted">—</span>}<br /><small className="pcMuted">{c.recipientEmail}</small></td>
                      <td><b>{money(c.balanceMinor, c.currencyCode)}</b> <small className="pcMuted">/ {money(c.initialValueMinor, c.currencyCode)}</small></td>
                      <td><Badge status={expired ? "expired" : Number(c.balanceMinor) === 0 ? "completed" : c.status}>{expired ? "expired" : Number(c.balanceMinor) === 0 ? "used up" : c.status}</Badge></td>
                      <td>{c.expiresAt ? fmtDate(c.expiresAt) : "Never"}</td>
                      <td>{fmtDate(c.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>}

      {issuing && (
        <IssueModal
          currency={currency}
          onClose={() => setIssuing(false)}
          onIssued={(res) => {
            setIssuing(false);
            setIssued(res);
            reload();
          }}
        />
      )}
      {openId && <CardDetail id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  );
}
