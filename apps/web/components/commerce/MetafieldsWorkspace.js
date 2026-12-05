"use client";

import { useEffect, useMemo, useState } from "react";
import { Braces, Pencil, Plus, Trash2 } from "lucide-react";
import {
  api,
  Badge,
  Banners,
  Card,
  Empty,
  Field,
  Modal,
  PageHeader,
  SubTabs,
  TableSkeleton,
  useApiResource,
  useCatalogProducts,
} from "./commerceUi";

const OWNER_LABELS = { product: "Products", variant: "Variants", collection: "Collections", customer: "Customers", order: "Orders" };
const TYPE_LABELS = {
  single_line_text: "Single line text",
  multi_line_text: "Multi-line text",
  number_integer: "Whole number",
  number_decimal: "Decimal number",
  boolean: "True / false",
  date: "Date",
  url: "URL",
  color: "Colour",
  json: "JSON",
  "list.single_line_text": "List of text (or dropdown)",
};

function toKey(v) {
  const k = String(v || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return /^[a-z]/.test(k) ? k : k ? `f_${k}` : "";
}

function DefinitionEditor({ initial, ownerType, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const isEdit = Boolean(initial.id);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const validations = {};
      if (f.min !== "") validations.min = Number(f.min);
      if (f.max !== "") validations.max = Number(f.max);
      if (f.maxLength !== "") validations.maxLength = Number(f.maxLength);
      const choices = f.choicesInput.split(",").map((c) => c.trim()).filter(Boolean);
      if (choices.length) validations.choices = choices;
      const body = isEdit
        ? { name: f.name, description: f.description, validations, visibleInStorefront: f.visibleInStorefront, pinned: f.pinned }
        : { ownerType, namespace: f.namespace || "custom", key: f.key || toKey(f.name), name: f.name, description: f.description, valueType: f.valueType, validations, visibleInStorefront: f.visibleInStorefront, pinned: f.pinned };
      await api(isEdit ? `metafields/definitions/${initial.id}` : "metafields/definitions", { method: isEdit ? "PATCH" : "POST", body });
      onSaved(isEdit ? "Field updated." : "Custom field added.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const numeric = f.valueType === "number_integer" || f.valueType === "number_decimal";
  const texty = f.valueType === "single_line_text" || f.valueType === "multi_line_text" || f.valueType === "list.single_line_text";
  return (
    <Modal
      title={isEdit ? `Edit “${initial.name}”` : `Add custom field to ${OWNER_LABELS[ownerType].toLowerCase()}`}
      onClose={onClose}
      width={600}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="mfForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </>
      }
    >
      <form id="mfForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <div className="pcGrid2">
          <Field label="Name *"><input className="shopifyInput" required value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Fabric" /></Field>
          <Field label="Type">
            <select className="shopifySelect" value={f.valueType} disabled={isEdit} onChange={(e) => set({ valueType: e.target.value })}>
              {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Namespace" hint={isEdit ? "Can't change after creation" : "Groups related fields"}><input className="shopifyInput" disabled={isEdit} value={f.namespace} onChange={(e) => set({ namespace: toKey(e.target.value) })} /></Field>
          <Field label="Key" hint={`Used by themes and the API: ${f.namespace || "custom"}.${f.key || toKey(f.name) || "key"}`}><input className="shopifyInput" disabled={isEdit} value={f.key} placeholder={toKey(f.name)} onChange={(e) => set({ key: toKey(e.target.value) })} /></Field>
          <Field label="Description" span={2}><input className="shopifyInput" value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Main fabric shown on the product page" /></Field>
        </div>
        {(numeric || texty) && (
          <div className="pcBox">
            <strong>Validation</strong>
            <div className="pcGrid3">
              {numeric && <Field label="Minimum"><input className="shopifyInput" type="number" value={f.min} onChange={(e) => set({ min: e.target.value })} /></Field>}
              {numeric && <Field label="Maximum"><input className="shopifyInput" type="number" value={f.max} onChange={(e) => set({ max: e.target.value })} /></Field>}
              {texty && <Field label="Max length"><input className="shopifyInput" type="number" min="1" value={f.maxLength} onChange={(e) => set({ maxLength: e.target.value })} /></Field>}
            </div>
            {texty && (
              <Field label="Allowed values (optional)" hint="Comma separated — turns the field into a dropdown, e.g. Lawn, Cotton, Khaddar">
                <input className="shopifyInput" value={f.choicesInput} onChange={(e) => set({ choicesInput: e.target.value })} />
              </Field>
            )}
          </div>
        )}
        <label className="pcCheck"><input type="checkbox" checked={f.visibleInStorefront} onChange={(e) => set({ visibleInStorefront: e.target.checked })} /> Show on the storefront (public API)</label>
        <label className="pcCheck"><input type="checkbox" checked={f.pinned} onChange={(e) => set({ pinned: e.target.checked })} /> Pin — show in the editor for every record</label>
      </form>
    </Modal>
  );
}

function ValueInput({ def, value, onChange }) {
  const choices = def.validations?.choices || [];
  const t = def.valueType;
  if (choices.length && t !== "list.single_line_text") {
    return (
      <select className="shopifySelect" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {choices.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    );
  }
  if (t === "boolean") {
    return (
      <select className="shopifySelect" value={value === true ? "true" : value === false ? "false" : ""} onChange={(e) => onChange(e.target.value === "" ? "" : e.target.value === "true")}>
        <option value="">—</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }
  if (t === "multi_line_text" || t === "json") {
    return <textarea className={`shopifyInput ${t === "json" ? "pcCode" : ""}`} rows={3} value={typeof value === "string" ? value : value == null ? "" : JSON.stringify(value, null, 2)} onChange={(e) => onChange(e.target.value)} />;
  }
  if (t === "list.single_line_text") {
    const list = Array.isArray(value) ? value.join(", ") : value ?? "";
    return <input className="shopifyInput" value={list} placeholder={choices.length ? `Any of: ${choices.join(", ")}` : "Comma separated"} onChange={(e) => onChange(e.target.value)} />;
  }
  if (t === "color") {
    return (
      <div className="pcInline">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value || "") ? value : "#000000"} onChange={(e) => onChange(e.target.value)} aria-label={`${def.name} colour`} />
        <input className="shopifyInput" value={value ?? ""} placeholder="#1a2b3c" onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  }
  const type = t === "number_integer" || t === "number_decimal" ? "number" : t === "date" ? "date" : t === "url" ? "url" : "text";
  return <input className="shopifyInput" type={type} step={t === "number_decimal" ? "any" : undefined} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
}

function ValuesEditor({ ownerType, definitions }) {
  const { products } = useCatalogProducts();
  const { data: colData } = useApiResource("collections", { skip: ownerType !== "collection" });
  const [ownerId, setOwnerId] = useState("");
  const [manualId, setManualId] = useState("");
  const [fields, setFields] = useState(null);
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const variantOptions = useMemo(() => products.flatMap((p) => p.variants.map((v) => ({ id: v.id, label: `${p.title} — ${v.title}` }))), [products]);
  const options =
    ownerType === "product"
      ? products.map((p) => ({ id: p.id, label: p.title }))
      : ownerType === "variant"
        ? variantOptions
        : ownerType === "collection"
          ? (colData?.collections || []).map((c) => ({ id: c.id, label: c.title }))
          : null;

  useEffect(() => {
    setOwnerId("");
    setFields(null);
  }, [ownerType]);

  useEffect(() => {
    if (!ownerId) return;
    let alive = true;
    setErr("");
    setNotice("");
    setFieldErrors({});
    api(`metafields/${ownerType}/${ownerId}`)
      .then((d) => {
        if (!alive) return;
        setFields(d.fields);
        setValues(Object.fromEntries(d.fields.map((x) => [`${x.definition.namespace}.${x.definition.key}`, x.value])));
      })
      .catch((e) => alive && (setErr(e.message), setFields(null)));
    return () => {
      alive = false;
    };
  }, [ownerId, ownerType]);

  async function save() {
    setBusy(true);
    setErr("");
    setFieldErrors({});
    try {
      const payload = {};
      for (const f of fields) {
        const k = `${f.definition.namespace}.${f.definition.key}`;
        let v = values[k];
        if (f.definition.valueType === "list.single_line_text" && typeof v === "string") v = v.split(",").map((x) => x.trim()).filter(Boolean);
        payload[k] = v ?? "";
      }
      await api(`metafields/${ownerType}/${ownerId}`, { method: "PUT", body: { values: payload } });
      setNotice("Custom fields saved.");
    } catch (e) {
      setErr(e.message);
      if (e.details && typeof e.details === "object" && !Array.isArray(e.details)) setFieldErrors(e.details);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Edit values" subtitle={`Fill in custom fields for a ${ownerType}. You can also do this from each record's own page.`}>
      <Banners error={err} notice={notice} />
      <div className="pcRowWrap pcBox">
        {options ? (
          <select className="shopifySelect" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} style={{ flex: 1, minWidth: 240 }} aria-label={`Choose ${ownerType}`}>
            <option value="">Choose a {ownerType}…</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        ) : (
          <>
            <input className="shopifyInput" value={manualId} onChange={(e) => setManualId(e.target.value.trim())} placeholder={`${ownerType} ID (copy it from the ${ownerType} page URL)`} style={{ flex: 1, minWidth: 260 }} />
            <button type="button" className="shopifyRowBtn" onClick={() => setOwnerId(manualId)} disabled={!manualId}>Load</button>
          </>
        )}
      </div>
      {definitions.length === 0 ? (
        <p className="pcMuted pcPad">Add a field definition first.</p>
      ) : fields ? (
        <div className="pcForm">
          <div className="pcGrid2">
            {fields.map((f) => {
              const k = `${f.definition.namespace}.${f.definition.key}`;
              return (
                <Field key={k} label={f.definition.name} hint={fieldErrors[k] || f.definition.description || k}>
                  <ValueInput def={f.definition} value={values[k]} onChange={(v) => setValues((x) => ({ ...x, [k]: v }))} />
                </Field>
              );
            })}
          </div>
          <div><button type="button" className="shopifyBtnPrimary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save values"}</button></div>
        </div>
      ) : null}
    </Card>
  );
}

export default function MetafieldsWorkspace() {
  const [ownerType, setOwnerType] = useState("product");
  const { data, loading, error, reload } = useApiResource("metafields/definitions");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  const all = data?.definitions || [];
  const defs = all.filter((d) => d.ownerType === ownerType);
  const blank = { name: "", namespace: "custom", key: "", description: "", valueType: "single_line_text", min: "", max: "", maxLength: "", choicesInput: "", visibleInStorefront: false, pinned: true };

  async function remove(d) {
    const msg = d.valuesCount ? `Delete “${d.name}” and its ${d.valuesCount} saved value(s)?` : `Delete “${d.name}”?`;
    if (!window.confirm(msg)) return;
    try {
      await api(`metafields/definitions/${d.id}`, { method: "DELETE" });
      setNotice("Field deleted.");
      reload();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <div className="wsScreenStack">
      <PageHeader title="Custom fields" subtitle="Store extra information (metafields) such as fabric, care instructions, fit or warranty on products, variants, collections, customers and orders.">
        <button type="button" className="shopifyBtnPrimary" onClick={() => setEditing(blank)}><Plus size={14} /> Add field</button>
      </PageHeader>
      <Banners error={error || err} notice={notice} onClear={() => setErr("")} />
      <SubTabs
        active={ownerType}
        onChange={setOwnerType}
        tabs={Object.entries(OWNER_LABELS).map(([id, label]) => ({ id, label: `${label} (${all.filter((d) => d.ownerType === id).length})` }))}
      />
      <Card title="Field definitions">
        {loading && !data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : defs.length === 0 ? (
          <Empty
            icon={Braces}
            title={`No custom fields for ${OWNER_LABELS[ownerType].toLowerCase()} yet`}
            text="Example: add “Fabric” and “Care instructions” to products, then fill them in for each product."
            action={
              <button type="button" className="emptyStateAction" onClick={() => setEditing(blank)}>
                <Plus size={14} /> Add field
              </button>
            }
          />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Name</th><th>Key</th><th>Type</th><th>Used</th><th>Storefront</th><th /></tr></thead>
              <tbody>
                {defs.map((d) => (
                  <tr key={d.id}>
                    <td><b>{d.name}</b>{d.description && <><br /><small className="pcMuted">{d.description}</small></>}</td>
                    <td><code className="pcSmall">{d.namespace}.{d.key}</code></td>
                    <td>{TYPE_LABELS[d.valueType] || d.valueType}{d.validations?.choices?.length ? <small className="pcMuted"> · {d.validations.choices.length} choices</small> : null}</td>
                    <td>{d.valuesCount}</td>
                    <td><Badge status={d.visibleInStorefront ? "active" : "draft"}>{d.visibleInStorefront ? "Visible" : "Hidden"}</Badge></td>
                    <td className="pcRight">
                      <button
                        type="button"
                        className="shopifyRowBtn"
                        aria-label={`Edit ${d.name}`}
                        onClick={() =>
                          setEditing({
                            ...blank,
                            ...d,
                            min: d.validations?.min ?? "",
                            max: d.validations?.max ?? "",
                            maxLength: d.validations?.maxLength ?? "",
                            choicesInput: (d.validations?.choices || []).join(", "),
                          })
                        }
                      >
                        <Pencil size={13} />
                      </button>
                      <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${d.name}`} onClick={() => remove(d)}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <ValuesEditor ownerType={ownerType} definitions={defs} />
      {editing && (
        <DefinitionEditor
          initial={editing}
          ownerType={ownerType}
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
