"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { uploadBrandImage } from "../../lib/brandUpload";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { Banners, Card, Field, PanelSkeleton } from "./commerceUi";

const SECTION_TYPES = [
  { type: "split_feature", label: "Split Image + Text", desc: "Editorial photo paired with story copy & button" },
  { type: "featured_products", label: "Featured Products Grid", desc: "Showcase live catalog items with price & stock" },
  { type: "rich_text", label: "Text Block / Story", desc: "Centered editorial heading, paragraphs & CTA" },
  { type: "pillars", label: "Value Pillars", desc: "3-column brand promises (quality, delivery, support)" },
  { type: "faq_preview", label: "FAQs Accordion Block", desc: "Common customer questions on the storefront" },
  { type: "promo_banner", label: "Full-Width Promo Banner", desc: "Highlighted collection drop or seasonal offer" },
];

function createSectionTemplate(type) {
  const id = `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (type === "split_feature") {
    return {
      id,
      type,
      visible: true,
      eyebrow: "Craftsmanship",
      heading: "Tailored for everyday wear",
      body: "Breathable natural weaves, double-stitched seams, and small-batch finishing inspected before every dispatch.",
      imageUrl: "/store-assets/product-linen-overshirt.jpg",
      imagePosition: "left",
      ctaLabel: "Shop Collection",
      ctaHref: "#catalog",
    };
  }
  if (type === "featured_products") {
    return {
      id,
      type,
      visible: true,
      eyebrow: "Live Catalog",
      heading: "Featured Pieces",
      subtitle: "Ready to ship directly from our main studio warehouse.",
      limit: 6,
    };
  }
  if (type === "rich_text") {
    return {
      id,
      type,
      visible: true,
      eyebrow: "Our Philosophy",
      heading: "Designed to last beyond a single season",
      body: "Every silhouette begins with natural fabrics, considered proportions, and direct-to-customer pricing without retail markups.",
      ctaLabel: "Read Our Story",
      ctaHref: "pages/about-us",
    };
  }
  if (type === "pillars") {
    return {
      id,
      type,
      visible: true,
      heading: "Why shop with us",
      items: [
        { title: "Natural Fabrics", text: "100% breathable linen and combed cotton weaves." },
        { title: "Tracked Dispatch", text: "Same-day confirmation and nationwide courier tracking." },
        { title: "Easy Exchanges", text: "Hassle-free 14-day exchanges and instant store credit." },
      ],
    };
  }
  if (type === "faq_preview") {
    return {
      id,
      type,
      visible: true,
      heading: "Frequently Asked Questions",
      subtitle: "Quick answers about sizing, delivery times, and exchanges.",
      items: [
        { q: "How long does delivery take?", a: "Orders are dispatched within 24 hours and arrive in 2–4 business days." },
        { q: "Can I exchange sizes after delivery?", a: "Yes — visit our self-service returns portal within 14 days for a free size swap." },
        { q: "Is Cash on Delivery available?", a: "Yes, Cash on Delivery and prepaid bank/card checkout are both supported." },
      ],
    };
  }
  return {
    id,
    type: "promo_banner",
    visible: true,
    eyebrow: "Seasonal Drop",
    heading: "Complimentary express shipping on orders over Rs. 5,000",
    body: "Packed in reusable garment sleeves with tracked doorstep delivery.",
    imageUrl: "/store-assets/hero-atelier.jpg",
    ctaLabel: "Explore New Arrivals",
    ctaHref: "#catalog",
  };
}

function ImageField({ label, value, onChange, hint }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const realUrl = resolveRealAssetUrl(value);

  async function onPickFile(file) {
    if (!file) return;
    setUploading(true);
    setErr("");
    try {
      const url = await uploadBrandImage(file);
      onChange(url);
    } catch (e) {
      setErr(e.message || "Image upload failed.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div style={{ display: "grid", gap: "6px" }}>
      <Field label={label} hint={hint}>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <div
            style={{
              width: 56,
              height: 42,
              borderRadius: 8,
              border: "1px solid var(--ws-line)",
              background: "#f8fafc",
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            {realUrl ? (
              <img src={realUrl} alt={label} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <ImagePlus size={16} color="#8a93a6" />
            )}
          </div>
          <input
            className="shopifyInput"
            style={{ flex: 1, minWidth: 180 }}
            value={realUrl}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Upload an image or paste URL"
          />
          <button
            type="button"
            className="shopifyRowBtn"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? <Loader2 size={13} className="spinIcon" /> : <Upload size={13} />}
            {uploading ? "Uploading…" : "Upload"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
            style={{ display: "none" }}
            onChange={(e) => onPickFile(e.target.files?.[0])}
          />
        </div>
      </Field>
      {err && <small style={{ color: "#b91c1c", fontWeight: 600 }}>{err}</small>}
    </div>
  );
}

export default function LandingPageEditorPanel({ publicSlug = "" }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rawSettings, setRawSettings] = useState({});
  const [form, setForm] = useState({
    announcementEnabled: false,
    announcementText: "",
    heroEnabled: true,
    heroEyebrow: "",
    heroHeading: "",
    heroSupportingText: "",
    heroDesktopImage: "",
    heroPrimaryButtonText: "",
    heroPrimaryButtonLink: "#catalog",
    heroSecondaryButtonText: "",
    heroSecondaryButtonLink: "",
    heroTextAlignment: "left",
    heroOverlayIntensity: 35,
    homepageSections: [],
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/v1/settings", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to load landing page settings."));
      const s = data.settings || {};
      setRawSettings(s);
      const firstAnnouncement = Array.isArray(s.announcements) && s.announcements[0]
        ? (typeof s.announcements[0] === "string" ? s.announcements[0] : s.announcements[0]?.text || "")
        : "";
      setForm({
        announcementEnabled: Boolean(s.announcementEnabled),
        announcementText: firstAnnouncement,
        heroEnabled: s.heroEnabled !== undefined ? Boolean(s.heroEnabled) : true,
        heroEyebrow: s.heroEyebrow || "",
        heroHeading: s.heroHeading || "",
        heroSupportingText: s.heroSupportingText || "",
        heroDesktopImage: resolveRealAssetUrl(s.heroDesktopImage),
        heroPrimaryButtonText: s.heroPrimaryButtonText || "",
        heroPrimaryButtonLink: s.heroPrimaryButtonLink || "#catalog",
        heroSecondaryButtonText: s.heroSecondaryButtonText || "",
        heroSecondaryButtonLink: s.heroSecondaryButtonLink || "",
        heroTextAlignment: s.heroTextAlignment || "left",
        heroOverlayIntensity: Number(s.heroOverlayIntensity ?? 35),
        homepageSections: Array.isArray(s.homepageSections) ? s.homepageSections : [],
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const nextSettings = {
        ...rawSettings,
        announcementEnabled: Boolean(form.announcementEnabled && form.announcementText.trim()),
        announcements: form.announcementText.trim()
          ? [{ text: form.announcementText.trim() }]
          : [],
        heroEnabled: Boolean(form.heroEnabled),
        heroEyebrow: form.heroEyebrow.trim(),
        heroHeading: form.heroHeading.trim(),
        heroSupportingText: form.heroSupportingText.trim(),
        heroDesktopImage: resolveRealAssetUrl(form.heroDesktopImage),
        heroMobileImage: resolveRealAssetUrl(form.heroDesktopImage),
        heroPrimaryButtonText: form.heroPrimaryButtonText.trim(),
        heroPrimaryButtonLink: form.heroPrimaryButtonLink.trim() || "#catalog",
        heroSecondaryButtonText: form.heroSecondaryButtonText.trim(),
        heroSecondaryButtonLink: form.heroSecondaryButtonLink.trim(),
        heroTextAlignment: form.heroTextAlignment || "left",
        heroOverlayIntensity: Number(form.heroOverlayIntensity ?? 35),
        homepageSections: form.homepageSections,
      };
      const res = await apiFetch("/api/v1/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: nextSettings }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to save landing page."));
      setRawSettings(data.settings || nextSettings);
      setNotice("Landing page layout & sections published to your storefront.");
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSaving(false);
    }
  }

  function updateSection(idx, patch) {
    setForm((prev) => ({
      ...prev,
      homepageSections: prev.homepageSections.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec)),
    }));
  }

  function moveSection(idx, dir) {
    setForm((prev) => {
      const list = [...prev.homepageSections];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, homepageSections: list };
    });
  }

  function removeSection(idx) {
    setForm((prev) => ({
      ...prev,
      homepageSections: prev.homepageSections.filter((_, i) => i !== idx),
    }));
  }

  function addSection(type) {
    setForm((prev) => ({
      ...prev,
      homepageSections: [...prev.homepageSections, createSectionTemplate(type)],
    }));
  }

  if (loading) {
    return (
      <Card title="Landing page builder" subtitle="Loading your storefront hero and sections…">
        <PanelSkeleton blocks={4} />
      </Card>
    );
  }

  const storefrontPath = publicSlug ? `/store/${encodeURIComponent(publicSlug)}` : "";

  return (
    <form onSubmit={handleSave} className="wsScreenStack">
      <Banners error={error} notice={notice} onClear={() => setError("")} />

      <Card
        title="Storefront Hero & Announcement Bar"
        subtitle="Configure the primary banner, headline, imagery, and calls to action that render at the top of your storefront."
        actions={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {storefrontPath && (
              <a className="shopifyRowBtn" href={storefrontPath} target="_blank" rel="noreferrer">
                <ExternalLink size={13} /> Preview storefront
              </a>
            )}
            <button type="submit" className="shopifyBtnPrimary" disabled={saving}>
              {saving ? "Saving…" : "Save & Publish"}
            </button>
          </div>
        }
      >
        <div className="pcForm">
          <div className="pcBox">
            <label className="pcCheck">
              <input
                type="checkbox"
                checked={form.announcementEnabled}
                onChange={(e) => setForm((p) => ({ ...p, announcementEnabled: e.target.checked }))}
              />
              <b>Show top announcement bar</b>
            </label>
            {form.announcementEnabled && (
              <input
                className="shopifyInput"
                placeholder="e.g. Free express delivery across orders above Rs. 5,000"
                value={form.announcementText}
                onChange={(e) => setForm((p) => ({ ...p, announcementText: e.target.value }))}
              />
            )}
          </div>

          <label className="pcCheck">
            <input
              type="checkbox"
              checked={form.heroEnabled}
              onChange={(e) => setForm((p) => ({ ...p, heroEnabled: e.target.checked }))}
            />
            <b>Enable storefront hero section</b>
          </label>

          {form.heroEnabled && (
            <>
              <div className="pcGrid2">
                <Field label="Hero eyebrow">
                  <input
                    className="shopifyInput"
                    placeholder="e.g. New Studio Collection"
                    value={form.heroEyebrow}
                    onChange={(e) => setForm((p) => ({ ...p, heroEyebrow: e.target.value }))}
                  />
                </Field>
                <Field label="Text alignment">
                  <select
                    className="shopifySelect"
                    value={form.heroTextAlignment}
                    onChange={(e) => setForm((p) => ({ ...p, heroTextAlignment: e.target.value }))}
                  >
                    <option value="left">Left aligned</option>
                    <option value="center">Centered</option>
                  </select>
                </Field>
                <Field label="Hero headline *" span={2}>
                  <input
                    className="shopifyInput"
                    placeholder="e.g. Crafted Essentials for Everyday Living"
                    value={form.heroHeading}
                    onChange={(e) => setForm((p) => ({ ...p, heroHeading: e.target.value }))}
                  />
                </Field>
                <Field label="Supporting description" span={2}>
                  <textarea
                    className="shopifyInput"
                    rows={2}
                    placeholder="Short value proposition displayed under the headline"
                    value={form.heroSupportingText}
                    onChange={(e) => setForm((p) => ({ ...p, heroSupportingText: e.target.value }))}
                  />
                </Field>
              </div>

              <ImageField
                label="Hero banner image"
                hint="Recommended 16:9 landscape photo"
                value={form.heroDesktopImage}
                onChange={(url) => setForm((p) => ({ ...p, heroDesktopImage: url }))}
              />

              <div className="pcGrid2">
                <Field label="Primary button text">
                  <input
                    className="shopifyInput"
                    placeholder="Shop Now"
                    value={form.heroPrimaryButtonText}
                    onChange={(e) => setForm((p) => ({ ...p, heroPrimaryButtonText: e.target.value }))}
                  />
                </Field>
                <Field label="Primary button link">
                  <input
                    className="shopifyInput"
                    placeholder="#catalog"
                    value={form.heroPrimaryButtonLink}
                    onChange={(e) => setForm((p) => ({ ...p, heroPrimaryButtonLink: e.target.value }))}
                  />
                </Field>
                <Field label="Secondary button text (optional)">
                  <input
                    className="shopifyInput"
                    placeholder="Read Our Story"
                    value={form.heroSecondaryButtonText}
                    onChange={(e) => setForm((p) => ({ ...p, heroSecondaryButtonText: e.target.value }))}
                  />
                </Field>
                <Field label="Secondary button link">
                  <input
                    className="shopifyInput"
                    placeholder="pages/about-us"
                    value={form.heroSecondaryButtonLink}
                    onChange={(e) => setForm((p) => ({ ...p, heroSecondaryButtonLink: e.target.value }))}
                  />
                </Field>
              </div>
            </>
          )}
        </div>
      </Card>

      <Card
        title={`Landing Page Sections (${form.homepageSections.length})`}
        subtitle="Build rich storefronts by combining image + text blocks, live product grids, value pillars, and FAQs."
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", padding: "10px", background: "var(--ws-subtle)", borderRadius: "10px", border: "1px solid var(--ws-line)" }}>
          {SECTION_TYPES.map((st) => (
            <button
              key={st.type}
              type="button"
              className="shopifyRowBtn"
              title={st.desc}
              onClick={() => addSection(st.type)}
            >
              <Plus size={13} /> {st.label}
            </button>
          ))}
        </div>

        {form.homepageSections.length === 0 ? (
          <div className="unifiedEmptyState">
            <div className="emptyStateIcon">
              <LayoutTemplate />
            </div>
            <h3>No landing page sections yet</h3>
            <p>Add a Featured Products grid, Split Image + Text story block, or FAQs section so your storefront is rich and ready for visitors.</p>
            <button
              type="button"
              className="emptyStateAction"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  homepageSections: [
                    createSectionTemplate("featured_products"),
                    createSectionTemplate("split_feature"),
                    createSectionTemplate("pillars"),
                    createSectionTemplate("faq_preview"),
                  ],
                }))
              }
            >
              <Sparkles size={14} /> Add Starter Layout
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {form.homepageSections.map((sec, idx) => {
              const meta = SECTION_TYPES.find((t) => t.type === sec.type) || { label: sec.type };
              return (
                <div
                  key={sec.id || idx}
                  style={{
                    border: "1px solid var(--ws-line)",
                    borderRadius: "12px",
                    padding: "14px",
                    background: sec.visible === false ? "#f8fafc" : "#ffffff",
                    display: "grid",
                    gap: "12px",
                    opacity: sec.visible === false ? 0.72 : 1,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span className="pcChip">{idx + 1}. {meta.label}</span>
                      <strong style={{ fontSize: "13.5px", color: "var(--ws-ink)" }}>{sec.heading || "(Untitled section)"}</strong>
                    </div>
                    <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      <button
                        type="button"
                        className="shopifyRowBtn"
                        title={sec.visible === false ? "Show section" : "Hide section"}
                        onClick={() => updateSection(idx, { visible: sec.visible === false })}
                      >
                        {sec.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button type="button" className="shopifyRowBtn" disabled={idx === 0} onClick={() => moveSection(idx, -1)} aria-label="Move up">
                        <ArrowUp size={13} />
                      </button>
                      <button type="button" className="shopifyRowBtn" disabled={idx === form.homepageSections.length - 1} onClick={() => moveSection(idx, 1)} aria-label="Move down">
                        <ArrowDown size={13} />
                      </button>
                      <button type="button" className="shopifyRowBtn danger" onClick={() => removeSection(idx)} aria-label="Delete section">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="pcGrid2">
                    {sec.eyebrow !== undefined && (
                      <Field label="Eyebrow">
                        <input className="shopifyInput" value={sec.eyebrow || ""} onChange={(e) => updateSection(idx, { eyebrow: e.target.value })} />
                      </Field>
                    )}
                    <Field label="Section heading">
                      <input className="shopifyInput" value={sec.heading || ""} onChange={(e) => updateSection(idx, { heading: e.target.value })} />
                    </Field>
                    {(sec.subtitle !== undefined || sec.body !== undefined) && (
                      <Field label={sec.subtitle !== undefined ? "Subtitle" : "Body copy"} span={2}>
                        <textarea
                          className="shopifyInput"
                          rows={2}
                          value={sec.subtitle !== undefined ? (sec.subtitle || "") : (sec.body || "")}
                          onChange={(e) =>
                            updateSection(idx, sec.subtitle !== undefined ? { subtitle: e.target.value } : { body: e.target.value })
                          }
                        />
                      </Field>
                    )}
                  </div>

                  {(sec.type === "split_feature" || sec.type === "promo_banner") && (
                    <>
                      <ImageField
                        label="Section image"
                        value={sec.imageUrl || ""}
                        onChange={(url) => updateSection(idx, { imageUrl: url })}
                      />
                      <div className="pcGrid3">
                        <Field label="Button label">
                          <input className="shopifyInput" value={sec.ctaLabel || ""} onChange={(e) => updateSection(idx, { ctaLabel: e.target.value })} />
                        </Field>
                        <Field label="Button link">
                          <input className="shopifyInput" value={sec.ctaHref || ""} onChange={(e) => updateSection(idx, { ctaHref: e.target.value })} />
                        </Field>
                        {sec.type === "split_feature" && (
                          <Field label="Image side">
                            <select className="shopifySelect" value={sec.imagePosition || "left"} onChange={(e) => updateSection(idx, { imagePosition: e.target.value })}>
                              <option value="left">Image Left</option>
                              <option value="right">Image Right</option>
                            </select>
                          </Field>
                        )}
                      </div>
                    </>
                  )}

                  {sec.type === "rich_text" && (
                    <div className="pcGrid2">
                      <Field label="Button label">
                        <input className="shopifyInput" value={sec.ctaLabel || ""} onChange={(e) => updateSection(idx, { ctaLabel: e.target.value })} />
                      </Field>
                      <Field label="Button link">
                        <input className="shopifyInput" value={sec.ctaHref || ""} onChange={(e) => updateSection(idx, { ctaHref: e.target.value })} />
                      </Field>
                    </div>
                  )}

                  {sec.type === "featured_products" && (
                    <Field label="Max products to display">
                      <input
                        type="number"
                        min={1}
                        max={24}
                        className="shopifyInput"
                        style={{ maxWidth: 140 }}
                        value={sec.limit || 6}
                        onChange={(e) => updateSection(idx, { limit: Number(e.target.value || 6) })}
                      />
                    </Field>
                  )}

                  {sec.type === "pillars" && Array.isArray(sec.items) && (
                    <div style={{ display: "grid", gap: "8px" }}>
                      {sec.items.map((item, iIdx) => (
                        <div key={iIdx} className="pcGrid2" style={{ padding: "8px", background: "var(--ws-subtle)", borderRadius: "8px" }}>
                          <input
                            className="shopifyInput"
                            placeholder="Pillar title"
                            value={item.title || ""}
                            onChange={(e) => {
                              const next = sec.items.map((it, k) => (k === iIdx ? { ...it, title: e.target.value } : it));
                              updateSection(idx, { items: next });
                            }}
                          />
                          <input
                            className="shopifyInput"
                            placeholder="Short description"
                            value={item.text || ""}
                            onChange={(e) => {
                              const next = sec.items.map((it, k) => (k === iIdx ? { ...it, text: e.target.value } : it));
                              updateSection(idx, { items: next });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.type === "faq_preview" && Array.isArray(sec.items) && (
                    <div style={{ display: "grid", gap: "8px" }}>
                      {sec.items.map((item, iIdx) => (
                        <div key={iIdx} style={{ display: "grid", gap: "6px", padding: "8px", background: "var(--ws-subtle)", borderRadius: "8px" }}>
                          <div style={{ display: "flex", gap: "8px" }}>
                            <input
                              className="shopifyInput"
                              placeholder="Question"
                              value={item.q || ""}
                              onChange={(e) => {
                                const next = sec.items.map((it, k) => (k === iIdx ? { ...it, q: e.target.value } : it));
                                updateSection(idx, { items: next });
                              }}
                            />
                            <button
                              type="button"
                              className="shopifyRowBtn danger"
                              onClick={() => updateSection(idx, { items: sec.items.filter((_, k) => k !== iIdx) })}
                              aria-label="Remove FAQ"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                          <textarea
                            className="shopifyInput"
                            rows={2}
                            placeholder="Answer"
                            value={item.a || ""}
                            onChange={(e) => {
                              const next = sec.items.map((it, k) => (k === iIdx ? { ...it, a: e.target.value } : it));
                              updateSection(idx, { items: next });
                            }}
                          />
                        </div>
                      ))}
                      <div>
                        <button
                          type="button"
                          className="shopifyRowBtn"
                          onClick={() => updateSection(idx, { items: [...sec.items, { q: "", a: "" }] })}
                        >
                          <Plus size={13} /> Add FAQ item
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </form>
  );
}
