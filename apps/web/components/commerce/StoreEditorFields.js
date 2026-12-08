"use client";

import { useId, useRef, useState } from "react";
import { ArrowUp, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { uploadBrandImage } from "../../lib/brandUpload";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";

export function TextField({ label, value, onChange, long, placeholder, hint, type = "text", dir = "auto", ...rest }) {
  const props = { className: "seInput", value: value ?? "", placeholder, dir, onChange: (e) => onChange(e.target.value), ...rest };
  return (
    <label className="seField">
      <span>{label}</span>
      {long ? <textarea rows={3} {...props} /> : <input type={type} {...props} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function SelectField({ label, value, onChange, options }) {
  return (
    <label className="seField">
      <span>{label}</span>
      <select className="seInput" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toggle({ label, checked, onChange }) {
  return (
    <label className="seToggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Link input with suggestions. `pages`: the store's own pages and collections as { href, title }. */
export function LinkField({ label, value, onChange, pages = [] }) {
  const id = useId();
  return (
    <>
      <TextField label={label} value={value} onChange={onChange} list={id} dir="ltr" placeholder="products, pages/about-us or https://…" />
      <datalist id={id}>
        <option value="products">All products page</option>
        <option value="#catalog">Products on the home page</option>
        <option value="blog">Blog</option>
        <option value="cart">Cart</option>
        <option value="/track">Track order</option>
        <option value="/returns">Returns</option>
        {pages.map((p) => (
          <option key={p.href} value={p.href}>
            {p.title}
          </option>
        ))}
      </datalist>
    </>
  );
}

export function ImageField({ label, value, onChange }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const url = resolveRealAssetUrl(value);

  async function pick(file) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      onChange(await uploadBrandImage(file));
    } catch (e) {
      setError(e.message || "Image upload failed.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="seField">
      <span>{label}</span>
      <div className="seImage">
        <button type="button" className="seImage__pick" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label={`Upload: ${label}`}>
          {url ? <img src={url} alt="" /> : uploading ? <Loader2 size={18} className="spinIcon" /> : <ImagePlus size={18} />}
        </button>
        <div className="seImage__side">
          <input className="seInput" dir="ltr" value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder="Upload or paste a link" aria-label={`${label} link`} />
          <div className="seRow">
            <button type="button" className="seBtn" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? "Uploading…" : url ? "Replace" : "Upload"}
            </button>
            {value && (
              <button type="button" className="seBtn" onClick={() => onChange("")}>
                <X size={13} /> Remove
              </button>
            )}
          </div>
        </div>
        <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {error && <small className="seError">{error}</small>}
    </div>
  );
}

export function ColourField({ label, value, onChange }) {
  return (
    <label className="seColour">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
      <span>{label}</span>
      <code>{value}</code>
    </label>
  );
}

/** ISO time <-> the merchant's local time in a date input. */
const toLocal = (iso) => {
  const t = Date.parse(iso || "");
  return t ? new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
};

/** Field of a component, as described in storeSections.js. */
export function SectionField({ field: f, value, onChange, pages, collections = [] }) {
  const props = { label: f.label, value: value ?? "", onChange };
  if (f.kind === "image") return <ImageField {...props} />;
  if (f.kind === "link") return <LinkField {...props} pages={pages} />;
  if (f.kind === "toggle") return <Toggle label={f.label} checked={Boolean(value)} onChange={onChange} />;
  if (f.kind === "choice") return <SelectField {...props} value={String(value ?? f.options[0].id)} options={f.options} />;
  if (f.kind === "datetime") return <TextField {...props} type="datetime-local" dir="ltr" value={toLocal(value)} onChange={(v) => onChange(v ? new Date(v).toISOString() : "")} />;
  if (f.kind === "products")
    return <SelectField {...props} options={[{ id: "newest", label: "Newest" }, { id: "sale", label: "On sale" }, ...collections.map((c) => ({ id: `collection:${c.handle}`, label: `Collection: ${c.title}` }))]} />;
  if (f.kind === "number")
    return <SelectField {...props} onChange={(v) => onChange(Number(v))} options={[...new Set([4, 8, 12, 16, 24, Number(value) || 8])].sort((x, y) => x - y).map((n) => ({ id: n, label: String(n) }))} />;
  return <TextField {...props} long={f.kind === "long"} hint={f.hint} {...(f.dir ? { dir: f.dir } : {})} {...(f.rows ? { rows: f.rows } : {})} />;
}

/** Repeating rows of a component: slides, questions, reviews… */
export function ItemsField({ config, items, onChange, pages }) {
  const set = (i, patch) => onChange(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  const swap = (i) => onChange(items.map((it, k) => (k === i ? items[i - 1] : k === i - 1 ? items[i] : it)));
  return (
    <div className="seItems">
      {items.map((it, i) => (
        <div key={i} className="seItem">
          <div className="seItem__head">
            <b>
              {config.label} {i + 1}
            </b>
            {i > 0 && (
              <button type="button" className="seIcon" onClick={() => swap(i)} aria-label={`Move ${config.label} ${i + 1} up`}>
                <ArrowUp size={14} />
              </button>
            )}
            <button type="button" className="seIcon" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label={`Remove ${config.label} ${i + 1}`}>
              <Trash2 size={14} />
            </button>
          </div>
          {config.fields.map((f) => (
            <SectionField key={f.key} field={f} value={it?.[f.key]} onChange={(v) => set(i, { [f.key]: v })} pages={pages} />
          ))}
        </div>
      ))}
      {items.length < 24 && (
        <button type="button" className="seBtn" onClick={() => onChange([...items, Object.fromEntries(config.fields.map((f) => [f.key, ""]))])}>
          <Plus size={14} /> Add {config.label.toLowerCase()}
        </button>
      )}
    </div>
  );
}

export function LinksField({ title, hint, links, onChange, pages }) {
  const set = (i, patch) => onChange(links.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  return (
    <div className="seItems">
      <h4>{title}</h4>
      <p className="seHint">{hint}</p>
      {links.map((l, i) => (
        <div key={i} className="seItem">
          <div className="seItem__head">
            <b>Link {i + 1}</b>
            <button type="button" className="seIcon" onClick={() => onChange(links.filter((_, k) => k !== i))} aria-label={`Remove link ${i + 1}`}>
              <Trash2 size={14} />
            </button>
          </div>
          <TextField label="Text" value={l.label} onChange={(v) => set(i, { label: v })} />
          <LinkField label="Goes to" value={l.href} onChange={(v) => set(i, { href: v })} pages={pages} />
        </div>
      ))}
      {links.length < 12 && (
        <button type="button" className="seBtn" onClick={() => onChange([...links, { label: "", href: "" }])}>
          <Plus size={14} /> Add link
        </button>
      )}
    </div>
  );
}
