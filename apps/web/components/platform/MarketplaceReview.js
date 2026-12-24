"use client";

import "../../app/store-start.css";
import { useState } from "react";
import { MARKET_CATEGORY } from "../../lib/marketplaceThemes";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { api, Banners, Card, Empty, fmtDate, TableSkeleton, useAction, useApiResource } from "../commerce/commerceUi";
import ThemeSketch from "../commerce/ThemeSketch";

const SETTINGS = /^(id|type|tone|source|headingFont|bodyFont|buttonShape|imagePosition|fit|align|heroTextAlignment|mode)$/;
/** Every text and picture of a theme, so the person checking it has seen all of it. */
function contents(value, key = "", out = { texts: [], images: [] }) {
  if (typeof value === "string") {
    if (/^(https:\/\/|\/(?!\/)|data:image)/.test(value)) out.images.push(value);
    else if (value.trim() && !SETTINGS.test(key) && !/^#[0-9a-f]{3,8}$/i.test(value)) out.texts.push(value);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) contents(v, Array.isArray(value) ? key : k, out);
  }
  return out;
}

function ThemeCard({ theme, busy, onReview }) {
  const [note, setNote] = useState("");
  const { texts, images } = contents(theme.values);
  return (
    <article className="stTheme">
      <ThemeSketch look={theme.look} />
      <div className="stTheme__foot">
        <div className="stName"><b>{theme.name}</b><p>{MARKET_CATEGORY[theme.category]} · by {theme.authorName} ({theme.storeName}) · {fmtDate(theme.createdAt)}</p></div>
      </div>
      <p className="stTheme__text">{theme.description}</p>
      <details className="stTheme__text">
        <summary>All texts ({texts.length}) and pictures ({images.length})</summary>
        <ul>{texts.map((t, i) => <li key={i} dir="auto">{t}</li>)}</ul>
        <div className="stRow">{images.map((src, i) => <img key={i} src={resolveRealAssetUrl(src)} alt="" loading="lazy" style={{ width: 110, height: 80, objectFit: "cover", borderRadius: 6 }} />)}</div>
      </details>
      <div className="stTheme__text" style={{ display: "grid", gap: 8 }}>
        <input className="shopifyInput" aria-label={`Reason for ${theme.name}`} placeholder="Reason, if you do not accept it" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="stRow">
          {theme.status !== "approved" && <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={() => onReview(theme, "approved", "")}>Accept</button>}
          {theme.status !== "rejected" && <button type="button" className="shopifyRowBtn danger" disabled={busy || !note.trim()} onClick={() => onReview(theme, "rejected", note)}>{theme.status === "approved" ? "Take it out" : "Do not accept"}</button>}
        </div>
      </div>
    </article>
  );
}

/** Platform console: themes merchants want to share. Nothing is public until someone accepts it here. */
export default function MarketplaceReview() {
  const [status, setStatus] = useState("pending");
  const { data, loading, error, reload } = useApiResource(`platform/marketplace-themes?status=${status}`);
  const { busy, error: failed, notice, run } = useAction(reload);
  const review = (t, next, note) => run(() => api(`platform/marketplace-themes/${t.id}`, { method: "PATCH", body: { status: next, note } }), next === "approved" ? `"${t.name}" is in the marketplace.` : `"${t.name}" is not in the marketplace. The merchant was told why.`);
  return (
    <Card
      title="Theme marketplace"
      subtitle="Look at the texts and pictures before you accept a theme."
      actions={
        <select className="shopifySelect" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">To check</option>
          <option value="approved">In the marketplace</option>
          <option value="rejected">Not accepted</option>
        </select>
      }
    >
      <Banners error={error || failed} notice={notice} />
      {loading && !data ? <TableSkeleton rows={3} cols={3} /> : data?.themes?.length ? <div className="stGrid">{data.themes.map((t) => <ThemeCard key={t.id} theme={t} busy={busy} onReview={review} />)}</div> : <Empty title="Nothing here" text={status === "pending" ? "Themes that merchants share show up here." : ""} />}
    </Card>
  );
}
