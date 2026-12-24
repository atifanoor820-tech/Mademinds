"use client";

import { useState } from "react";
import { MessageCircle, RefreshCw, ShoppingCart } from "lucide-react";
import { Badge, Banners, Card, Empty, fmtDate, Modal, money, PageHeader, Stat, TableSkeleton, useApiResource } from "./commerceUi";

const JOB_TEXT = { pending: "Waiting", sending: "Sending", sent: "Sent", skipped: "Not sent", failed: "Failed" };

function CartModal({ cart, onClose }) {
  return (
    <Modal title={cart.customerName || "Cart"} width={620} onClose={onClose}>
      <dl className="pcTotals">
        <dt>Phone</dt><dd>{cart.phone || "—"}</dd>
        <dt>Email</dt><dd>{cart.email || "—"}</dd>
        <dt>City</dt><dd>{cart.city || "—"}</dd>
        <dt>Last active</dt><dd>{fmtDate(cart.lastActivityAt, true)}</dd>
        {cart.orderNumber && <><dt>Order</dt><dd>{cart.orderNumber}</dd></>}
      </dl>
      <div className="pcBox">
        <strong>In the cart</strong>
        {(cart.items || []).map((i, k) => (
          <div key={k} className="pcLineRow">
            {i.image && <img className="pcThumb" src={i.image} alt="" />}
            <span className="pcGrow">{i.title} {i.variantLabel && <small className="pcMuted">{i.variantLabel}</small>}</span>
            <span>{i.quantity} × {money(i.unitPriceMinor, cart.currencyCode)}</span>
          </div>
        ))}
      </div>
      <div className="pcBox">
        <strong>Reminders</strong>
        {(cart.messages || []).length === 0 && <span className="pcMuted pcSmall">No reminder is planned for this cart.</span>}
        {(cart.messages || []).map((m, k) => (
          <div key={k} className="pcLineRow">
            <span className="pcGrow">{fmtDate(m.runAt, true)}{m.note && <small className="pcMuted"> · {m.note}</small>}</span>
            <span>{JOB_TEXT[m.status] || m.status}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function AbandonedCartsWorkspace() {
  const [status, setStatus] = useState("");
  const [days, setDays] = useState("30");
  const [open, setOpen] = useState(null);
  const { data, loading, error, reload } = useApiResource(`abandoned-carts?status=${status}&days=${days}`);
  const carts = data?.carts || [];
  const totals = data?.totals;
  const cur = data?.currencyCode;
  const all = totals ? totals.open + totals.recovered : 0;
  return (
    <div className="wsScreenStack">
      <PageHeader title="Abandoned carts" subtitle="Shoppers who typed a phone or email at checkout but did not order. Reminders bring them back to the same cart.">
        <button type="button" className="shopifyRowBtn" onClick={reload}><RefreshCw size={14} /> Refresh</button>
        <a className="shopifyBtnPrimary" href="/customers?tab=automations"><MessageCircle size={14} /> Set up reminders</a>
      </PageHeader>
      <Banners error={error} />
      {totals && (
        <div className="pcStats">
          <Stat label="Left behind" value={money(totals.openMinor, cur)} hint={`${totals.open} cart${totals.open === 1 ? "" : "s"}`} />
          <Stat label="Won back" value={money(totals.recoveredMinor, cur)} hint={`${totals.recovered} order${totals.recovered === 1 ? "" : "s"}`} />
          <Stat label="Recovery rate" value={all ? `${Math.round((totals.recovered / all) * 100)}%` : "—"} />
          <Stat label="Got a reminder" value={totals.reminded} />
        </div>
      )}
      <Card>
        <div className="pcToolbar">
          <select className="shopifySelect" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All carts</option>
            <option value="open">Not ordered yet</option>
            <option value="recovered">Won back</option>
          </select>
          <select className="shopifySelect" aria-label="Period" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </div>
        {loading && !data ? (
          <TableSkeleton rows={5} cols={5} />
        ) : carts.length === 0 ? (
          <Empty icon={ShoppingCart} title="No abandoned carts" text="A cart shows here 15 minutes after a shopper leaves checkout without ordering." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Customer</th><th>Cart</th><th>Value</th><th>Reminders</th><th>Status</th><th>Last active</th></tr></thead>
              <tbody>
                {carts.map((c) => (
                  <tr key={c.id} className="pcClickRow" onClick={() => setOpen(c)}>
                    <td><button type="button" className="pcLinkBtn"><b>{c.customerName || "Shopper"}</b></button><br /><small className="pcMuted">{c.phone || c.email}</small></td>
                    <td className="pcMuted">{(c.items || []).map((i) => `${i.quantity} × ${i.title}`).join(", ").slice(0, 80)}</td>
                    <td><b>{money(c.subtotalMinor, c.currencyCode)}</b></td>
                    <td>{c.remindersSent}</td>
                    <td><Badge status={c.status === "recovered" ? "completed" : "open"}>{c.status === "recovered" ? "won back" : "not ordered"}</Badge></td>
                    <td>{fmtDate(c.lastActivityAt, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {open && <CartModal cart={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
