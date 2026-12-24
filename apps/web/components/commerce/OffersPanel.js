"use client";

import { useState } from "react";
import { Boxes, Package, Plus, ShoppingCart, Trash2 } from "lucide-react";
import {
  api,
  Badge,
  Banners,
  Card,
  Empty,
  Field,
  fmtDate,
  isoToLocalInput,
  localInputToIso,
  Modal,
  money,
  PlanNote,
  ProductPicker,
  TableSkeleton,
  toMajor,
  toMinor,
  useAction,
  useApiResource,
  useCatalogProducts,
  usePlan,
} from "./commerceUi";

const KINDS = [
  { id: "bundle", label: "Bundle", text: "Fixed set of products, cheaper together. Shown on the product page.", icon: Package },
  { id: "mix_match", label: "Bundle builder", text: "Shoppers pick any few products from a list and save.", icon: Boxes },
  { id: "cart_upsell", label: "Cart offer", text: "A cheaper extra product, offered in the cart.", icon: ShoppingCart },
];
const kindLabel = (id) => KINDS.find((k) => k.id === id)?.label || id;

const blank = { kind: "bundle", title: "", subtitle: "", items: [], productIds: [], collectionId: "", pick: "3", offerProductIds: [], triggerProductIds: [], discountKind: "percentage", value: "10", isActive: true, startsAt: "", endsAt: "" };
const fromRow = (o) => ({
  ...blank,
  ...o,
  items: o.config.items || [],
  productIds: o.config.productIds || [],
  collectionId: o.config.collectionId || "",
  pick: String(o.config.pick || 3),
  offerProductIds: o.config.offerProductIds || [],
  triggerProductIds: o.config.triggerProductIds || [],
  value: o.discountKind === "percentage" ? String(o.discountValue) : toMajor(o.discountValue),
  startsAt: isoToLocalInput(o.startsAt),
  endsAt: isoToLocalInput(o.endsAt),
});

export function offerSaving(o, currency) {
  if (o.discountKind === "percentage") return `${o.discountValue}% off`;
  if (o.discountKind === "fixed") return `${money(o.discountValue, currency)} off`;
  if (o.discountKind === "fixed_price") return `for ${money(o.discountValue, currency)}`;
  return "no discount";
}

function OfferEditor({ initial, currency, products, onClose, onSaved }) {
  const [form, setForm] = useState(initial);
  const { data } = useApiResource("collections");
  const { busy, error, run } = useAction();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setItem = (i, patch) => set({ items: form.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) });
  const title = (id) => products.find((p) => p.id === id)?.title || "Deleted product";

  function save(e) {
    e.preventDefault();
    const body = {
      kind: form.kind,
      title: form.title,
      subtitle: form.subtitle,
      config: { items: form.items, productIds: form.productIds, collectionId: form.collectionId || null, pick: Number(form.pick), offerProductIds: form.offerProductIds, triggerProductIds: form.triggerProductIds },
      discountKind: form.discountKind,
      discountValue: form.discountKind === "percentage" ? Math.round(Number(form.value)) : form.discountKind === "none" ? 0 : toMinor(form.value),
      isActive: form.isActive,
      startsAt: localInputToIso(form.startsAt),
      endsAt: localInputToIso(form.endsAt),
    };
    run(async () => {
      await api(form.id ? `offers/${form.id}` : "offers", { method: form.id ? "PUT" : "POST", body });
      onSaved("Offer saved.");
    });
  }

  return (
    <Modal
      title={form.id ? `Edit ${kindLabel(form.kind).toLowerCase()}` : "New bundle or cart offer"}
      width={680}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="pcOfferForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save offer"}</button>
        </>
      }
    >
      <form id="pcOfferForm" className="pcForm" onSubmit={save}>
        <Banners error={error} />
        {!form.id && (
          <div className="pcKindGrid">
            {KINDS.map(({ id, label, text, icon: Icon }) => (
              <button key={id} type="button" className={`pcKind ${form.kind === id ? "isActive" : ""}`} aria-pressed={form.kind === id} onClick={() => set({ kind: id })}>
                <Icon size={16} />
                <strong>{label}</strong>
                <small>{text}</small>
              </button>
            ))}
          </div>
        )}
        <div className="pcGrid2">
          <Field label="Title shoppers see"><input className="shopifyInput" required maxLength={100} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder={form.kind === "mix_match" ? "Pick any 3 and save" : "Buy the set and save"} /></Field>
          <Field label="Small text (optional)"><input className="shopifyInput" maxLength={200} value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} /></Field>
        </div>

        {form.kind === "bundle" && (
          <div className="pcBox">
            <strong>Products in the bundle</strong>
            {form.items.map((it, i) => {
              const variants = products.find((p) => p.id === it.productId)?.variants || [];
              return (
                <div key={it.productId} className="pcLineRow">
                  <span className="pcGrow">{title(it.productId)}</span>
                  {variants.length > 1 && (
                    <select className="shopifySelect" aria-label={`Option of ${title(it.productId)}`} value={it.variantId || ""} onChange={(e) => setItem(i, { variantId: e.target.value || null })}>
                      <option value="">Any size or colour</option>
                      {variants.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
                    </select>
                  )}
                  <input className="shopifyInput" type="number" min="1" max="50" aria-label={`Quantity of ${title(it.productId)}`} value={it.quantity} onChange={(e) => setItem(i, { quantity: Number(e.target.value) })} />
                </div>
              );
            })}
            <ProductPicker
              products={products}
              max={20}
              selected={form.items.map((i) => i.productId)}
              onChange={(ids) => set({ items: ids.map((id) => form.items.find((i) => i.productId === id) || { productId: id, variantId: null, quantity: 1 }) })}
            />
          </div>
        )}
        {form.kind === "mix_match" && (
          <div className="pcBox">
            <strong>What shoppers can pick from</strong>
            <div className="pcGrid2">
              <Field label="How many they pick"><input className="shopifyInput" type="number" min="2" max="50" value={form.pick} onChange={(e) => set({ pick: e.target.value })} /></Field>
              <Field label="A whole collection (optional)">
                <select className="shopifySelect" value={form.collectionId} onChange={(e) => set({ collectionId: e.target.value })}>
                  <option value="">None</option>
                  {(data?.collections || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Field>
            </div>
            <ProductPicker products={products} max={200} selected={form.productIds} onChange={(productIds) => set({ productIds })} />
          </div>
        )}
        {form.kind === "cart_upsell" && (
          <div className="pcGrid2">
            <div className="pcBox">
              <strong>Product to offer</strong>
              <ProductPicker products={products} max={20} selected={form.offerProductIds} onChange={(offerProductIds) => set({ offerProductIds })} />
            </div>
            <div className="pcBox">
              <strong>Show it when the cart has</strong>
              <ProductPicker products={products} max={200} selected={form.triggerProductIds} onChange={(triggerProductIds) => set({ triggerProductIds })} />
              <small className="pcHint">Nothing selected = any product.</small>
            </div>
          </div>
        )}

        <div className="pcGrid2">
          <Field label="Discount">
            <select className="shopifySelect" value={form.discountKind} onChange={(e) => set({ discountKind: e.target.value })}>
              <option value="percentage">Percent off</option>
              <option value="fixed">Amount off</option>
              <option value="fixed_price">Fixed price for the {form.kind === "cart_upsell" ? "product" : "set"}</option>
              <option value="none">No discount, only suggest</option>
            </select>
          </Field>
          {form.discountKind !== "none" && (
            <Field label={form.discountKind === "percentage" ? "Percent" : `Amount (${currency || ""})`}>
              <input className="shopifyInput" type="number" min="0.01" step={form.discountKind === "percentage" ? "1" : "0.01"} required value={form.value} onChange={(e) => set({ value: e.target.value })} />
            </Field>
          )}
          <Field label="Starts (optional)"><input className="shopifyInput" type="datetime-local" value={form.startsAt} onChange={(e) => set({ startsAt: e.target.value })} /></Field>
          <Field label="Ends (optional)"><input className="shopifyInput" type="datetime-local" value={form.endsAt} onChange={(e) => set({ endsAt: e.target.value })} /></Field>
        </div>
        <label className="pcSwitch"><input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} /> Live on the store</label>
        <p className="pcHint">A product counts for one offer at a time. If an automatic discount saves the shopper more, that one is used instead.</p>
      </form>
    </Modal>
  );
}

export default function OffersPanel({ currency }) {
  const plan = usePlan();
  const { data, loading, error, reload } = useApiResource("offers");
  const { products } = useCatalogProducts();
  const [editing, setEditing] = useState(null);
  const action = useAction(reload);
  const offers = data?.offers || [];
  const now = new Date();
  const stateOf = (o) => (!o.isActive ? "paused" : o.startsAt && new Date(o.startsAt) > now ? "scheduled" : o.endsAt && new Date(o.endsAt) < now ? "expired" : "active");

  return (
    <>
      <PlanNote plan={plan} feature="bundles">Bundles and cart offers start on the Growth plan; the bundle builder is in Scale.</PlanNote>
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <Card
        title="Bundles and cart offers"
        subtitle="Raise the average order by selling products together. The discount is added in the cart by itself."
        actions={<button type="button" className="shopifyBtnPrimary" onClick={() => setEditing(blank)}><Plus size={14} /> New offer</button>}
      >
        {loading && !data ? (
          <TableSkeleton rows={3} cols={5} />
        ) : offers.length === 0 ? (
          <Empty icon={Package} title="No bundles yet" text="Start with a bundle of your best seller and something people often buy with it." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Offer</th><th>Type</th><th>Saving</th><th>Schedule</th><th>Status</th><th /></tr></thead>
              <tbody>
                {offers.map((o) => (
                  <tr key={o.id}>
                    <td><button type="button" className="pcLinkBtn" onClick={() => setEditing(fromRow(o))}><b>{o.title}</b></button></td>
                    <td>{kindLabel(o.kind)}</td>
                    <td className="pcMuted">{offerSaving(o, currency)}</td>
                    <td className="pcMuted">{o.startsAt ? fmtDate(o.startsAt) : "Now"} → {o.endsAt ? fmtDate(o.endsAt) : "no end"}</td>
                    <td><Badge status={stateOf(o)} /></td>
                    <td className="pcRight">
                      <button type="button" className="shopifyRowBtn" disabled={action.busy} onClick={() => action.run(() => api(`offers/${o.id}`, { method: "PUT", body: { ...o, isActive: !o.isActive } }))}>{o.isActive ? "Pause" : "Activate"}</button>
                      <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${o.title}`} disabled={action.busy} onClick={() => window.confirm(`Delete “${o.title}”?`) && action.run(() => api(`offers/${o.id}`, { method: "DELETE" }), "Offer deleted.")}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && (
        <OfferEditor
          initial={editing}
          currency={currency}
          products={products}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            action.run(async () => {}, m);
          }}
        />
      )}
    </>
  );
}
