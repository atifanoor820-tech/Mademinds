"use client";

import { useState } from "react";
import { BellRing, Heart, RefreshCw, Trash2 } from "lucide-react";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { api, Badge, Banners, Card, Empty, fmtDate, PageHeader, Stat, SubTabs, TableSkeleton, useAction, useApiResource } from "./commerceUi";

const ALERT_STATUS = { waiting: ["pending", "Waiting"], sending: ["pending", "Sending"], sent: ["completed", "Told"], failed: ["rejected", "Not delivered"] };
const variantName = (title) => (title && title !== "Default" && title !== "Default Title" ? title : "");

function ProductCell({ imageUrl, title, detail }) {
  const src = resolveRealAssetUrl(imageUrl);
  return (
    <div className="pcLineRow" style={{ flexWrap: "nowrap" }}>
      {src ? <img className="pcThumb" src={src} alt="" /> : <span className="pcThumbPh" />}
      <span className="pcGrow"><b>{title}</b>{detail && <><br /><small className="pcMuted">{detail}</small></>}</span>
    </div>
  );
}

function Wishlists() {
  const { data, loading, error, reload } = useApiResource("wishlists/summary");
  const rows = data?.products || [];
  return (
    <>
      <Banners error={error} />
      {data && (
        <div className="pcStats">
          <Stat label="Saved products" value={data.totals.saves} />
          <Stat label="Shoppers with a wishlist" value={data.totals.shoppers} hint={`${data.totals.guests} without an account`} />
        </div>
      )}
      <Card title="Most saved" subtitle="What shoppers want but have not bought yet." actions={<button type="button" className="shopifyRowBtn" onClick={reload}><RefreshCw size={14} /> Refresh</button>}>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={4} />
        ) : !rows.length ? (
          <Empty icon={Heart} title="No wishlists yet" text="Shoppers tap the heart on a product to save it. You can turn hearts off in Online store → Themes → Products page." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Product</th><th>Saved by</th><th>In stock</th><th>Last saved</th></tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.productId}>
                    <td><ProductCell {...p} detail={p.status === "active" ? "" : "Not visible in your store"} /></td>
                    <td><b>{p.saves}</b></td>
                    <td>{p.stock > 0 ? p.stock : <Badge status="rejected">Sold out</Badge>}</td>
                    <td className="pcMuted">{fmtDate(p.lastSavedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function StockAlerts() {
  const [status, setStatus] = useState("");
  const { data, loading, error, reload } = useApiResource(`stock-alerts?status=${status}`);
  const { busy, error: failed, notice, run } = useAction(reload);
  const groups = data?.products || [];
  const alerts = data?.alerts || [];
  return (
    <>
      <Banners error={error || failed} notice={notice} />
      {data && (
        <div className="pcStats">
          <Stat label="Waiting" value={data.totals.waiting} hint="Told once, when stock is back" />
          <Stat label="Told" value={data.totals.sent} />
          <Stat label="Not delivered" value={data.totals.failed} />
        </div>
      )}
      {groups.length > 0 && (
        <Card title="Restock these first" subtitle="Sold-out products shoppers are waiting for.">
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Product</th><th>Waiting</th><th>Since</th></tr></thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.variantId}>
                    <td><ProductCell {...g} detail={[variantName(g.variantTitle), g.sku].filter(Boolean).join(" · ")} /></td>
                    <td><b>{g.waiting}</b></td>
                    <td className="pcMuted">{fmtDate(g.since)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Card title="Requests">
        <div className="pcToolbar">
          <select className="shopifySelect" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All requests</option>
            <option value="waiting">Waiting</option>
            <option value="sent">Told</option>
            <option value="failed">Not delivered</option>
          </select>
          <button type="button" className="shopifyRowBtn" onClick={reload}><RefreshCw size={14} /> Refresh</button>
        </div>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={4} />
        ) : !alerts.length ? (
          <Empty icon={BellRing} title="No requests" text="On a sold-out product shoppers can leave their email. They get one message when you add stock." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Contact</th><th>Product</th><th>Status</th><th>Asked</th><th /></tr></thead>
              <tbody>
                {alerts.map((a) => {
                  const [tone, label] = ALERT_STATUS[a.status] || ALERT_STATUS.waiting;
                  return (
                    <tr key={a.id}>
                      <td>{a.contact}</td>
                      <td>{a.title} <small className="pcMuted">{variantName(a.variantTitle)}</small></td>
                      <td><Badge status={tone}>{label}</Badge>{a.note && <><br /><small className="pcMuted">{a.note}</small></>}</td>
                      <td className="pcMuted">{fmtDate(a.createdAt)}</td>
                      <td className="pcRight"><button type="button" className="shopifyRowBtn danger" disabled={busy} aria-label={`Delete the request of ${a.contact}`} onClick={() => run(() => api(`stock-alerts/${a.id}`, { method: "DELETE" }), "Deleted.")}><Trash2 size={13} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && !data.phone && <p className="pcHint">Shoppers can leave an email. Connect an SMS (Twilio) or WATI account under Customers → Automations to let them leave a phone number too.</p>}
      </Card>
    </>
  );
}

export default function ShopperInterestWorkspace() {
  const [tab, setTab] = useState("wishlists");
  return (
    <div className="wsScreenStack">
      <PageHeader title="Wishlists & stock alerts" subtitle="Products shoppers want, and sold-out ones they are waiting for." />
      <SubTabs active={tab} onChange={setTab} tabs={[{ id: "wishlists", label: "Wishlists", icon: Heart }, { id: "alerts", label: "Back-in-stock alerts", icon: BellRing }]} />
      {tab === "wishlists" ? <Wishlists /> : <StockAlerts />}
    </div>
  );
}
