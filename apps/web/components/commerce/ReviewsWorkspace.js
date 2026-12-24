"use client";

import { useState } from "react";
import { BadgeCheck, Check, MessageSquareReply, Plus, Settings2, Star, Trash2, X } from "lucide-react";
import QuestionsPanel from "./QuestionsPanel";
import {
  api,
  Badge,
  Banners,
  Card,
  Empty,
  Field,
  fmtDate,
  Modal,
  PageHeader,
  PanelSkeleton,
  Stars,
  Stat,
  SubTabs,
  TableSkeleton,
  useApiResource,
  useCatalogProducts,
} from "./commerceUi";

function ReplyModal({ review, onClose, onSaved }) {
  const [text, setText] = useState(review.merchantReply || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setBusy(true);
    try {
      await api(`reviews/${review.id}`, { method: "PATCH", body: { merchantReply: text } });
      onSaved(text ? "Reply published." : "Reply removed.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={`Reply to ${review.authorName}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Publish reply"}</button>
        </>
      }
    >
      <Banners error={error} />
      <blockquote className="pcQuote">
        <Stars value={review.rating} /> <b>{review.title}</b>
        <p>{review.body}</p>
      </blockquote>
      <Field label="Your public reply" hint="Shown under the review on your store.">
        <textarea className="shopifyInput" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Thank you for your feedback!" />
      </Field>
    </Modal>
  );
}

function AddReviewModal({ onClose, onSaved }) {
  const { products } = useCatalogProducts();
  const [form, setForm] = useState({ productId: "", rating: 5, title: "", body: "", authorName: "", authorEmail: "", isVerifiedPurchase: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("reviews", { method: "POST", body: { ...form, rating: Number(form.rating), status: "approved" } });
      onSaved("Review added.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Add a review manually"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="addReviewForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Add review"}</button>
        </>
      }
    >
      <form id="addReviewForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <Field label="Product *">
          <select className="shopifySelect" required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
            <option value="">Choose a product…</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </Field>
        <div className="pcGrid2">
          <Field label="Customer name *">
            <input className="shopifyInput" required value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} />
          </Field>
          <Field label="Rating *">
            <select className="shopifySelect" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{"★".repeat(n)} ({n})</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Title">
          <input className="shopifyInput" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Review *">
          <textarea className="shopifyInput" rows={4} required minLength={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </Field>
        <label className="pcCheck">
          <input type="checkbox" checked={form.isVerifiedPurchase} onChange={(e) => setForm({ ...form, isVerifiedPurchase: e.target.checked })} />
          Mark as verified buyer (only if you confirmed the purchase, e.g. a WhatsApp review)
        </label>
      </form>
    </Modal>
  );
}

function SettingsPanel() {
  const { data, error, reload } = useApiResource("reviews/settings");
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState("");
  const s = form || data?.settings;
  if (!s) return <Card><Banners error={error} /><PanelSkeleton blocks={3} /></Card>;
  async function save() {
    setSaveError("");
    try {
      await api("reviews/settings", { method: "PATCH", body: { ...s, minRatingToAutoPublish: Number(s.minRatingToAutoPublish) } });
      setNotice("Review settings saved.");
      setForm(null);
      reload();
    } catch (e) {
      setSaveError(e.message);
    }
  }
  return (
    <Card title="Review publishing" subtitle="Decide which reviews go live immediately and which wait for your approval.">
      <Banners error={saveError} notice={notice} />
      <div className="pcGrid2">
        <Field label="Auto-publish">
          <select className="shopifySelect" value={s.autoPublish} onChange={(e) => setForm({ ...s, autoPublish: e.target.value })}>
            <option value="none">Never — I approve every review</option>
            <option value="verified">Only verified buyers</option>
            <option value="all">All reviews</option>
          </select>
        </Field>
        <Field label="Minimum rating to auto-publish" hint="Lower ratings always wait for moderation.">
          <select className="shopifySelect" value={s.minRatingToAutoPublish} onChange={(e) => setForm({ ...s, minRatingToAutoPublish: e.target.value })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n} star{n > 1 ? "s" : ""} and up</option>
            ))}
          </select>
        </Field>
      </div>
      <label className="pcCheck">
        <input type="checkbox" checked={s.requirePurchase} onChange={(e) => setForm({ ...s, requirePurchase: e.target.checked })} />
        Only allow reviews from verified buyers (order number + phone/email must match)
      </label>
      <div>
        <button type="button" className="shopifyBtnPrimary" onClick={save} disabled={!form}>Save settings</button>
      </div>
    </Card>
  );
}

export default function ReviewsWorkspace() {
  // Notifications about new questions link to ?tab=questions.
  const [tab, setTab] = useState(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "questions" ? "questions" : "pending"));
  const [rating, setRating] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const statusParam = ["pending", "approved", "rejected", "spam"].includes(tab) ? tab : "";
  const path = tab === "settings" || tab === "questions" ? null : `reviews?status=${statusParam}&rating=${rating}&q=${encodeURIComponent(query)}`;
  const { data, loading, error, reload } = useApiResource(path, { skip: !path });
  const [selected, setSelected] = useState([]);
  const [replying, setReplying] = useState(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const reviews = data?.reviews || [];
  const counts = data?.counts || {};
  const summary = data?.summary;

  async function act(ids, action) {
    setActionError("");
    try {
      const res = await api("reviews/bulk", { method: "POST", body: { ids, action } });
      setNotice(`${res.affected} review${res.affected === 1 ? "" : "s"} ${action === "delete" ? "deleted" : action === "approve" ? "published" : action === "reject" ? "hidden" : "marked as spam"}.`);
      setSelected([]);
      reload();
    } catch (e) {
      setActionError(e.message);
    }
  }
  async function toggleFeatured(r) {
    try {
      await api(`reviews/${r.id}`, { method: "PATCH", body: { isFeatured: !r.isFeatured } });
      reload();
    } catch (e) {
      setActionError(e.message);
    }
  }

  return (
    <div className="wsScreenStack">
      <PageHeader title="Product reviews" subtitle="Collect star ratings on your store, moderate them, reply publicly and feature your best reviews.">
        <button type="button" className="shopifyBtnPrimary" onClick={() => setAdding(true)}>
          <Plus size={14} /> Add review
        </button>
      </PageHeader>
      <Banners error={error || actionError} notice={notice} onClear={() => setActionError("")} />

      {summary && (
        <div className="pcStats">
          <Stat label="Average rating" value={<><Stars value={summary.average} size={16} /> {summary.average || "—"}</>} hint={`${summary.count} published review${summary.count === 1 ? "" : "s"}`} />
          <Stat label="Waiting for approval" value={counts.pending || 0} />
          <Stat label="5-star share" value={summary.count ? `${Math.round(((summary.distribution["5"] || 0) / summary.count) * 100)}%` : "—"} />
          <div className="pcStat pcDist">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = summary.distribution[String(n)] || 0;
              return (
                <div key={n} className="pcDistRow">
                  <span>{n}★</span>
                  <span className="pcDistBar"><i style={{ width: `${summary.count ? (c / summary.count) * 100 : 0}%` }} /></span>
                  <span>{c}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <SubTabs
        active={tab}
        onChange={(t) => {
          setTab(t);
          setSelected([]);
        }}
        tabs={[
          { id: "pending", label: `Pending (${counts.pending || 0})` },
          { id: "approved", label: `Published (${counts.approved || 0})` },
          { id: "rejected", label: `Hidden (${counts.rejected || 0})` },
          { id: "spam", label: `Spam (${counts.spam || 0})` },
          { id: "all", label: "All" },
          { id: "questions", label: "Questions" },
          { id: "settings", label: "Settings", icon: Settings2 },
        ]}
      />

      {tab === "settings" ? (
        <SettingsPanel />
      ) : tab === "questions" ? (
        <QuestionsPanel />
      ) : (
        <Card>
          <form
            className="pcToolbar"
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(q);
            }}
          >
            <input className="shopifyInput" placeholder="Search review text or customer" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 300 }} />
            <select className="shopifySelect" value={rating} onChange={(e) => setRating(e.target.value)} style={{ maxWidth: 150 }}>
              <option value="">All ratings</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>
              ))}
            </select>
            {selected.length > 0 && (
              <span className="pcBulk">
                {selected.length} selected
                <button type="button" className="shopifyRowBtn" onClick={() => act(selected, "approve")}><Check size={13} /> Publish</button>
                <button type="button" className="shopifyRowBtn" onClick={() => act(selected, "reject")}><X size={13} /> Hide</button>
                <button type="button" className="shopifyRowBtn danger" onClick={() => window.confirm("Delete the selected reviews permanently?") && act(selected, "delete")}><Trash2 size={13} /></button>
              </span>
            )}
          </form>

          {loading && !data ? (
            <TableSkeleton rows={4} cols={4} />
          ) : reviews.length === 0 ? (
            <Empty
              icon={Star}
              title={tab === "pending" ? "No reviews waiting" : "No reviews here yet"}
              text="Reviews are submitted from your store's product pages. You can also add reviews you received on WhatsApp or Instagram."
              action={
                <button type="button" className="emptyStateAction" onClick={() => setAdding(true)}>
                  <Plus size={14} /> Add review
                </button>
              }
            />
          ) : (
            <div className="pcReviewList">
              {reviews.map((r) => (
                <article key={r.id} className={`pcReview ${r.isFeatured ? "isFeatured" : ""}`}>
                  <input
                    type="checkbox"
                    aria-label="Select review"
                    checked={selected.includes(r.id)}
                    onChange={(e) => setSelected(e.target.checked ? [...selected, r.id] : selected.filter((x) => x !== r.id))}
                  />
                  <div className="pcReviewMain">
                    <div className="pcRowBetween">
                      <span>
                        <Stars value={r.rating} /> <b>{r.title || "(no title)"}</b>
                      </span>
                      <Badge status={r.status} />
                    </div>
                    <p>{r.body}</p>
                    {r.mediaUrls?.length > 0 && (
                      <div className="pcMediaRow">
                        {r.mediaUrls.map((u) => (
                          <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Customer upload" /></a>
                        ))}
                      </div>
                    )}
                    {r.merchantReply && <div className="pcReply"><b>Your reply:</b> {r.merchantReply}</div>}
                    <div className="pcMeta">
                      <span>{r.authorName}</span>
                      {r.isVerifiedPurchase && <span className="pcVerified"><BadgeCheck size={13} /> Verified buyer</span>}
                      <span>on <b>{r.productTitle}</b></span>
                      <span>{fmtDate(r.createdAt)}</span>
                      {r.helpfulCount > 0 && <span>{r.helpfulCount} found helpful</span>}
                    </div>
                  </div>
                  <div className="pcReviewActions">
                    {r.status !== "approved" && <button type="button" className="shopifyRowBtn" onClick={() => act([r.id], "approve")}><Check size={13} /> Publish</button>}
                    {r.status === "approved" && <button type="button" className="shopifyRowBtn" onClick={() => act([r.id], "reject")}><X size={13} /> Hide</button>}
                    <button type="button" className="shopifyRowBtn" onClick={() => setReplying(r)}><MessageSquareReply size={13} /> Reply</button>
                    <button type="button" className="shopifyRowBtn" onClick={() => toggleFeatured(r)}>{r.isFeatured ? "Unfeature" : "Feature"}</button>
                    {r.status !== "spam" && <button type="button" className="shopifyRowBtn" onClick={() => act([r.id], "spam")}>Spam</button>}
                    <button type="button" className="shopifyRowBtn danger" aria-label="Delete review" onClick={() => window.confirm("Delete this review permanently?") && act([r.id], "delete")}><Trash2 size={13} /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Card>
      )}

      {replying && (
        <ReplyModal
          review={replying}
          onClose={() => setReplying(null)}
          onSaved={(m) => {
            setReplying(null);
            setNotice(m);
            reload();
          }}
        />
      )}
      {adding && (
        <AddReviewModal
          onClose={() => setAdding(false)}
          onSaved={(m) => {
            setAdding(false);
            setNotice(m);
            reload();
          }}
        />
      )}
    </div>
  );
}
