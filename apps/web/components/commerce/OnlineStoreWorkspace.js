"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Newspaper,
  Palette,
  Plus,
  ScrollText,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { uploadBrandImage } from "../../lib/brandUpload";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import PolicyWizard from "./PolicyWizard";
import StoreThemesPage from "./StoreThemesPage";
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
  SubTabs,
  TableSkeleton,
  useApiResource,
} from "./commerceUi";

function slugify(v) {
  return String(v || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

const FAQ_PAGE_TEMPLATE = `<section class="faq-list">
  <h2>Orders &amp; Delivery</h2>
  <h3>How long does shipping take?</h3>
  <p>Orders placed before 2:00 PM are dispatched the same day and typically arrive within 2–4 business days.</p>
  <h3>How can I track my parcel?</h3>
  <p>Once dispatched, use your order number on our Order Tracking portal to view live courier milestones.</p>

  <h2>Payments &amp; Cash on Delivery</h2>
  <h3>Which payment methods do you accept?</h3>
  <p>We support Cash on Delivery (COD), bank transfers, and verified online card checkout.</p>

  <h2>Returns &amp; Exchanges</h2>
  <h3>What is your return and exchange policy?</h3>
  <p>Unused items with original tags can be exchanged or returned for instant store credit within 14 days via our self-service Returns Portal.</p>
</section>`;

function SnippetPreview({ baseUrl, path, title, description }) {
  return (
    <div className="pcSerp" aria-label="Search result preview">
      <small>{(baseUrl || "https://your-store.com").replace(/^https?:\/\//, "")}{path}</small>
      <strong>{(title || "Page title").slice(0, 70)}</strong>
      <p>{(description || "Add a meta description so Google shows a helpful summary of this page.").slice(0, 160)}</p>
    </div>
  );
}

function ContentEditor({ kind, initial, baseUrl, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState("");
  const coverRef = useRef(null);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const isBlog = kind === "blog";
  const isEdit = Boolean(initial.id);

  async function handleCoverUpload(file) {
    if (!file) return;
    setUploadingCover(true);
    setError("");
    try {
      const url = await uploadBrandImage(file);
      set({ coverImageUrl: url });
    } catch (err) {
      setError(err.message || "Unable to upload cover image.");
    } finally {
      setUploadingCover(false);
      if (coverRef.current) coverRef.current.value = "";
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        title: f.title,
        handle: f.handle || slugify(f.title),
        bodyHtml: f.bodyHtml,
        status: f.status,
        seoTitle: f.seoTitle,
        seoDescription: f.seoDescription,
        ...(isBlog
          ? {
              excerpt: f.excerpt,
              coverImageUrl: f.coverImageUrl,
              authorName: f.authorName,
              tags: String(f.tagsInput || "")
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
            }
          : {}),
      };
      await api(isEdit ? `content/${kind}/${initial.id}` : `content/${kind}`, { method: isEdit ? "PATCH" : "POST", body });
      onSaved(isEdit ? "Saved." : isBlog ? "Blog post created." : "Page created.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const path = isBlog ? `/blog/${f.handle || slugify(f.title)}` : `/pages/${f.handle || slugify(f.title)}`;
  const realCover = resolveRealAssetUrl(f.coverImageUrl);

  return (
    <Modal
      title={`${isEdit ? "Edit" : "New"} ${isBlog ? "blog post" : "page"}`}
      onClose={onClose}
      width={860}
      footer={
        <>
          <select className="shopifySelect" value={f.status} onChange={(e) => set({ status: e.target.value })} style={{ maxWidth: 160, marginRight: "auto" }} aria-label="Visibility">
            <option value="draft">Hidden (draft)</option>
            <option value="published">Visible (published)</option>
          </select>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="contentForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </>
      }
    >
      <form id="contentForm" onSubmit={save} className="pcForm">
        <Banners error={error} />
        <Field label="Title *">
          <input className="shopifyInput" required value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={isBlog ? "5 ways to style a lawn suit this summer" : "About us"} />
        </Field>
        {isBlog && (
          <div className="pcGrid2">
            <Field label="Author"><input className="shopifyInput" value={f.authorName} onChange={(e) => set({ authorName: e.target.value })} /></Field>
            <Field label="Cover image">
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <div style={{ width: 42, height: 36, borderRadius: 6, border: "1px solid var(--ws-line)", background: "var(--dash-surface-2, #faf8f4)", overflow: "hidden", display: "grid", placeItems: "center", flexShrink: 0 }}>
                  {realCover ? <img src={realCover} alt="Cover" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <ImagePlus size={14} color="#979289" />}
                </div>
                <input className="shopifyInput" value={realCover} onChange={(e) => set({ coverImageUrl: e.target.value })} placeholder="Upload or paste image URL" />
                <button type="button" className="shopifyRowBtn" disabled={uploadingCover} onClick={() => coverRef.current?.click()}>
                  {uploadingCover ? <Loader2 size={13} className="spinIcon" /> : <Upload size={13} />}
                </button>
                <input
                  ref={coverRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  style={{ display: "none" }}
                  onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                />
              </div>
            </Field>
            <Field label="Excerpt" span={2}><textarea className="shopifyInput" rows={2} value={f.excerpt} onChange={(e) => set({ excerpt: e.target.value })} /></Field>
            <Field label="Tags" hint="Comma separated" span={2}><input className="shopifyInput" value={f.tagsInput} onChange={(e) => set({ tagsInput: e.target.value })} /></Field>
          </div>
        )}
        {!isBlog && !f.bodyHtml && (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="shopifyRowBtn"
              onClick={() =>
                set({
                  title: f.title || "Frequently Asked Questions",
                  handle: f.handle || "faqs",
                  bodyHtml: FAQ_PAGE_TEMPLATE,
                  seoTitle: f.seoTitle || "Frequently Asked Questions",
                  seoDescription: f.seoDescription || "Answers to common questions about shipping, payments, sizing, and returns.",
                })
              }
            >
              <Sparkles size={13} /> Insert FAQs Template
            </button>
          </div>
        )}
        <Field label="Content" hint="HTML is allowed (headings, lists, links, images). Scripts and unsafe attributes are removed on save.">
          <textarea className="shopifyInput pcCode" rows={12} value={f.bodyHtml} onChange={(e) => set({ bodyHtml: e.target.value })} placeholder="<p>Write your content here…</p>" />
        </Field>
        <details className="pcDetails" open={Boolean(f.seoTitle || f.seoDescription)}>
          <summary>Search engine listing</summary>
          <SnippetPreview baseUrl={baseUrl} path={path} title={f.seoTitle || f.title} description={f.seoDescription || f.excerpt} />
          <div className="pcGrid2">
            <Field label={`Page title (${(f.seoTitle || "").length}/70)`}><input className="shopifyInput" maxLength={160} value={f.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} /></Field>
            <Field label="URL handle"><input className="shopifyInput" value={f.handle} onChange={(e) => set({ handle: slugify(e.target.value) })} placeholder={slugify(f.title)} /></Field>
            <Field label={`Meta description (${(f.seoDescription || "").length}/160)`} span={2}><textarea className="shopifyInput" rows={2} maxLength={320} value={f.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} /></Field>
          </div>
        </details>
      </form>
    </Modal>
  );
}

function ContentList({ kind, baseUrl, publicSlug }) {
  const { data, loading, error, reload } = useApiResource(`content/${kind}`);
  const [editing, setEditing] = useState(null);
  const [writing, setWriting] = useState(false);
  const closeWizard = useCallback(() => setWriting(false), []);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  const items = data?.items || [];
  const isBlog = kind === "blog";
  const blank = { title: "", handle: "", bodyHtml: "", status: "published", seoTitle: "", seoDescription: "", excerpt: "", coverImageUrl: "", authorName: "", tagsInput: "" };
  const storePathPrefix = publicSlug ? `/store/${encodeURIComponent(publicSlug)}` : "";

  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    try {
      await api(`content/${kind}/${item.id}`, { method: "DELETE" });
      setNotice("Deleted.");
      reload();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <Card
      title={isBlog ? "Blog posts" : "Pages & FAQs"}
      subtitle={isBlog ? "Articles help customers find you on Google and give you content to share." : "Static pages such as About us, FAQs, Shipping & Return policy."}
      actions={
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {storePathPrefix && (
            <a className="shopifyRowBtn" href={isBlog ? `${storePathPrefix}/blog` : `${storePathPrefix}/pages/faqs`} target="_blank" rel="noreferrer">
              <ExternalLink size={13} /> {isBlog ? "View blog" : "View FAQs"}
            </a>
          )}
          {!isBlog && (
            <button type="button" className="shopifyRowBtn" disabled={!data || !publicSlug} onClick={() => setWriting(true)}>
              <ScrollText size={13} /> Policy pages
            </button>
          )}
          <button type="button" className="shopifyBtnPrimary" onClick={() => setEditing(blank)}>
            <Plus size={14} /> {isBlog ? "Write post" : "Add page"}
          </button>
        </div>
      }
    >
      <Banners error={error || err} notice={notice} />
      {loading && !data ? (
        <TableSkeleton rows={4} cols={4} />
      ) : items.length === 0 ? (
        <Empty
          icon={isBlog ? Newspaper : FileText}
          title={isBlog ? "No blog posts yet" : "No store pages yet"}
          text={isBlog ? "Share styling tips, launches and behind-the-scenes stories with your customers." : "Publish About, FAQs, Shipping and Return policy pages for your storefront."}
          action={
            <button type="button" className="emptyStateAction" onClick={() => setEditing(blank)}>
              <Plus size={14} /> {isBlog ? "Write first post" : "Create first page"}
            </button>
          }
        />
      ) : (
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead><tr><th>Title</th><th>URL</th><th>Status</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {items.map((i) => {
                const liveHref = storePathPrefix ? `${storePathPrefix}/${isBlog ? "blog" : "pages"}/${i.handle}` : "";
                return (
                  <tr key={i.id}>
                    <td>
                      <button type="button" className="pcLinkBtn" onClick={() => setEditing({ ...blank, ...i, tagsInput: (i.tags || []).join(", ") })}><b>{i.title}</b></button>
                      {isBlog && i.authorName && <><br /><small className="pcMuted">by {i.authorName}</small></>}
                    </td>
                    <td><code className="pcSmall">/{isBlog ? "blog" : "pages"}/{i.handle}</code></td>
                    <td><Badge status={i.status} /></td>
                    <td className="pcMuted">{fmtDate(i.updatedAt || i.createdAt)}</td>
                    <td className="pcRight">
                      {liveHref && i.status === "published" && (
                        <a className="shopifyRowBtn" href={liveHref} target="_blank" rel="noreferrer" title="View on storefront">
                          <ExternalLink size={12} />
                        </a>
                      )}
                      <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${i.title}`} onClick={() => remove(i)}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <ContentEditor
          kind={kind}
          initial={editing}
          baseUrl={baseUrl}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            setNotice(m);
            reload();
          }}
        />
      )}
      {writing && (
        <PolicyWizard
          publicSlug={publicSlug}
          existing={items}
          onClose={closeWizard}
          onDone={(m) => {
            setWriting(false);
            setNotice(m);
            reload();
          }}
        />
      )}
    </Card>
  );
}

function SeoPanel({ seo, reload }) {
  const [f, setF] = useState(seo.settings);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => setF(seo.settings), [seo.settings]);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const publicBase = `/api/v1/public/store/${encodeURIComponent(seo.publicSlug || "")}`;

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("seo/settings", { method: "PATCH", body: f });
      setNotice("SEO settings saved.");
      reload();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card title="Homepage & global SEO" subtitle="What Google and social networks show for your store.">
        <Banners error={err} notice={notice} />
        <form onSubmit={save} className="pcForm">
          <SnippetPreview baseUrl={seo.baseUrl} path="/" title={f.homeTitle} description={f.homeDescription} />
          <div className="pcGrid2">
            <Field label={`Homepage title (${(f.homeTitle || "").length}/70)`}><input className="shopifyInput" maxLength={160} value={f.homeTitle} onChange={(e) => set({ homeTitle: e.target.value })} /></Field>
            <Field label="Title suffix" hint="Added to every page title, e.g. “ | My Brand”"><input className="shopifyInput" value={f.titleSuffix} onChange={(e) => set({ titleSuffix: e.target.value })} /></Field>
            <Field label={`Homepage meta description (${(f.homeDescription || "").length}/160)`} span={2}><textarea className="shopifyInput" rows={2} maxLength={320} value={f.homeDescription} onChange={(e) => set({ homeDescription: e.target.value })} /></Field>
            <Field label="Social sharing image URL"><input className="shopifyInput" value={f.ogImageUrl} onChange={(e) => set({ ogImageUrl: e.target.value })} placeholder="Upload or paste social share image URL" /></Field>
            <Field label="Storefront URL" hint="Used in the sitemap and product feeds"><input className="shopifyInput" value={f.storefrontUrl} onChange={(e) => set({ storefrontUrl: e.target.value })} placeholder={seo.baseUrl} /></Field>
            <Field label="Google site verification code" hint="From Google Search Console. Then submit your sitemap.xml address there."><input className="shopifyInput" value={f.googleSiteVerification} onChange={(e) => set({ googleSiteVerification: e.target.value })} /></Field>
          </div>
          <label className="pcCheck"><input type="checkbox" checked={f.allowIndexing} onChange={(e) => set({ allowIndexing: e.target.checked })} /> Allow search engines to index my store</label>
          <Field label="Extra robots.txt rules" hint="Advanced — one rule per line, e.g. Disallow: /search"><textarea className="shopifyInput pcCode" rows={3} value={f.robotsExtra} onChange={(e) => set({ robotsExtra: e.target.value })} /></Field>
          <div className="pcRowWrap">
            <button type="submit" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save SEO settings"}</button>
            <a className="shopifyRowBtn" href={`${seo.baseUrl}/sitemap.xml`} target="_blank" rel="noreferrer"><ExternalLink size={13} /> sitemap.xml</a>
            <a className="shopifyRowBtn" href={`${publicBase}/robots.txt`} target="_blank" rel="noreferrer"><ExternalLink size={13} /> robots.txt</a>
          </div>
        </form>
      </Card>
      <Card
        title={seo.issues.length === 0 ? "SEO Status — All Checks Passed" : `SEO checklist (${seo.issues.length} to fix)`}
        subtitle={`${seo.counts.products} products · ${seo.counts.collections} collections indexed in your sitemap`}
        actions={
          seo.issues.length === 0 ? (
            <span className="statusBadge activeStatus" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <CheckCircle2 size={13} /> Clean · 0 warnings
            </span>
          ) : null
        }
      >
        {seo.issues.length === 0 ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "12px",
              padding: "16px 18px",
              borderRadius: "10px",
              background: "var(--dash-accent-soft, #fbf1eb)",
              border: "1px solid var(--dash-border, #f4d9ca)",
              color: "var(--dash-accent-ink, #9a3d15)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <CheckCircle2 size={22} />
              <div>
                <strong style={{ display: "block", fontSize: "14px" }}>Storefront SEO is clean and ready for search engines</strong>
                <span style={{ fontSize: "12.5px", opacity: 0.9 }}>
                  Homepage title, meta description, product metadata, and XML sitemap are all configured with zero flagged warnings.
                </span>
              </div>
            </div>
            <a className="shopifyRowBtn" href={`${seo.baseUrl}/sitemap.xml`} target="_blank" rel="noreferrer">
              <ExternalLink size={13} /> View Sitemap
            </a>
          </div>
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Where</th><th>Item</th><th>Issue</th></tr></thead>
              <tbody>
                {seo.issues.map((i, idx) => (
                  <tr key={`${i.id}-${idx}`}>
                    <td><Badge status="draft">{i.type}</Badge></td>
                    <td>{i.title}</td>
                    <td className="pcMuted">{i.issue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function RedirectsPanel() {
  const { data, loading, error, reload } = useApiResource("seo/redirects");
  const [f, setF] = useState({ fromPath: "", toPath: "", statusCode: "301" });
  const [csv, setCsv] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const fromInputRef = useRef(null);
  const rows = (data?.redirects || []).filter((r) => !q || `${r.fromPath} ${r.toPath}`.toLowerCase().includes(q.toLowerCase()));

  async function add(e) {
    e.preventDefault();
    setErr("");
    try {
      await api("seo/redirects", { method: "POST", body: { ...f, statusCode: Number(f.statusCode) } });
      setF({ fromPath: "", toPath: "", statusCode: "301" });
      setNotice("Redirect added.");
      reload();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function importCsv() {
    setErr("");
    const redirects = csv
      .split(/\r?\n/)
      .map((l) => l.split(/[,\t]/).map((x) => x.trim().replace(/^"|"$/g, "")))
      .filter((p) => p.length >= 2 && p[0] && p[1] && !/^(from|redirect from)/i.test(p[0]))
      .map(([fromPath, toPath, code]) => ({ fromPath, toPath, statusCode: code === "302" ? 302 : 301 }));
    if (!redirects.length) {
      setErr("No valid lines found. Use: /old-path, /new-path");
      return;
    }
    try {
      const r = await api("seo/redirects", { method: "POST", body: { redirects } });
      setNotice(`Imported ${r.saved ?? redirects.length} redirect(s).`);
      setCsv("");
      setShowImport(false);
      reload();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function remove(r) {
    try {
      await api(`seo/redirects/${r.id}`, { method: "DELETE" });
      reload();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <Card
      title="URL redirects"
      subtitle="Send visitors (and Google) from old or broken links to the right page — e.g. after renaming a product."
      actions={<button type="button" className="shopifyRowBtn" onClick={() => setShowImport((v) => !v)}><Upload size={13} /> Import CSV</button>}
    >
      <Banners error={error || err} notice={notice} />
      {showImport && (
        <div className="pcBox">
          <Field label="Paste CSV — one redirect per line" hint="old path, new path[, 301|302]. Example: /products/old-kurta, /products/new-kurta">
            <textarea className="shopifyInput pcCode" rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} />
          </Field>
          <div><button type="button" className="shopifyBtnPrimary" onClick={importCsv}>Import redirects</button></div>
        </div>
      )}
      <form onSubmit={add} className="pcRowWrap pcBox">
        <input ref={fromInputRef} className="shopifyInput" required placeholder="Redirect from, e.g. /old-page" value={f.fromPath} onChange={(e) => setF({ ...f, fromPath: e.target.value })} style={{ flex: 2, minWidth: 180 }} aria-label="Redirect from" />
        <ArrowRightLeft size={14} className="pcMuted" />
        <input className="shopifyInput" required placeholder="To, e.g. /collections/sale" value={f.toPath} onChange={(e) => setF({ ...f, toPath: e.target.value })} style={{ flex: 2, minWidth: 180 }} aria-label="Redirect to" />
        <select className="shopifySelect" value={f.statusCode} onChange={(e) => setF({ ...f, statusCode: e.target.value })} style={{ maxWidth: 150 }} aria-label="Redirect type">
          <option value="301">301 permanent</option>
          <option value="302">302 temporary</option>
        </select>
        <button type="submit" className="shopifyBtnPrimary"><Plus size={14} /> Add</button>
      </form>
      {(data?.redirects || []).length > 8 && (
        <div className="pcToolbar"><Search size={14} /><input className="shopifyInput" placeholder="Filter redirects" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      )}
      {loading && !data ? (
        <TableSkeleton rows={3} cols={4} />
      ) : rows.length === 0 ? (
        <Empty
          icon={ArrowRightLeft}
          title={q ? "No matching redirects" : "No URL redirects yet"}
          text={q ? "Try clearing your redirect filter to see all saved routes." : "Create 301 or 302 redirects when renaming products or moving legacy pages."}
          action={
            <button
              type="button"
              className="emptyStateAction"
              onClick={() => (q ? setQ("") : fromInputRef.current?.focus())}
            >
              {q ? "Clear filter" : "Add first redirect"}
            </button>
          }
        />
      ) : (
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead><tr><th>From</th><th>To</th><th>Type</th><th>Hits</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><code className="pcSmall">{r.fromPath}</code></td>
                  <td><code className="pcSmall">{r.toPath}</code></td>
                  <td>{r.statusCode}</td>
                  <td>{r.hitCount ?? 0}</td>
                  <td className="pcRight"><button type="button" className="shopifyRowBtn danger" aria-label={`Delete redirect ${r.fromPath}`} onClick={() => remove(r)}><Trash2 size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function OnlineStoreWorkspace() {
  const [tab, setTab] = useState("themes");
  const { data: seoData, error: seoError, reload: reloadSeo } = useApiResource("seo/settings");
  const { data: info } = useApiResource("storefront/info");
  const publicSlug = info?.storefront?.publicSlug || info?.storefront?.slug || "";
  const seo = seoData ? { ...seoData, publicSlug } : null;
  const viewStoreHref = publicSlug ? `/store/${encodeURIComponent(publicSlug)}` : seoData?.baseUrl;

  return (
    <div className="wsScreenStack">
      <PageHeader title="Online store" subtitle="Design your store, write its pages and blog, and get it on Google.">
        {viewStoreHref && (
          <a className="shopifyRowBtn" href={viewStoreHref} target="_blank" rel="noreferrer"><Globe size={14} /> View store</a>
        )}
      </PageHeader>
      <Banners error={seoError} />
      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "themes", label: "Themes", icon: Palette },
          { id: "blog", label: "Blog posts", icon: Newspaper },
          { id: "pages", label: "Pages & FAQs", icon: FileText },
          {
            id: "seo",
            label: seoData ? (seoData.issues.length === 0 ? "SEO (Clean)" : `SEO (${seoData.issues.length} to fix)`) : "SEO",
            icon: Search,
          },
          { id: "redirects", label: "URL redirects", icon: ArrowRightLeft },
        ]}
      />
      {tab === "themes" && <StoreThemesPage publicSlug={publicSlug} />}
      {tab === "blog" && <ContentList key="blog" kind="blog" baseUrl={seoData?.baseUrl} publicSlug={publicSlug} />}
      {tab === "pages" && <ContentList key="pages" kind="pages" baseUrl={seoData?.baseUrl} publicSlug={publicSlug} />}
      {tab === "seo" && (seo ? <SeoPanel seo={seo} reload={reloadSeo} /> : <Card><PanelSkeleton blocks={4} /></Card>)}
      {tab === "redirects" && <RedirectsPanel />}
    </div>
  );
}
