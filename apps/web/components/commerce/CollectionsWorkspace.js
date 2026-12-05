"use client";

import { useEffect, useMemo, useState } from "react";
import { Layers, Plus, RefreshCw, Sparkles, Trash2, Wand2 } from "lucide-react";
import {
  api,
  Badge,
  Banners,
  Card,
  Empty,
  Field,
  Modal,
  PageHeader,
  ProductPicker,
  TableSkeleton,
  useApiResource,
  useCatalogProducts,
  useStoreInfo,
} from "./commerceUi";

const FIELDS = [
  { id: "title", label: "Product title", kind: "text" },
  { id: "tag", label: "Product tag", kind: "text" },
  { id: "brand", label: "Brand / vendor", kind: "text" },
  { id: "category", label: "Category", kind: "text" },
  { id: "product_type", label: "Product type", kind: "text" },
  { id: "price", label: "Price", kind: "number" },
  { id: "compare_at_price", label: "Compare-at price", kind: "number" },
  { id: "inventory_stock", label: "Inventory stock", kind: "number" },
  { id: "is_new", label: "Marked as new", kind: "bool" },
  { id: "is_bestseller", label: "Marked as bestseller", kind: "bool" },
];
const TEXT_OPS = [
  ["equals", "is equal to"],
  ["not_equals", "is not equal to"],
  ["contains", "contains"],
  ["not_contains", "does not contain"],
  ["starts_with", "starts with"],
  ["ends_with", "ends with"],
];
const NUM_OPS = [
  ["equals", "is equal to"],
  ["not_equals", "is not equal to"],
  ["greater_than", "is greater than"],
  ["less_than", "is less than"],
];
const SORTS = [
  ["manual", "Manually"],
  ["best_selling", "Best selling"],
  ["newest", "Newest"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["title_asc", "Title: A–Z"],
  ["title_desc", "Title: Z–A"],
];

const blank = () => ({
  title: "",
  handle: "",
  description: "",
  imageUrl: "",
  collectionType: "manual",
  matchType: "all",
  rules: [{ field: "tag", operator: "equals", value: "" }],
  sortOrder: "best_selling",
  status: "active",
  seoTitle: "",
  seoDescription: "",
  productIds: [],
});

function RuleRow({ rule, onChange, onRemove }) {
  const f = FIELDS.find((x) => x.id === rule.field) || FIELDS[0];
  const ops = f.kind === "number" ? NUM_OPS : f.kind === "bool" ? [["equals", "is"]] : TEXT_OPS;
  return (
    <div className="pcRuleRow">
      <select
        className="shopifySelect"
        value={rule.field}
        onChange={(e) => {
          const nf = FIELDS.find((x) => x.id === e.target.value);
          onChange({ field: nf.id, operator: nf.kind === "number" ? "greater_than" : "equals", value: nf.kind === "bool" ? "true" : "" });
        }}
      >
        {FIELDS.map((x) => (
          <option key={x.id} value={x.id}>{x.label}</option>
        ))}
      </select>
      <select className="shopifySelect" value={rule.operator} onChange={(e) => onChange({ ...rule, operator: e.target.value })}>
        {ops.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      {f.kind === "bool" ? (
        <select className="shopifySelect" value={rule.value} onChange={(e) => onChange({ ...rule, value: e.target.value })}>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      ) : (
        <input
          className="shopifyInput"
          type={f.kind === "number" ? "number" : "text"}
          value={rule.value}
          placeholder={f.kind === "number" ? "e.g. 2500" : "Value"}
          onChange={(e) => onChange({ ...rule, value: e.target.value })}
        />
      )}
      <button type="button" className="shopifyRowBtn danger" onClick={onRemove} aria-label="Remove condition">
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function CollectionEditor({ initial, onClose, onSaved, currency }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const { products } = useCatalogProducts();
  const isEdit = Boolean(initial.id);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  // Live preview of smart conditions
  useEffect(() => {
    if (form.collectionType !== "smart") return;
    const rules = form.rules.filter((r) => String(r.value).trim() !== "");
    if (!rules.length) {
      setPreview(null);
      return;
    }
    const t = setTimeout(() => {
      api("collections/preview-rules", { method: "POST", body: { matchType: form.matchType, rules } })
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 350);
    return () => clearTimeout(t);
  }, [form.collectionType, form.matchType, form.rules]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        title: form.title,
        handle: form.handle || undefined,
        description: form.description,
        imageUrl: form.imageUrl,
        collectionType: form.collectionType,
        matchType: form.matchType,
        rules: form.collectionType === "smart" ? form.rules.filter((r) => String(r.value).trim() !== "") : [],
        sortOrder: form.sortOrder,
        status: form.status,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        ...(form.collectionType === "manual" ? { productIds: form.productIds } : {}),
      };
      await api(isEdit ? `collections/${initial.id}` : "collections", { method: isEdit ? "PATCH" : "POST", body });
      onSaved(isEdit ? "Collection updated." : "Collection created.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit “${initial.title}”` : "Create collection"}
      onClose={onClose}
      width={760}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="collectionForm" className="shopifyBtnPrimary" disabled={busy || !form.title.trim()}>
            {busy ? "Saving…" : "Save collection"}
          </button>
        </>
      }
    >
      <form id="collectionForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <div className="pcGrid2">
          <Field label="Title *">
            <input className="shopifyInput" required value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Summer Lawn 2026" />
          </Field>
          <Field label="URL handle" hint="Leave blank to generate from the title.">
            <input className="shopifyInput" value={form.handle} onChange={(e) => set({ handle: e.target.value })} placeholder="summer-lawn-2026" />
          </Field>
        </div>
        <Field label="Description">
          <textarea className="shopifyInput" rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <div className="pcGrid2">
          <Field label="Image URL">
            <input className="shopifyInput" value={form.imageUrl} onChange={(e) => set({ imageUrl: e.target.value })} placeholder="https://…" />
          </Field>
          <Field label="Status">
            <select className="shopifySelect" value={form.status} onChange={(e) => set({ status: e.target.value })}>
              <option value="active">Active (visible on store)</option>
              <option value="draft">Draft (hidden)</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
        </div>

        <div className="pcSegmented" role="radiogroup" aria-label="Collection type">
          {[
            ["manual", "Manual", "Pick products one by one."],
            ["smart", "Automated (smart)", "Products are added automatically when they match conditions."],
          ].map(([v, l, d]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={form.collectionType === v}
              className={form.collectionType === v ? "isActive" : ""}
              onClick={() => set({ collectionType: v })}
            >
              <strong>{l}</strong>
              <small>{d}</small>
            </button>
          ))}
        </div>

        {form.collectionType === "smart" ? (
          <div className="pcBox">
            <div className="pcRowBetween">
              <strong>Conditions</strong>
              <span className="pcInline">
                Products must match
                <select className="shopifySelect" value={form.matchType} onChange={(e) => set({ matchType: e.target.value })} style={{ width: "auto" }}>
                  <option value="all">all conditions</option>
                  <option value="any">any condition</option>
                </select>
              </span>
            </div>
            {form.rules.map((r, i) => (
              <RuleRow
                key={i}
                rule={r}
                onChange={(nr) => set({ rules: form.rules.map((x, j) => (j === i ? nr : x)) })}
                onRemove={() => set({ rules: form.rules.filter((_, j) => j !== i) })}
              />
            ))}
            <button type="button" className="shopifyRowBtn" onClick={() => set({ rules: [...form.rules, { field: "tag", operator: "equals", value: "" }] })}>
              <Plus size={13} /> Add another condition
            </button>
            {preview && (
              <div className="pcPreview">
                <Wand2 size={14} /> <strong>{preview.count}</strong> product{preview.count === 1 ? "" : "s"} match right now
                {preview.products?.length > 0 && (
                  <span className="pcMuted"> — {preview.products.slice(0, 4).map((p) => p.title).join(", ")}{preview.count > 4 ? "…" : ""}</span>
                )}
              </div>
            )}
            <small className="pcHint">Prices are in {currency || "store currency"}. New and edited products join or leave automatically.</small>
          </div>
        ) : (
          <div className="pcBox">
            <strong>Products</strong>
            <ProductPicker products={products} selected={form.productIds} onChange={(ids) => set({ productIds: ids })} />
          </div>
        )}

        <div className="pcGrid2">
          <Field label="Sort products">
            <select className="shopifySelect" value={form.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })}>
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </Field>
          <div />
        </div>
        <details className="pcDetails">
          <summary>Search engine listing (SEO)</summary>
          <div className="pcGrid2">
            <Field label="Page title" hint={`${(form.seoTitle || form.title).length}/70 characters`}>
              <input className="shopifyInput" value={form.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder={form.title} />
            </Field>
            <Field label="Meta description" hint={`${form.seoDescription.length}/160 characters`}>
              <textarea className="shopifyInput" rows={2} value={form.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} />
            </Field>
          </div>
        </details>
      </form>
    </Modal>
  );
}

export default function CollectionsWorkspace() {
  const info = useStoreInfo();
  const { data, loading, error, reload } = useApiResource("collections");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [q, setQ] = useState("");
  const collections = useMemo(
    () => (data?.collections || []).filter((c) => c.title.toLowerCase().includes(q.toLowerCase())),
    [data, q],
  );

  async function openEdit(c) {
    if (c.collectionType === "smart") {
      setEditing({ ...blank(), ...c, rules: c.rules?.length ? c.rules : blank().rules, productIds: [] });
      return;
    }
    try {
      const d = await api(`collections/${c.id}`);
      setEditing({ ...blank(), ...c, rules: blank().rules, productIds: (d.products || []).map((p) => p.id) });
    } catch (e) {
      setActionError(e.message);
    }
  }

  async function remove(c) {
    if (!window.confirm(`Delete the collection “${c.title}”? Products themselves are not deleted.`)) return;
    try {
      await api(`collections/${c.id}`, { method: "DELETE" });
      setNotice("Collection deleted.");
      reload();
    } catch (e) {
      setActionError(e.message);
    }
  }

  return (
    <div className="wsScreenStack">
      <PageHeader title="Collections" subtitle="Group products for your store menus, landing pages and discounts — manually or automatically with conditions.">
        <button type="button" className="shopifyRowBtn" onClick={reload}>
          <RefreshCw size={14} /> Refresh
        </button>
        <button type="button" className="shopifyBtnPrimary" onClick={() => setEditing(blank())}>
          <Plus size={14} /> Create collection
        </button>
      </PageHeader>
      <Banners error={error || actionError} notice={notice} onClear={() => setActionError("")} />

      <Card>
        <div className="pcToolbar">
          <input className="shopifyInput" placeholder="Search collections" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
        </div>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : collections.length === 0 ? (
          <Empty
            icon={Layers}
            title={q ? "No collections match" : "Create your first collection"}
            text="Collections like “New Arrivals”, “Eid Edit” or “Under Rs 3,000” help shoppers find products and power automatic discounts."
            action={
              q ? (
                <button type="button" className="emptyStateAction" onClick={() => setQ("")}>Clear search</button>
              ) : (
                <button type="button" className="emptyStateAction" onClick={() => setEditing(blank())}><Plus size={14} /> Create collection</button>
              )
            }
          />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead>
                <tr>
                  <th>Collection</th>
                  <th>Type</th>
                  <th>Products</th>
                  <th>Sort</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {collections.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <button type="button" className="pcLinkBtn" onClick={() => openEdit(c)}>
                        {c.imageUrl ? <img src={c.imageUrl} alt="" className="pcThumb" /> : <span className="pcThumbPh" />}
                        <span>
                          <b>{c.title}</b>
                          <small className="pcMuted">/collections/{c.handle}</small>
                        </span>
                      </button>
                    </td>
                    <td>
                      {c.collectionType === "smart" ? (
                        <span className="pcChip"><Sparkles size={12} /> Smart · {c.rules?.length || 0} condition{c.rules?.length === 1 ? "" : "s"}</span>
                      ) : (
                        <span className="pcChip">Manual</span>
                      )}
                    </td>
                    <td>{c.productsCount}</td>
                    <td className="pcMuted">{(SORTS.find(([v]) => v === c.sortOrder) || [, c.sortOrder])[1]}</td>
                    <td><Badge status={c.status} /></td>
                    <td className="pcRight">
                      <button type="button" className="shopifyRowBtn" onClick={() => openEdit(c)}>Edit</button>
                      <button type="button" className="shopifyRowBtn danger" onClick={() => remove(c)} aria-label={`Delete ${c.title}`}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {info && (
        <p className="pcMuted pcSmall">
          Storefront API: <code>/api/v1/public/store/{info.publicSlug}/collections</code>
        </p>
      )}

      {editing && (
        <CollectionEditor
          initial={editing}
          currency={info?.currencyCode}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            setEditing(null);
            setNotice(msg);
            reload();
          }}
        />
      )}
    </div>
  );
}
