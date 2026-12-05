"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, FileText, Plus, Send, Trash2 } from "lucide-react";
import {
  api,
  Badge,
  Banners,
  Card,
  copyText,
  Empty,
  Field,
  fmtDate,
  Modal,
  money,
  PageHeader,
  SubTabs,
  TableSkeleton,
  toMajor,
  toMinor,
  useApiResource,
  useCatalogProducts,
  useStoreInfo,
} from "./commerceUi";

function blankDraft() {
  return {
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    shippingAddress: { line1: "", line2: "", city: "", postalCode: "" },
    items: [],
    discountType: "none",
    discountValue: "",
    discountReason: "",
    shipping: "0",
    notes: "",
  };
}

function totalsOf(d) {
  const sub = d.items.reduce((s, i) => s + toMinor(i.price) * Number(i.quantity || 0), 0);
  let disc = 0;
  if (d.discountType === "percentage") disc = Math.round((sub * Math.min(100, Number(d.discountValue || 0))) / 100);
  if (d.discountType === "fixed") disc = toMinor(d.discountValue);
  disc = Math.min(sub, disc);
  const ship = toMinor(d.shipping);
  return { sub, disc, ship, total: Math.max(0, sub - disc + ship) };
}

function DraftEditor({ initial, currency, onClose, onSaved }) {
  const { products } = useCatalogProducts();
  const [d, setD] = useState(initial);
  const [pick, setPick] = useState({ productId: "", variantId: "" });
  const [custom, setCustom] = useState({ title: "", price: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const t = totalsOf(d);
  const pickedProduct = products.find((p) => p.id === pick.productId);

  function addCatalog() {
    if (!pickedProduct) return;
    const v = pickedProduct.variants.find((x) => x.id === pick.variantId) || (pickedProduct.variants.length === 1 ? pickedProduct.variants[0] : null);
    if (pickedProduct.variants.length > 1 && !v) {
      setError("Choose a variant (size/colour) first.");
      return;
    }
    setError("");
    set({
      items: [
        ...d.items,
        {
          productId: pickedProduct.id,
          variantId: v?.id || null,
          title: pickedProduct.title,
          variantLabel: v?.title || "Default",
          price: String(v?.price ?? pickedProduct.price),
          quantity: 1,
        },
      ],
    });
    setPick({ productId: "", variantId: "" });
  }
  function addCustom() {
    if (!custom.title.trim() || custom.price === "") return;
    set({ items: [...d.items, { productId: null, variantId: null, title: custom.title.trim(), variantLabel: "Custom item", price: custom.price, quantity: 1, isCustom: true }] });
    setCustom({ title: "", price: "" });
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        customerEmail: d.customerEmail,
        shippingAddress: d.shippingAddress,
        items: d.items.map((i) => ({
          productId: i.productId || null,
          variantId: i.variantId || null,
          title: i.title,
          quantity: Number(i.quantity),
          unitPriceMinor: toMinor(i.price),
        })),
        discountType: d.discountType,
        discountValue: d.discountType === "fixed" ? toMinor(d.discountValue) : Number(d.discountValue || 0),
        discountReason: d.discountReason,
        shippingMinor: toMinor(d.shipping),
        notes: d.notes,
      };
      const res = await api(initial.id ? `draft-orders/${initial.id}` : "draft-orders", { method: initial.id ? "PATCH" : "POST", body });
      onSaved(res.draftOrder);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={initial.id ? `Edit draft ${initial.draftNumber}` : "Create draft order"}
      onClose={onClose}
      width={820}
      footer={
        <>
          <span className="pcMuted" style={{ marginRight: "auto" }}>Total <b>{money(t.total, currency)}</b></span>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="draftForm" className="shopifyBtnPrimary" disabled={busy || d.items.length === 0}>{busy ? "Saving…" : "Save draft"}</button>
        </>
      }
    >
      <form id="draftForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <div className="pcBox">
          <strong>Products</strong>
          <div className="pcRowWrap">
            <select className="shopifySelect" value={pick.productId} onChange={(e) => setPick({ productId: e.target.value, variantId: "" })} style={{ flex: 2, minWidth: 200 }}>
              <option value="">Add a product from your catalog…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            {pickedProduct && pickedProduct.variants.length > 1 && (
              <select className="shopifySelect" value={pick.variantId} onChange={(e) => setPick({ ...pick, variantId: e.target.value })} style={{ flex: 1, minWidth: 140 }}>
                <option value="">Variant…</option>
                {pickedProduct.variants.map((v) => (
                  <option key={v.id} value={v.id}>{v.title} — {money(toMinor(v.price), currency)}</option>
                ))}
              </select>
            )}
            <button type="button" className="shopifyRowBtn" onClick={addCatalog} disabled={!pick.productId}><Plus size={13} /> Add</button>
          </div>
          <div className="pcRowWrap">
            <input className="shopifyInput" placeholder="Custom item (e.g. Stitching charges)" value={custom.title} onChange={(e) => setCustom({ ...custom, title: e.target.value })} style={{ flex: 2, minWidth: 200 }} />
            <input className="shopifyInput" type="number" min="0" step="0.01" placeholder="Price" value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} style={{ flex: 1, minWidth: 100 }} />
            <button type="button" className="shopifyRowBtn" onClick={addCustom}><Plus size={13} /> Add custom</button>
          </div>
          {d.items.length > 0 && (
            <div className="adminTableWrap">
              <table className="adminTable">
                <thead><tr><th>Item</th><th style={{ width: 120 }}>Price</th><th style={{ width: 90 }}>Qty</th><th>Total</th><th /></tr></thead>
                <tbody>
                  {d.items.map((i, idx) => (
                    <tr key={idx}>
                      <td><b>{i.title}</b><br /><small className="pcMuted">{i.variantLabel}</small></td>
                      <td><input className="shopifyInput" type="number" min="0" step="0.01" value={i.price} onChange={(e) => set({ items: d.items.map((x, j) => (j === idx ? { ...x, price: e.target.value } : x)) })} /></td>
                      <td><input className="shopifyInput" type="number" min="1" value={i.quantity} onChange={(e) => set({ items: d.items.map((x, j) => (j === idx ? { ...x, quantity: e.target.value } : x)) })} /></td>
                      <td>{money(toMinor(i.price) * Number(i.quantity || 0), currency)}</td>
                      <td><button type="button" className="shopifyRowBtn danger" aria-label="Remove item" onClick={() => set({ items: d.items.filter((_, j) => j !== idx) })}><Trash2 size={13} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="pcGrid2">
          <div className="pcBox">
            <strong>Customer</strong>
            <Field label="Name"><input className="shopifyInput" value={d.customerName} onChange={(e) => set({ customerName: e.target.value })} /></Field>
            <div className="pcGrid2">
              <Field label="Phone"><input className="shopifyInput" value={d.customerPhone} onChange={(e) => set({ customerPhone: e.target.value })} /></Field>
              <Field label="Email" hint="Needed to email the invoice"><input className="shopifyInput" type="email" value={d.customerEmail} onChange={(e) => set({ customerEmail: e.target.value })} /></Field>
            </div>
            <Field label="Address"><input className="shopifyInput" value={d.shippingAddress.line1} onChange={(e) => set({ shippingAddress: { ...d.shippingAddress, line1: e.target.value } })} /></Field>
            <div className="pcGrid2">
              <Field label="City"><input className="shopifyInput" value={d.shippingAddress.city} onChange={(e) => set({ shippingAddress: { ...d.shippingAddress, city: e.target.value } })} /></Field>
              <Field label="Postal code"><input className="shopifyInput" value={d.shippingAddress.postalCode} onChange={(e) => set({ shippingAddress: { ...d.shippingAddress, postalCode: e.target.value } })} /></Field>
            </div>
          </div>
          <div className="pcBox">
            <strong>Payment</strong>
            <div className="pcGrid2">
              <Field label="Discount">
                <select className="shopifySelect" value={d.discountType} onChange={(e) => set({ discountType: e.target.value })}>
                  <option value="none">No discount</option>
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed amount</option>
                </select>
              </Field>
              {d.discountType !== "none" && (
                <Field label={d.discountType === "percentage" ? "Percent" : `Amount (${currency || ""})`}>
                  <input className="shopifyInput" type="number" min="0" value={d.discountValue} onChange={(e) => set({ discountValue: e.target.value })} />
                </Field>
              )}
            </div>
            {d.discountType !== "none" && (
              <Field label="Reason (internal)"><input className="shopifyInput" value={d.discountReason} onChange={(e) => set({ discountReason: e.target.value })} placeholder="Repeat customer" /></Field>
            )}
            <Field label={`Shipping (${currency || ""})`}><input className="shopifyInput" type="number" min="0" step="0.01" value={d.shipping} onChange={(e) => set({ shipping: e.target.value })} /></Field>
            <dl className="pcTotals">
              <dt>Subtotal</dt><dd>{money(t.sub, currency)}</dd>
              <dt>Discount</dt><dd>−{money(t.disc, currency)}</dd>
              <dt>Shipping</dt><dd>{money(t.ship, currency)}</dd>
              <dt><b>Total</b></dt><dd><b>{money(t.total, currency)}</b></dd>
            </dl>
          </div>
        </div>
        <Field label="Notes"><textarea className="shopifyInput" rows={2} value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </form>
    </Modal>
  );
}

function DraftActions({ draft, currency, onClose, onChanged, onEdit }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [link, setLink] = useState(draft.invoicePath ? `${window.location.origin}${draft.invoicePath}` : "");
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [payment, setPayment] = useState("cod");
  const closed = draft.status === "completed" || draft.status === "cancelled";

  async function send(sendEmail) {
    setBusy("send");
    setErr("");
    try {
      const r = await api(`draft-orders/${draft.id}/send-invoice`, { method: "POST", body: { sendEmail, customMessage: message } });
      setLink(r.invoiceUrl || `${window.location.origin}${r.invoicePath}`);
      setMsg(sendEmail ? (r.email?.sent ? `Invoice emailed to ${draft.customerEmail}.` : `Link ready. Email not sent: ${r.email?.reason}`) : "Payment link ready — share it on WhatsApp or Instagram.");
      onChanged();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  }
  async function complete() {
    setBusy("complete");
    setErr("");
    try {
      const r = await api(`draft-orders/${draft.id}/complete`, { method: "POST", body: { paymentMethod: payment } });
      setMsg(`Order ${r.order.orderNumber} created.`);
      onChanged();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  }
  async function cancel() {
    if (!window.confirm(`Cancel draft ${draft.draftNumber}? Any invoice link will stop working.`)) return;
    try {
      await api(`draft-orders/${draft.id}`, { method: "DELETE" });
      onChanged();
      onClose();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <Modal title={`Draft ${draft.draftNumber}`} onClose={onClose} width={640}>
      <Banners error={err} notice={msg} />
      <div className="pcForm">
        <div className="pcRowBetween">
          <span><Badge status={draft.status} /> <b>{money(draft.totalMinor, currency)}</b> · {draft.items.length} item{draft.items.length === 1 ? "" : "s"} · {draft.customerName || "No customer"}</span>
          {!closed && <button type="button" className="shopifyRowBtn" onClick={onEdit}>Edit draft</button>}
        </div>
        {!closed && (
          <>
            <div className="pcBox">
              <strong>Send invoice</strong>
              <p className="pcHint">The customer opens a secure payment page, confirms the address and pays (COD, bank transfer or card). The order is created automatically.</p>
              <Field label="Message (optional)"><textarea className="shopifyInput" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
              <div className="pcRowWrap">
                <button type="button" className="shopifyBtnPrimary" disabled={busy === "send" || !draft.customerEmail} onClick={() => send(true)}><Send size={13} /> Email invoice</button>
                <button type="button" className="shopifyRowBtn" disabled={busy === "send"} onClick={() => send(false)}>Get payment link</button>
                {!draft.customerEmail && <small className="pcMuted">Add an email to the draft to send it by email.</small>}
              </div>
              {link && (
                <div className="pcCodeRow">
                  <code style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{link}</code>
                  <button type="button" className="shopifyRowBtn" onClick={() => copyText(link) && setCopied(true)}>{copied ? <Check size={13} /> : <Copy size={13} />} Copy</button>
                  <a className="shopifyRowBtn" href={link} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Open</a>
                </div>
              )}
            </div>
            <div className="pcBox">
              <strong>Create order now</strong>
              <p className="pcHint">Use when the customer already confirmed by phone or paid you directly. Stock is reserved straight away.</p>
              <div className="pcRowWrap">
                <select className="shopifySelect" value={payment} onChange={(e) => setPayment(e.target.value)} style={{ maxWidth: 240 }}>
                  <option value="cod">Cash on delivery (payment pending)</option>
                  <option value="bank_transfer">Bank transfer (verify later)</option>
                  <option value="card">Already paid</option>
                </select>
                <button type="button" className="shopifyBtnPrimary" disabled={busy === "complete"} onClick={complete}>{busy === "complete" ? "Creating…" : "Create order"}</button>
              </div>
            </div>
            <div>
              <button type="button" className="shopifyRowBtn danger" onClick={cancel}><Trash2 size={13} /> Cancel draft</button>
            </div>
          </>
        )}
        {draft.status === "completed" && <p>This draft became an order on {fmtDate(draft.completedAt, true)}. Find it under Orders.</p>}
      </div>
    </Modal>
  );
}

export default function DraftOrdersWorkspace() {
  const info = useStoreInfo();
  const currency = info?.currencyCode;
  const [tab, setTab] = useState("open");
  const { data, loading, error, reload } = useApiResource("draft-orders");
  const [editing, setEditing] = useState(null);
  const [actions, setActions] = useState(null);
  const all = data?.draftOrders || [];
  const rows = useMemo(
    () => all.filter((d) => (tab === "open" ? d.status === "open" || d.status === "invoice_sent" : tab === "all" ? true : d.status === tab)),
    [all, tab],
  );

  function toEditor(d) {
    return {
      ...blankDraft(),
      ...d,
      shippingAddress: { line1: "", line2: "", city: "", postalCode: "", ...(d.shippingAddress || {}) },
      items: d.items.map((i) => ({ ...i, price: toMajor(i.unitPriceMinor) })),
      discountValue: d.discountType === "fixed" ? toMajor(d.discountValue) : String(d.discountValue || ""),
      shipping: toMajor(d.shippingMinor),
    };
  }

  return (
    <div className="wsScreenStack">
      <PageHeader title="Draft orders" subtitle="Build an order for a customer (phone, WhatsApp, custom requests), then send a payment link or create the order directly.">
        <button type="button" className="shopifyBtnPrimary" onClick={() => setEditing(blankDraft())}><Plus size={14} /> Create draft order</button>
      </PageHeader>
      <Banners error={error} />
      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "open", label: `Open (${all.filter((d) => d.status === "open" || d.status === "invoice_sent").length})` },
          { id: "completed", label: "Completed" },
          { id: "cancelled", label: "Cancelled" },
          { id: "all", label: "All" },
        ]}
      />
      <Card>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : rows.length === 0 ? (
          <Empty
            icon={FileText}
            title="No draft orders here"
            text="Draft orders let you quote a price, add custom items and a discount, then send the customer a link to pay."
            action={
              <button type="button" className="emptyStateAction" onClick={() => setEditing(blankDraft())}>
                <Plus size={14} /> Create draft order
              </button>
            }
          />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Draft</th><th>Date</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} className="pcClickRow" onClick={() => setActions(d)}>
                    <td><b>#{d.draftNumber}</b></td>
                    <td>{fmtDate(d.createdAt)}</td>
                    <td>{d.customerName || <span className="pcMuted">—</span>}<br /><small className="pcMuted">{d.customerPhone}</small></td>
                    <td><Badge status={d.status} /></td>
                    <td>{money(d.totalMinor, d.currencyCode || currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && (
        <DraftEditor
          initial={editing}
          currency={currency}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            reload();
            setActions(saved);
          }}
        />
      )}
      {actions && !editing && (
        <DraftActions
          draft={actions}
          currency={currency}
          onClose={() => setActions(null)}
          onChanged={reload}
          onEdit={() => setEditing(toEditor(actions))}
        />
      )}
    </div>
  );
}
