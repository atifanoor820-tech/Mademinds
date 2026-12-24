"use client";

import { useState } from "react";
import { Plus, Tag, Trash2, Users } from "lucide-react";
import { api, Badge, Banners, Card, Empty, Field, Modal, money, PageHeader, PlanNote, ProductPicker, SubTabs, TableSkeleton, toMajor, toMinor, useAction, useApiResource, useCatalogProducts, usePlan, useStoreInfo } from "./commerceUi";

function GroupEditor({ group, onClose, onSaved }) {
  const [form, setForm] = useState({ name: group.name || "", description: group.description || "" });
  const { busy, error, run } = useAction();
  return (
    <Modal
      title={group.id ? "Edit group" : "New customer group"}
      onClose={onClose}
      footer={<button type="submit" form="pcGroupForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save group"}</button>}
    >
      <form
        id="pcGroupForm"
        className="pcForm"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api(group.id ? `wholesale/groups/${group.id}` : "wholesale/groups", { method: group.id ? "PUT" : "POST", body: form });
            onSaved("Group saved.");
          });
        }}
      >
        <Banners error={error} />
        <Field label="Name"><input className="shopifyInput" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Shop owners" /></Field>
        <Field label="Note for your team (optional)"><input className="shopifyInput" maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </form>
    </Modal>
  );
}

function MembersModal({ group, onClose, onChanged }) {
  const { data, reload } = useApiResource(`wholesale/groups/${group.id}/customers`);
  const [q, setQ] = useState("");
  const { data: found } = useApiResource(`customers?search=${encodeURIComponent(q)}`, { skip: q.trim().length < 2 });
  const action = useAction(() => {
    reload();
    onChanged();
  });
  const members = data?.customers || [];
  const change = (body) => action.run(() => api(`wholesale/groups/${group.id}/customers`, { method: "POST", body }));
  const results = q.trim().length < 2 ? [] : (found?.customers || []).filter((c) => !members.some((m) => m.id === c.id)).slice(0, 8);
  return (
    <Modal title={`Customers in ${group.name}`} width={620} onClose={onClose}>
      <Banners error={action.error} />
      <Field label="Add a customer"><input className="shopifyInput" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" /></Field>
      {results.map((c) => (
        <div key={c.id} className="pcLineRow">
          <span className="pcGrow">{c.fullName} <small className="pcMuted">{c.email || c.phone}</small></span>
          <button type="button" className="shopifyRowBtn" disabled={action.busy} onClick={() => change({ add: [c.id] })}><Plus size={13} /> Add</button>
        </div>
      ))}
      <div className="pcBox">
        <strong>{members.length} in this group</strong>
        {members.map((c) => (
          <div key={c.id} className="pcLineRow">
            <span className="pcGrow">
              {c.fullName} <small className="pcMuted">{c.email || c.phone}</small>
              {!c.hasAccount && <small className="pcMuted"> · no store account yet</small>}
            </span>
            <button type="button" className="shopifyRowBtn danger" disabled={action.busy} aria-label={`Remove ${c.fullName}`} onClick={() => change({ remove: [c.id] })}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <p className="pcHint">Wholesale prices show after the customer signs in to their account on your store, so everyone else keeps seeing your normal prices.</p>
    </Modal>
  );
}

function ListEditor({ list, groups, products, currency, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: list.name || "",
    groupId: list.groupId || groups[0]?.id || "",
    percentOff: String(list.percentOff || 0),
    minOrder: toMajor(list.minOrderMinor),
    isActive: list.isActive !== false,
    items: (list.items || []).map((i) => ({ productId: i.productId, variantId: i.variantId, minQuantity: String(i.minQuantity), price: toMajor(i.priceMinor) })),
  });
  const { busy, error, run } = useAction();
  const setItem = (i, patch) => setForm((f) => ({ ...f, items: f.items.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
  const productIds = [...new Set(form.items.map((i) => i.productId))];

  function save(e) {
    e.preventDefault();
    run(async () => {
      await api(list.id ? `wholesale/price-lists/${list.id}` : "wholesale/price-lists", {
        method: list.id ? "PUT" : "POST",
        body: {
          name: form.name,
          groupId: form.groupId,
          percentOff: Number(form.percentOff || 0),
          minOrderMinor: toMinor(form.minOrder),
          isActive: form.isActive,
          items: form.items.map((i) => ({ productId: i.productId, variantId: i.variantId || null, minQuantity: Number(i.minQuantity || 1), priceMinor: toMinor(i.price) })),
        },
      });
      onSaved("Price list saved.");
    });
  }
  return (
    <Modal
      title={list.id ? "Edit price list" : "New price list"}
      width={760}
      onClose={onClose}
      footer={<button type="submit" form="pcListForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save price list"}</button>}
    >
      <form id="pcListForm" className="pcForm" onSubmit={save}>
        <Banners error={error} />
        <div className="pcGrid2">
          <Field label="Name"><input className="shopifyInput" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Trade prices" /></Field>
          <Field label="For customers in">
            <select className="shopifySelect" required value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label="Percent off every product" hint="Used for products without their own price below."><input className="shopifyInput" type="number" min="0" max="95" step="0.5" value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} /></Field>
          <Field label={`Smallest order (${currency || ""})`} hint="Below this amount, normal prices apply."><input className="shopifyInput" type="number" min="0" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} /></Field>
        </div>
        <div className="pcBox">
          <strong>Fixed prices ({form.items.length})</strong>
          <small className="pcHint">Add the same product again with a higher quantity to give a lower price for bigger orders.</small>
          {form.items.map((it, i) => {
            const product = products.find((p) => p.id === it.productId);
            const variants = product?.variants || [];
            return (
              <div key={i} className="pcLineRow">
                <span className="pcGrow">{product?.title || "Product"} <small className="pcMuted">normally {money((product?.price || 0) * 100, currency)}</small></span>
                {variants.length > 1 && (
                  <select className="shopifySelect" aria-label="Option" value={it.variantId || ""} onChange={(e) => setItem(i, { variantId: e.target.value || null })}>
                    <option value="">All options</option>
                    {variants.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
                  </select>
                )}
                <span className="pcMuted pcSmall">from</span>
                <input className="shopifyInput" type="number" min="1" aria-label="Smallest quantity" value={it.minQuantity} onChange={(e) => setItem(i, { minQuantity: e.target.value })} />
                <span className="pcMuted pcSmall">pcs, each</span>
                <input className="shopifyInput" type="number" min="0.01" step="0.01" required aria-label="Price each" value={it.price} onChange={(e) => setItem(i, { price: e.target.value })} />
                <button type="button" className="shopifyRowBtn" onClick={() => setForm({ ...form, items: [...form.items.slice(0, i + 1), { ...it, minQuantity: String(Number(it.minQuantity || 1) * 10), price: "" }, ...form.items.slice(i + 1)] })}>+ step</button>
                <button type="button" className="shopifyRowBtn danger" aria-label="Remove price" onClick={() => setForm({ ...form, items: form.items.filter((_, k) => k !== i) })}><Trash2 size={13} /></button>
              </div>
            );
          })}
          <ProductPicker
            products={products}
            selected={productIds}
            onChange={(ids) =>
              setForm((f) => ({
                ...f,
                items: [...f.items.filter((i) => ids.includes(i.productId)), ...ids.filter((id) => !productIds.includes(id)).map((id) => ({ productId: id, variantId: null, minQuantity: "1", price: "" }))],
              }))
            }
          />
        </div>
        <label className="pcSwitch"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
      </form>
    </Modal>
  );
}

export default function WholesaleWorkspace() {
  const info = useStoreInfo();
  const plan = usePlan();
  const currency = info?.currencyCode;
  const { data, loading, error, reload } = useApiResource("wholesale");
  const { products } = useCatalogProducts();
  const [tab, setTab] = useState("groups");
  const [modal, setModal] = useState(null);
  const action = useAction(reload);
  const groups = data?.groups || [];
  const lists = data?.priceLists || [];
  const saved = (m) => {
    setModal(null);
    action.run(async () => {}, m);
  };
  const remove = (path, name) => window.confirm(`Delete “${name}”?`) && action.run(() => api(path, { method: "DELETE" }), "Deleted.");

  return (
    <div className="wsScreenStack">
      <PageHeader title="Wholesale" subtitle="Give shop owners and resellers their own prices. Everyone else keeps your normal prices.">
        {tab === "groups" ? (
          <button type="button" className="shopifyBtnPrimary" onClick={() => setModal({ type: "group", group: {} })}><Plus size={14} /> New group</button>
        ) : (
          <button type="button" className="shopifyBtnPrimary" disabled={!groups.length} onClick={() => setModal({ type: "list", list: {} })}><Plus size={14} /> New price list</button>
        )}
      </PageHeader>
      <PlanNote plan={plan} feature="maxPriceLists">Wholesale prices start on the Growth plan with one group and one price list; Scale has no limit.</PlanNote>
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <SubTabs active={tab} onChange={setTab} tabs={[{ id: "groups", label: `Customer groups (${groups.length})`, icon: Users }, { id: "lists", label: `Price lists (${lists.length})`, icon: Tag }]} />
      <Card>
        {loading && !data ? (
          <TableSkeleton rows={3} cols={4} />
        ) : tab === "groups" ? (
          groups.length === 0 ? (
            <Empty icon={Users} title="No groups yet" text="Make a group such as “Shop owners”, add customers to it, then give the group a price list." />
          ) : (
            <div className="adminTableWrap">
              <table className="adminTable">
                <thead><tr><th>Group</th><th>Customers</th><th>Price list</th><th /></tr></thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.id}>
                      <td><button type="button" className="pcLinkBtn" onClick={() => setModal({ type: "group", group: g })}><b>{g.name}</b></button><br /><small className="pcMuted">{g.description}</small></td>
                      <td>{g.customersCount}</td>
                      <td className="pcMuted">{lists.filter((l) => l.groupId === g.id).map((l) => l.name).join(", ") || "None, they pay normal prices"}</td>
                      <td className="pcRight">
                        <button type="button" className="shopifyRowBtn" onClick={() => setModal({ type: "members", group: g })}>Customers</button>
                        <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${g.name}`} onClick={() => remove(`wholesale/groups/${g.id}`, g.name)}><Trash2 size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : lists.length === 0 ? (
          <Empty icon={Tag} title="No price lists yet" text={groups.length ? "Take a percentage off everything, set fixed prices, or both." : "Create a customer group first."} />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Price list</th><th>Group</th><th>Prices</th><th>Smallest order</th><th>Status</th><th /></tr></thead>
              <tbody>
                {lists.map((l) => (
                  <tr key={l.id}>
                    <td><button type="button" className="pcLinkBtn" onClick={() => setModal({ type: "list", list: l })}><b>{l.name}</b></button></td>
                    <td>{groups.find((g) => g.id === l.groupId)?.name || "—"}</td>
                    <td className="pcMuted">{[l.percentOff > 0 && `${l.percentOff}% off`, l.items.length > 0 && `${l.items.length} fixed`].filter(Boolean).join(" + ") || "Normal prices"}</td>
                    <td>{Number(l.minOrderMinor) > 0 ? money(l.minOrderMinor, currency) : "None"}</td>
                    <td><Badge status={l.isActive ? "active" : "paused"} /></td>
                    <td className="pcRight"><button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${l.name}`} onClick={() => remove(`wholesale/price-lists/${l.id}`, l.name)}><Trash2 size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {modal?.type === "group" && <GroupEditor group={modal.group} onClose={() => setModal(null)} onSaved={saved} />}
      {modal?.type === "members" && <MembersModal group={modal.group} onClose={() => setModal(null)} onChanged={reload} />}
      {modal?.type === "list" && <ListEditor list={modal.list} groups={groups} products={products} currency={currency} onClose={() => setModal(null)} onSaved={saved} />}
    </div>
  );
}
