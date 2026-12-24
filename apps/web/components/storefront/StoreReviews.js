"use client";

import { useCallback, useEffect, useState } from "react";
import { Star, X } from "lucide-react";
import { t } from "../../lib/storeI18n";
import { sized } from "../../lib/storeImage";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const MAX_PHOTOS = 5;
const EMPTY = { rating: 0, title: "", body: "", authorName: "", orderNumber: "", phone: "" };

export function Stars({ value }) {
  return (
    <span className="sfStars" role="img" aria-label={t("{n} out of 5", { n: value })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} fill={value >= n - 0.25 ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

/** The API answers "body: Please write…" for a bad field; shoppers only need the sentence. */
const errorText = (json) => {
  const raw = typeof json?.error === "string" ? json.error : json?.error?.message || json?.message || "";
  return String(raw).replace(/(^|; )[a-zA-Z]+: /g, "$1") || t("Your review could not be sent. Please try again.");
};

function ReviewForm({ slug, productId, requirePurchase, photos, preview, onSent, onCancel }) {
  const [media, setMedia] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  async function addPhotos(e) {
    const files = [...e.target.files].slice(0, MAX_PHOTOS - media.length);
    e.target.value = "";
    if (preview || !files.length) return;
    setUploading(true);
    setError("");
    try {
      for (const file of files) {
        const body = new FormData();
        body.append("file", await compressImageForUpload(file));
        const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/review-photos`, { method: "POST", body });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(errorText(json));
        setMedia((m) => [...m, json.url].slice(0, MAX_PHOTOS));
      }
    } catch (err) {
      setError(err instanceof TypeError ? t("No connection. Please try again.") : err.message);
    }
    setUploading(false);
  }

  async function submit(e) {
    e.preventDefault();
    if (preview || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, productId, ...(media.length ? { mediaUrls: media } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) return onSent(json);
      setError(errorText(json));
    } catch {
      setError(t("No connection. Please try again."));
    }
    setBusy(false);
  }

  return (
    <form className="sfReviewForm" onSubmit={submit}>
      <fieldset className="sfRate">
        <legend>{t("Your rating")}</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} data-on={form.rating >= n ? "" : undefined}>
            <input type="radio" name="rating" value={n} required checked={form.rating === n} aria-label={`${t("{n} out of 5", { n })}, ${t(LABELS[n])}`} onChange={() => setForm({ ...form, rating: n })} />
            <Star size={28} fill={form.rating >= n ? "currentColor" : "none"} aria-hidden="true" />
          </label>
        ))}
        <span aria-hidden="true">{t(LABELS[form.rating])}</span>
      </fieldset>
      <label>
        {t("Your name")}
        <input {...field("authorName")} required minLength={2} maxLength={80} autoComplete="name" />
      </label>
      <label>
        {t("Title (optional)")}
        <input {...field("title")} maxLength={150} />
      </label>
      <label className="sfReviewForm__wide">
        {t("Your review")}
        <textarea {...field("body")} required minLength={3} maxLength={5000} rows={4} />
      </label>
      {photos && (
        <div className="sfReviewForm__wide">
          <p className="sfMuted">{t("Photos (optional, up to {n})", { n: MAX_PHOTOS })}</p>
          <div className="sfPhotos">
            {media.map((url) => (
              <button key={url} type="button" aria-label={t("Remove photo")} onClick={() => setMedia(media.filter((u) => u !== url))}>
                <img src={sized(url, 320)} alt="" />
                <X size={16} />
              </button>
            ))}
            {media.length < MAX_PHOTOS && (
              <label>
                {uploading ? t("Uploading…") : t("Add photo")}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={addPhotos} />
              </label>
            )}
          </div>
        </div>
      )}
      <p className="sfMuted sfReviewForm__wide">
        {requirePurchase ? t("Only buyers can review this product. Enter your order details.") : t("Bought it here? Add your order details to get the “Verified purchase” label.")} {t("They are not shown to anyone.")}
      </p>
      <label>
        {requirePurchase ? t("Order number") : t("Order number (optional)")}
        <input {...field("orderNumber")} required={requirePurchase || Boolean(form.phone.trim())} maxLength={60} />
      </label>
      <label>
        {requirePurchase ? t("Phone used for the order") : t("Phone used for the order (optional)")}
        <input {...field("phone")} type="tel" required={requirePurchase || Boolean(form.orderNumber.trim())} maxLength={40} autoComplete="tel" />
      </label>
      {error && (
        <p className="sfError sfReviewForm__wide" role="alert">
          {error}
        </p>
      )}
      <div className="sfReviewForm__wide sfReviewForm__end">
        <button type="submit" className="sfBtn" disabled={busy || uploading}>
          {busy ? t("Sending…") : t("Send review")}
        </button>
        <button type="button" className="sfBtn sfBtn--line" onClick={onCancel}>
          {t("Cancel")}
        </button>
      </div>
    </form>
  );
}

/** Reviews of one product, with the form to write one (switch "showReviewForm" in the store editor, Product page). */
export default function StoreReviews({ slug, productId, showForm, photos = false, preview = false }) {
  const [data, setData] = useState(null);
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    async (page) => {
      const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/products/${encodeURIComponent(productId)}/reviews?page=${page}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      return { page, count: Number(json.summary?.count || 0), average: Number(json.summary?.average || 0), requirePurchase: Boolean(json.requirePurchase), reviews: json.reviews || [] };
    },
    [slug, productId],
  );

  useEffect(() => {
    let alive = true;
    setData(null);
    setWriting(false);
    setSent("");
    load(1).then((d) => alive && setData(d), () => {});
    return () => {
      alive = false;
    };
  }, [load]);

  async function more() {
    setLoadingMore(true);
    try {
      const next = await load(data.page + 1);
      const known = new Set(data.reviews.map((r) => r.id));
      setData({ ...next, reviews: [...data.reviews, ...next.reviews.filter((r) => !known.has(r.id))] });
    } catch {
      // the button stays, so the shopper can try again
    }
    setLoadingMore(false);
  }

  function onSent(json) {
    setWriting(false);
    setSent(json.message || t("Thanks for your review!"));
    if (json.review?.status === "approved") load(1).then(setData, () => {});
  }

  if (!data || (!data.count && !showForm)) return null;
  return (
    <section className="sfBlock" id="reviews" data-mm-field="showReviews">
      <div className="sfReviewsHead">
        <div>
          <h2>{t("Reviews")}</h2>
          {data.count > 0 ? (
            <p className="sfInfo__rating">
              <Stars value={data.average} /> {data.average} ({data.count})
            </p>
          ) : (
            <p className="sfMuted">{t("No reviews yet. Be the first to write one.")}</p>
          )}
        </div>
        {showForm && !writing && !sent && (
          <button type="button" className="sfBtn sfBtn--line" data-mm-field="showReviewForm" onClick={() => setWriting(true)}>
            {t("Write a review")}
          </button>
        )}
      </div>
      <p className="sfSent" role="status" hidden={!sent}>
        {sent}
      </p>
      {showForm && writing && (
        <ReviewForm slug={slug} productId={productId} requirePurchase={data.requirePurchase} photos={photos} preview={preview} onSent={onSent} onCancel={() => setWriting(false)} />
      )}
      {data.reviews.length > 0 && (
        <div className="sfReviews">
          {data.reviews.map((r) => (
            <article key={r.id}>
              <Stars value={Number(r.rating || 0)} />
              {r.title && <h3>{r.title}</h3>}
              {r.body && <p>{r.body}</p>}
              {r.mediaUrls?.length > 0 && (
                <div className="sfPhotos">
                  {r.mediaUrls.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer nofollow"><img src={sized(url, 320)} alt={t("Customer photo")} loading="lazy" /></a>
                  ))}
                </div>
              )}
              <small>
                {r.authorName}
                {r.isVerifiedPurchase ? ` · ${t("Verified purchase")}` : ""}
              </small>
              {r.merchantReply && <p className="sfReply">{r.merchantReply}</p>}
            </article>
          ))}
        </div>
      )}
      {data.count > data.page * 10 && (
        <button type="button" className="sfBtn sfBtn--line sfMore" disabled={loadingMore} onClick={more}>
          {t("Show more reviews")}
        </button>
      )}
    </section>
  );
}
