"use client";

import { useState } from "react";
import { BadgePercent, FlaskConical, Package, Plus, Tag, Trash2, Truck, Zap } from "lucide-react";
import OffersPanel from "./OffersPanel";
import OfferTestsPanel from "./OfferTestsPanel";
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
  PageHeader,
  ProductPicker,
  SubTabs,
  TableSkeleton,
  toMajor,
  toMinor,
  useApiResource,
  useCatalogProducts,
  useStoreInfo,
} from "./commerceUi";

const KINDS = [
  { id: "percentage", label: "Percentage off", icon: BadgePercent, help: "e.g. 15% off everything in a collection" },
  { id: "fixed", label: "Amount off", icon: Tag, help: "e.g. Rs 500 off orders over Rs 5,000" },
  { id: "buy_x_get_y", label: "Buy X get Y", icon: Zap, help: "e.g. Buy 2, get 1 free (cheapest item)" },
  { id: "free_shipping", label: "Free shipping", icon: Truck, help: "e.g. Free delivery over Rs 3,000" },
];

function describe(d, currency) {
  const scope = d.appliesTo === "all" ? "all products" : `${(d.targetIds || []).length} ${d.appliesTo}`;
  const min = [
    Number(d.minSubtotalMinor) > 0 ? `orders over ${money(d.minSubtotalMinor, currency)}` : "",
    Number(d.minQuantity) > 0 ? `${d.minQuantity}+ items` : "",
  ].filter(Boolean).join(", ");
  let what = "";
  if (d.discountKind === "percentage") what = `${d.value}% off ${scope}`;
  else if (d.discountKind === "fixed") what = `${money(d.value, currency)} off ${scope}`;
  else if (d.discountKind === "free_shipping") what = "Free shipping";
  else what = `Buy ${d.buyQuantity}, get ${d.getQuantity} ${Number(d.getDiscountPercent) === 100 ? "free" : `${d.getDiscountPercent}% off`} (${scope})`;
  return min ? `${what} · ${min}` : what;
}

function DiscountEditor({ initial, currency, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { products } = useCatalogProducts();
  const { data: colData } = useApiResource("collections");
  const collections = colData?.collections || [];
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const isEdit = Boolean(initial.id);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        title: f.title,
        discountKind: f.discountKind,
        value: f.discountKind === "fixed" ? toMinor(f.valueInput) : f.discountKind === "percentage" ? Number(f.valueInput || 0) : 0,
        appliesTo: f.discountKind === "free_shipping" ? "all" : f.appliesTo,
        targetIds: f.appliesTo === "all" || f.discountKind === "free_shipping" ? [] : f.targetIds,
        minSubtotalMinor: toMinor(f.minSubtotal),
        minQuantity: Number(f.minQuantity || 0),
        buyQuantity: Number(f.buyQuantity || 0),
        getQuantity: Number(f.getQuantity || 0),
        getDiscountPercent: Number(f.getDiscountPercent || 100),
        maxUsesPerOrder: f.maxUsesPerOrder ? Number(f.maxUsesPerOrder) : null,
        combinesWithCoupons: f.combinesWithCoupons,
        isActive: f.isActive,
        startsAt: localInputToIso(f.startsAt),
        endsAt: localInputToIso(f.endsAt),
      };
      await api(isEdit ? `discounts/automatic/${initial.id}` : "discounts/automatic", { method: isEdit ? "PATCH" : "POST", body });
      onSaved(isEdit ? "Discount updated." : "Automatic discount created — it applies at checkout with no code.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={isEdit ? "Edit automatic discount" : "Create automatic discount"}
      onClose={onClose}
      width={720}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="discountForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save discount"}</button>
        </>
      }
    >
      <form id="discountForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <Field label="Title (shown to customers at checkout) *">
          <input className="shopifyInput" required value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Eid Sale — 20% off" />
        </Field>
        <div className="pcKindGrid">
          {KINDS.map((k) => {
            const Icon = k.icon;
            return (
              <button key={k.id} type="button" className={`pcKind ${f.discountKind === k.id ? "isActive" : ""}`} onClick={() => set({ discountKind: k.id })} aria-pressed={f.discountKind === k.id}>
                <Icon size={18} />
                <strong>{k.label}</strong>
                <small>{k.help}</small>
              </button>
            );
          })}
        </div>

        {f.discountKind === "percentage" && (
          <Field label="Percentage *">
            <input className="shopifyInput" type="number" min="1" max="100" required value={f.valueInput} onChange={(e) => set({ valueInput: e.target.value })} />
          </Field>
        )}
        {f.discountKind === "fixed" && (
          <Field label={`Amount off (${currency || "store currency"}) *`}>
            <input className="shopifyInput" type="number" min="1" step="0.01" required value={f.valueInput} onChange={(e) => set({ valueInput: e.target.value })} />
          </Field>
        )}
        {f.discountKind === "buy_x_get_y" && (
          <div className="pcGrid3">
            <Field label="Customer buys (qty) *">
              <input className="shopifyInput" type="number" min="1" required value={f.buyQuantity} onChange={(e) => set({ buyQuantity: e.target.value })} />
            </Field>
            <Field label="Customer gets (qty) *">
              <input className="shopifyInput" type="number" min="1" required value={f.getQuantity} onChange={(e) => set({ getQuantity: e.target.value })} />
            </Field>
            <Field label="At discount">
              <select className="shopifySelect" value={f.getDiscountPercent} onChange={(e) => set({ getDiscountPercent: e.target.value })}>
                <option value="100">Free</option>
                <option value="50">50% off</option>
                <option value="25">25% off</option>
              </select>
            </Field>
            <Field label="Max uses per order" hint="Blank = unlimited">
              <input className="shopifyInput" type="number" min="1" value={f.maxUsesPerOrder} onChange={(e) => set({ maxUsesPerOrder: e.target.value })} />
            </Field>
          </div>
        )}

        {f.discountKind !== "free_shipping" && (
          <div className="pcBox">
            <strong>Applies to</strong>
            <div className="pcRowWrap">
              {[["all", "All products"], ["collections", "Specific collections"], ["products", "Specific products"]].map(([v, l]) => (
                <label key={v} className="pcCheck">
                  <input type="radio" name="appliesTo" checked={f.appliesTo === v} onChange={() => set({ appliesTo: v, targetIds: [] })} /> {l}
                </label>
              ))}
            </div>
            {f.appliesTo === "products" && <ProductPicker products={products} selected={f.targetIds} onChange={(ids) => set({ targetIds: ids })} />}
            {f.appliesTo === "collections" && (
              <div className="pcPickerList">
                {collections.length === 0 && <div className="pcMuted" style={{ padding: 10 }}>No collections yet — create one under Products → Collections.</div>}
                {collections.map((c) => (
                  <label key={c.id} className="pcPickerRow">
                    <input
                      type="checkbox"
                      checked={f.targetIds.includes(c.id)}
                      onChange={(e) => set({ targetIds: e.target.checked ? [...f.targetIds, c.id] : f.targetIds.filter((x) => x !== c.id) })}
                    />
                    <span>{c.title} <small className="pcMuted">({c.productsCount} products)</small></span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="pcGrid2">
          <Field label={`Minimum purchase (${currency || "amount"})`} hint="Leave 0 for none">
            <input className="shopifyInput" type="number" min="0" step="0.01" value={f.minSubtotal} onChange={(e) => set({ minSubtotal: e.target.value })} />
          </Field>
          <Field label="Minimum quantity of items" hint="Leave 0 for none">
            <input className="shopifyInput" type="number" min="0" value={f.minQuantity} onChange={(e) => set({ minQuantity: e.target.value })} />
          </Field>
          <Field label="Starts">
            <input className="shopifyInput" type="datetime-local" value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
          </Field>
          <Field label="Ends (optional)">
            <input className="shopifyInput" type="datetime-local" value={f.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
          </Field>
        </div>
        <label className="pcCheck">
          <input type="checkbox" checked={f.combinesWithCoupons} onChange={(e) => set({ combinesWithCoupons: e.target.checked })} />
          Can be combined with discount codes (otherwise the customer gets whichever is bigger)
        </label>
        <label className="pcCheck">
          <input type="checkbox" checked={f.isActive} onChange={(e) => set({ isActive: e.target.checked })} /> Active
        </label>
        <p className="pcHint">When several automatic discounts qualify, the customer gets the single biggest one. Free shipping stacks on top.</p>
      </form>
    </Modal>
  );
}

function blankDiscount() {
  return {
    title: "",
    discountKind: "percentage",
    valueInput: "10",
    appliesTo: "all",
    targetIds: [],
    minSubtotal: "0",
    minQuantity: "0",
    buyQuantity: "2",
    getQuantity: "1",
    getDiscountPercent: "100",
    maxUsesPerOrder: "",
    combinesWithCoupons: true,
    isActive: true,
    startsAt: "",
    endsAt: "",
  };
}

function fromRow(d) {
  return {
    ...blankDiscount(),
    ...d,
    valueInput: d.discountKind === "fixed" ? toMajor(d.value) : String(d.value || ""),
    minSubtotal: toMajor(d.minSubtotalMinor),
    minQuantity: String(d.minQuantity || 0),
    buyQuantity: String(d.buyQuantity || 2),
    getQuantity: String(d.getQuantity || 1),
    getDiscountPercent: String(d.getDiscountPercent || 100),
    maxUsesPerOrder: d.maxUsesPerOrder ? String(d.maxUsesPerOrder) : "",
    startsAt: isoToLocalInput(d.startsAt),
    endsAt: isoToLocalInput(d.endsAt),
    targetIds: d.targetIds || [],
  };
}

function CouponsPanel({ currency }) {
  const { data, error, reload } = useApiResource("storefront/coupons");
  const [form, setForm] = useState({ code: "", discountType: "percentage", value: "10", minOrder: "0", usageLimit: "", expiresAt: "" });
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  async function create(e) {
    e.preventDefault();
    setErr("");
    try {
      await api("storefront/coupons", {
        method: "POST",
        body: {
          code: form.code,
          discountType: form.discountType,
          discountValue: form.discountType === "fixed" ? toMinor(form.value) : Number(form.value),
          minOrderMinor: toMinor(form.minOrder),
          usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
          expiresAt: localInputToIso(form.expiresAt),
        },
      });
      setNotice(`Code ${form.code.toUpperCase()} created.`);
      setForm({ ...form, code: "" });
      reload();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function toggle(c) {
    await api(`storefront/coupons/${c.id}`, { method: "PATCH", body: { isActive: !c.isActive } }).catch((e2) => setErr(e2.message));
    reload();
  }
  async function remove(c) {
    if (!window.confirm(`Delete code ${c.code}?`)) return;
    await api(`storefront/coupons/${c.id}`, { method: "DELETE" }).catch((e2) => setErr(e2.message));
    reload();
  }
  const coupons = data?.coupons || [];
  return (
    <Card title="Discount codes" subtitle="Codes customers type at checkout (e.g. WELCOME10). Automatic discounts don't need a code.">
      <Banners error={error || err} notice={notice} />
      <form onSubmit={create} className="pcGrid6 pcBox">
        <Field label="Code *"><input className="shopifyInput" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" /></Field>
        <Field label="Type">
          <select className="shopifySelect" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </Field>
        <Field label={form.discountType === "fixed" ? `Amount (${currency || ""})` : "Percent"}><input className="shopifyInput" type="number" min="1" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></Field>
        <Field label="Min. order"><input className="shopifyInput" type="number" min="0" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} /></Field>
        <Field label="Usage limit"><input className="shopifyInput" type="number" min="1" placeholder="Unlimited" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} /></Field>
        <Field label="Expires"><input className="shopifyInput" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></Field>
        <div><button type="submit" className="shopifyBtnPrimary"><Plus size={14} /> Create code</button></div>
      </form>
      {coupons.length > 0 && (
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Expires</th><th>Status</th><th /></tr></thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td><code>{c.code}</code></td>
                  <td>{c.discountType === "percentage" ? `${c.discountValue}%` : money(c.discountValue, currency)} {Number(c.minOrderMinor) > 0 && <small className="pcMuted">· min {money(c.minOrderMinor, currency)}</small>}</td>
                  <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</td>
                  <td>{c.expiresAt ? fmtDate(c.expiresAt) : "Never"}</td>
                  <td><Badge status={c.isActive ? "active" : "paused"} /></td>
                  <td className="pcRight">
                    <button type="button" className="shopifyRowBtn" onClick={() => toggle(c)}>{c.isActive ? "Pause" : "Activate"}</button>
                    <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${c.code}`} onClick={() => remove(c)}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function DiscountsWorkspace() {
  const info = useStoreInfo();
  const currency = info?.currencyCode;
  const [tab, setTab] = useState("automatic");
  const { data, loading, error, reload } = useApiResource("discounts/automatic");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const discounts = data?.discounts || [];

  async function toggle(d) {
    try {
      await api(`discounts/automatic/${d.id}`, { method: "PATCH", body: { isActive: !d.isActive } });
      reload();
    } catch (e) {
      setActionError(e.message);
    }
  }
  async function remove(d) {
    if (!window.confirm(`Delete “${d.title}”?`)) return;
    try {
      await api(`discounts/automatic/${d.id}`, { method: "DELETE" });
      setNotice("Discount deleted.");
      reload();
    } catch (e) {
      setActionError(e.message);
    }
  }

  return (
    <div className="wsScreenStack">
      <PageHeader title="Discounts" subtitle="Automatic discounts apply at checkout by themselves; discount codes are typed in by the customer.">
        {tab === "automatic" && (
          <button type="button" className="shopifyBtnPrimary" onClick={() => setEditing(blankDiscount())}>
            <Plus size={14} /> Create automatic discount
          </button>
        )}
      </PageHeader>
      <Banners error={error || actionError} notice={notice} onClear={() => setActionError("")} />
      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "automatic", label: `Automatic (${discounts.length})`, icon: Zap },
          { id: "codes", label: "Discount codes", icon: Tag },
          { id: "offers", label: "Bundles & cart offers", icon: Package },
          { id: "tests", label: "A/B tests", icon: FlaskConical },
        ]}
      />
      {tab === "codes" ? (
        <CouponsPanel currency={currency} />
      ) : tab === "offers" ? (
        <OffersPanel currency={currency} />
      ) : tab === "tests" ? (
        <OfferTestsPanel currency={currency} automatic={discounts} />
      ) : (
        <Card>
          {loading && !data ? (
            <TableSkeleton rows={4} cols={5} />
          ) : discounts.length === 0 ? (
            <Empty
              icon={Zap}
              title="No automatic discounts yet"
              text="Run Buy 2 Get 1, free shipping over a threshold, or collection-wide sales without asking customers for a code."
              action={<button type="button" className="emptyStateAction" onClick={() => setEditing(blankDiscount())}><Plus size={14} /> Create automatic discount</button>}
            />
          ) : (
            <div className="adminTableWrap">
              <table className="adminTable">
                <thead><tr><th>Title</th><th>Details</th><th>Schedule</th><th>Used</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {discounts.map((d) => (
                    <tr key={d.id}>
                      <td><button type="button" className="pcLinkBtn" onClick={() => setEditing(fromRow(d))}><b>{d.title}</b></button></td>
                      <td className="pcMuted">{describe(d, currency)}{!d.combinesWithCoupons && " · not combinable with codes"}</td>
                      <td className="pcMuted">{d.startsAt ? fmtDate(d.startsAt) : "Now"} → {d.endsAt ? fmtDate(d.endsAt) : "no end"}</td>
                      <td>{d.usedCount}</td>
                      <td><Badge status={d.state} /></td>
                      <td className="pcRight">
                        <button type="button" className="shopifyRowBtn" onClick={() => toggle(d)}>{d.isActive ? "Pause" : "Activate"}</button>
                        <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${d.title}`} onClick={() => remove(d)}><Trash2 size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
      {editing && (
        <DiscountEditor
          initial={editing}
          currency={currency}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            setNotice(m);
            reload();
          }}
        />
      )}
    </div>
  );
}
