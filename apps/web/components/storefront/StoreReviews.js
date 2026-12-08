"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const EMPTY = { rating: 0, title: "", body: "", authorName: "", orderNumber: "", phone: "" };

export function Stars({ value }) {
  return (
    <span className="sfStars" role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} fill={value >= n - 0.25 ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

/** The API answers "body: Please write…" for a bad field; shoppers only need the sentence. */
const errorText = (json) => {
  const raw = typeof json?.error === "string" ? json.error : json?.error?.message || json?.message || "";
  return String(raw).replace(/(^|; )[a-zA-Z]+: /g, "$1") || "Your review could not be sent. Please try again.";
};

function ReviewForm({ slug, productId, requirePurchase, preview, onSent, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    if (preview || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, productId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) return onSent(json);
      setError(errorText(json));
    } catch {
      setError("No connection. Please try again.");
    }
    setBusy(false);
  }

  return (
    <form className="sfReviewForm" onSubmit={submit}>
      <fieldset className="sfRate">
        <legend>Your rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} data-on={form.rating >= n ? "" : undefined}>
            <input type="radio" name="rating" value={n} required checked={form.rating === n} aria-label={`${n} out of 5, ${LABELS[n]}`} onChange={() => setForm({ ...form, rating: n })} />
            <Star size={28} fill={form.rating >= n ? "currentColor" : "none"} aria-hidden="true" />
          </label>
        ))}
        <span aria-hidden="true">{LABELS[form.rating]}</span>
      </fieldset>
      <label>
        Your name
        <input {...field("authorName")} required minLength={2} maxLength={80} autoComplete="name" />
      </label>
      <label>
        Title (optional)
        <input {...field("title")} maxLength={150} />
      </label>
      <label className="sfReviewForm__wide">
        Your review
        <textarea {...field("body")} required minLength={3} maxLength={5000} rows={4} />
      </label>
      <p className="sfMuted sfReviewForm__wide">
        {requirePurchase ? "Only buyers can review this product. Enter your order details." : "Bought it here? Add your order details to get the “Verified purchase” label."} They are not shown to anyone.
      </p>
      <label>
        Order number{requirePurchase ? "" : " (optional)"}
        <input {...field("orderNumber")} required={requirePurchase || Boolean(form.phone.trim())} maxLength={60} />
      </label>
      <label>
        Phone used for the order{requirePurchase ? "" : " (optional)"}
        <input {...field("phone")} type="tel" required={requirePurchase || Boolean(form.orderNumber.trim())} maxLength={40} autoComplete="tel" />
      </label>
      {error && (
        <p className="sfError sfReviewForm__wide" role="alert">
          {error}
        </p>
      )}
      <div className="sfReviewForm__wide sfReviewForm__end">
        <button type="submit" className="sfBtn" disabled={busy}>
          {busy ? "Sending…" : "Send review"}
        </button>
        <button type="button" className="sfBtn sfBtn--line" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Reviews of one product, with the form to write one (switch "showReviewForm" in the store editor, Product page). */
export default function StoreReviews({ slug, productId, showForm, preview = false }) {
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
    setSent(json.message || "Thanks for your review!");
    if (json.review?.status === "approved") load(1).then(setData, () => {});
  }

  if (!data || (!data.count && !showForm)) return null;
  return (
    <section className="sfBlock" id="reviews" data-mm-field="showReviews">
      <div className="sfReviewsHead">
        <div>
          <h2>Reviews</h2>
          {data.count > 0 ? (
            <p className="sfInfo__rating">
              <Stars value={data.average} /> {data.average} ({data.count})
            </p>
          ) : (
            <p className="sfMuted">No reviews yet. Be the first to write one.</p>
          )}
        </div>
        {showForm && !writing && !sent && (
          <button type="button" className="sfBtn sfBtn--line" data-mm-field="showReviewForm" onClick={() => setWriting(true)}>
            Write a review
          </button>
        )}
      </div>
      <p className="sfSent" role="status" hidden={!sent}>
        {sent}
      </p>
      {showForm && writing && (
        <ReviewForm slug={slug} productId={productId} requirePurchase={data.requirePurchase} preview={preview} onSent={onSent} onCancel={() => setWriting(false)} />
      )}
      {data.reviews.length > 0 && (
        <div className="sfReviews">
          {data.reviews.map((r) => (
            <article key={r.id}>
              <Stars value={Number(r.rating || 0)} />
              {r.title && <h3>{r.title}</h3>}
              {r.body && <p>{r.body}</p>}
              <small>
                {r.authorName}
                {r.isVerifiedPurchase ? " · Verified purchase" : ""}
              </small>
              {r.merchantReply && <p className="sfReply">{r.merchantReply}</p>}
            </article>
          ))}
        </div>
      )}
      {data.count > data.page * 10 && (
        <button type="button" className="sfBtn sfBtn--line sfMore" disabled={loadingMore} onClick={more}>
          Show more reviews
        </button>
      )}
    </section>
  );
}
