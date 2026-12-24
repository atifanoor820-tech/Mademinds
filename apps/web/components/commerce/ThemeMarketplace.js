"use client";

import { useCallback, useState } from "react";
import { Share2, Trash2 } from "lucide-react";
import { MARKET_CATEGORIES, MARKET_CATEGORY, MARKET_THEMES, packageLook, packageValues } from "../../lib/marketplaceThemes";
import { api, Badge, Banners, Field, Modal, useAction, useApiResource } from "./commerceUi";
import ThemeSketch from "./ThemeSketch";

const STATUS = { pending: ["pending", "Being checked"], approved: ["approved", "In the marketplace"], rejected: ["rejected", "Not accepted"] };
const OWN = MARKET_THEMES.map((t) => ({ ...t, key: `mm:${t.id}`, authorName: "MadeMinds", look: packageLook(t.values) }));

function ShareDialog({ liveName, drafts, author, onClose, onShared }) {
  const [f, setF] = useState({ draftId: "", name: liveName.slice(0, 60), authorName: author.slice(0, 60), description: "", category: "fashion", rightsConfirmed: false });
  const { busy, error, run } = useAction(onShared);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  function submit(e) {
    e.preventDefault();
    run(() => api("marketplace/themes", { method: "POST", body: { ...f, draftId: f.draftId || null } }));
  }
  return (
    <Modal title="Share a theme" width={520} onClose={onClose}>
      <form className="stGithub" onSubmit={submit}>
        <Banners error={error} />
        <p className="stNote">Other stores can use your theme for free. MadeMinds looks at it first. Your menus, contact details, products, offers, typed reviews and own code are not shared.</p>
        <Field label="Theme">
          <select
            className="shopifySelect"
            value={f.draftId}
            onChange={(e) => set({ draftId: e.target.value, name: (drafts.find((d) => d.id === e.target.value)?.name || liveName).slice(0, 60) })}
          >
            <option value="">{liveName} (live)</option>
            {drafts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Name in the marketplace"><input className="shopifyInput" required minLength={2} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Made by"><input className="shopifyInput" required minLength={2} maxLength={60} value={f.authorName} onChange={(e) => set({ authorName: e.target.value })} /></Field>
        <Field label="Good for">
          <select className="shopifySelect" value={f.category} onChange={(e) => set({ category: e.target.value })}>
            {MARKET_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Description"><textarea className="shopifyInput" rows={2} required minLength={10} maxLength={300} value={f.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <label className="stCheck">
          <input type="checkbox" required checked={f.rightsConfirmed} onChange={(e) => set({ rightsConfirmed: e.target.checked })} />
          <span>I may share the pictures and texts in this theme, and other stores may use them.</span>
        </label>
        <button type="submit" className="stBtn stBtn--dark" disabled={busy}>{busy ? "Sending…" : "Send for checking"}</button>
      </form>
    </Modal>
  );
}

/** Online store → Themes: free themes from MadeMinds and other merchants. `onInstall(name, values)` saves one as an unpublished theme and says whether it worked. */
export default function ThemeMarketplace({ settings, storeName, liveName, drafts, busy, onInstall }) {
  const { data, error, reload } = useApiResource("marketplace/themes");
  const [category, setCategory] = useState("");
  const [sharing, setSharing] = useState(false);
  const { busy: working, error: failed, notice, run } = useAction(reload);
  const closeShare = useCallback(() => setSharing(false), []);
  const all = [...OWN, ...(data?.themes || []).map((t) => ({ ...t, key: t.id }))];
  const used = MARKET_CATEGORIES.filter((c) => all.some((t) => t.category === c.id));
  const shown = all.filter((t) => !category || t.category === category);
  const mine = data?.mine || [];

  const install = (t) =>
    run(async () => {
      const pack = t.values || (await api(`marketplace/themes/${t.id}`)).theme.values;
      if (await onInstall(t.name, packageValues(settings, pack))) await api("marketplace/installs", { method: "POST", body: { key: t.key } }).catch(() => {}); // only a count
    });
  function withdraw(t) {
    if (window.confirm(`Take "${t.name}" out of the marketplace? Stores that already use it keep their copy.`)) run(() => api(`marketplace/themes/${t.id}`, { method: "DELETE" }), "Removed.");
  }

  return (
    <section className="stBlock" aria-labelledby="st-market">
      <div className="stHead">
        <h3 id="st-market">Theme marketplace</h3>
        <button type="button" className="stBtn" onClick={() => setSharing(true)}><Share2 size={15} /> Share a theme</button>
      </div>
      <p className="stNote">Free themes from MadeMinds and other merchants. One opens as a new theme with your products. Customers see it after you publish.</p>
      <Banners error={error || failed} notice={notice} />
      <div className="stRow" role="group" aria-label="Kind of shop">
        {[{ id: "", label: "All" }, ...used].map((c) => (
          <button key={c.id} type="button" className={`stBtn ${category === c.id ? "stBtn--dark" : ""}`} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.label}</button>
        ))}
      </div>
      <div className="stGrid">
        {shown.map((t) => {
          const installs = data?.installs?.[t.key] || 0;
          return (
            <article key={t.key} className="stTheme">
              <ThemeSketch look={t.look} />
              <div className="stTheme__foot">
                <div className="stName">
                  <b>{t.name}</b>
                  <p>{MARKET_CATEGORY[t.category] || "Other"} · by {t.authorName}{installs > 0 && ` · used by ${installs} ${installs === 1 ? "store" : "stores"}`}</p>
                </div>
                <button type="button" className="stBtn" disabled={working || busy} onClick={() => install(t)} aria-label={`Use theme ${t.name}`}>Use theme</button>
              </div>
              <p className="stTheme__text">{t.description}</p>
            </article>
          );
        })}
      </div>
      {mine.length > 0 && (
        <>
          <h4>Themes you shared</h4>
          <ul className="stList">
            {mine.map((t) => {
              const [tone, label] = STATUS[t.status] || STATUS.pending;
              return (
                <li key={t.id}>
                  <div className="stName">
                    <b>{t.name}</b>
                    <p>{t.status === "rejected" ? t.reviewNote : `Used by ${data.installs[t.id] || 0} stores`}</p>
                  </div>
                  <Badge status={tone}>{label}</Badge>
                  <button type="button" className="stBtn stBtn--icon" disabled={working} aria-label={`Remove ${t.name}`} onClick={() => withdraw(t)}><Trash2 size={15} /></button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {sharing && <ShareDialog liveName={liveName} drafts={drafts} author={storeName} onClose={closeShare} onShared={() => { setSharing(false); reload(); }} />}
    </section>
  );
}
