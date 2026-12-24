"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { uploadBrandImage } from "../../lib/brandUpload";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";

const ACCENT_PRESETS = [
  { name: "MadeMinds Orange", hex: "#c4511f" },
  { name: "Obsidian Ink", hex: "#11141C" },
  { name: "Indigo Studio", hex: "#4338CA" },
  { name: "Ocean Slate", hex: "#0369A1" },
  { name: "Crimson Atelier", hex: "#BE123C" },
  { name: "Warm Amber", hex: "#9a3d15" },
];
function BrandAssetUploader({
  label,
  hint,
  value,
  onChange,
  accept,
  emptyTitle,
  previewSize = 52,
  urlInputPlaceholder,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);

  const realUrl = resolveRealAssetUrl(value);

  async function processFile(file) {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const url = await uploadBrandImage(file);
      onChange(url);
    } catch (err) {
      setUploadError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div style={{ display: "grid", gap: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
        <span className="shopifyFieldLabel" style={{ margin: 0 }}>{label}</span>
        {hint && <small style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)" }}>{hint}</small>}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) processFile(file);
        }}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "12px",
          borderRadius: "10px",
          border: dragging ? "1.5px dashed #c4511f" : "1px dashed var(--dash-border-strong, #ddd5c8)",
          background: dragging ? "var(--dash-accent-soft, #fbf1eb)" : "var(--dash-surface-2, #faf8f4)",
          transition: "border-color 0.15s ease, background 0.15s ease",
        }}
      >
        <div
          style={{
            width: previewSize,
            height: previewSize,
            borderRadius: "10px",
            border: "1px solid var(--dash-border, #e9e2d8)",
            background: "var(--dash-surface, #ffffff)",
            display: "grid",
            placeItems: "center",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {realUrl ? (
            <img
              src={realUrl}
              alt={label}
              style={{ width: "100%", height: "100%", objectFit: "contain", padding: "4px" }}
            />
          ) : (
            <ImagePlus size={Math.max(16, Math.round(previewSize * 0.36))} color="#979289" />
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: "grid", gap: "4px" }}>
          <div style={{ fontSize: "12.5px", fontWeight: 650, color: "var(--dash-ink, #141413)" }}>
            {realUrl ? "Uploaded asset active" : emptyTitle}
          </div>
          <div style={{ fontSize: "11.5px", color: "var(--dash-muted, #77746d)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {realUrl ? realUrl : "Drag and drop a file here or click Upload"}
          </div>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
            <button
              type="button"
              className="shopifyRowBtn"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? <Loader2 size={12} className="spinIcon" /> : <Upload size={12} />}
              {uploading ? "Uploading..." : realUrl ? "Replace file" : "Upload file"}
            </button>
            {realUrl && (
              <button
                type="button"
                className="shopifyRowBtn danger"
                onClick={() => onChange("")}
                title={`Remove ${label}`}
              >
                <Trash2 size={12} /> Remove
              </button>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
          }}
        />
      </div>

      <input
        className="shopifyInput"
        placeholder={urlInputPlaceholder}
        value={realUrl}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} URL`}
      />

      {uploadError && (
        <div style={{ fontSize: "12px", color: "var(--dash-danger, #b91c1c)", fontWeight: 600 }}>{uploadError}</div>
      )}
    </div>
  );
}

function BrandingSkeleton() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "18px" }} aria-busy="true">
      <div className="adminCard" style={{ padding: "20px", display: "grid", gap: "14px" }}>
        <div className="adminSkeleton" style={{ height: 22, width: "48%" }} />
        <div className="adminSkeleton" style={{ height: 14, width: "80%" }} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <div className="adminSkeleton" style={{ height: 42 }} />
          <div className="adminSkeleton" style={{ height: 42 }} />
        </div>
        <div className="adminSkeleton" style={{ height: 92 }} />
        <div className="adminSkeleton" style={{ height: 92 }} />
        <div className="adminSkeleton" style={{ height: 42 }} />
        <div className="adminSkeleton" style={{ height: 38, width: 180 }} />
      </div>
      <div style={{ display: "grid", gap: "16px", alignContent: "start" }}>
        <div className="adminCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
          <div className="adminSkeleton" style={{ height: 14, width: "42%" }} />
          <div className="adminSkeleton" style={{ height: 132, borderRadius: 12 }} />
        </div>
        <div className="adminCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
          <div className="adminSkeleton" style={{ height: 18, width: "45%" }} />
          <div className="adminSkeleton" style={{ height: 74 }} />
        </div>
      </div>
    </div>
  );
}

export default function BrandingWhiteLabelPanel() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const [portalLinks, setPortalLinks] = useState({
    storefrontPath: "",
    returnsPath: "/returns",
    trackingPath: "/track",
  });
  const [domainMeta, setDomainMeta] = useState({
    domainVerificationToken: "",
    domainVerified: false,
    cnameTarget: "shops.commerceos.app",
  });
  const [form, setForm] = useState({
    brandName: "",
    tagline: "",
    logoUrl: "",
    faviconUrl: "",
    accentColor: "#c4511f",
    customDomain: "",
    emailSenderName: "",
    replyToEmail: "",
    invoiceFooter: "Thank you for shopping with us.",
    hidePoweredBy: false,
  });

  const loadBranding = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [brandRes, infoRes] = await Promise.all([
        apiFetch("/api/v1/branding", { cache: "no-store" }),
        apiFetch("/api/v1/storefront/info", { cache: "no-store" }).catch(() => null),
      ]);
      const data = await brandRes.json();
      if (!brandRes.ok) throw new Error(extractApiError(data, "Unable to load white-label branding settings."));
      const infoJson = infoRes && infoRes.ok ? await infoRes.json().catch(() => ({})) : {};
      const publicSlug = infoJson?.storefront?.publicSlug || infoJson?.storefront?.slug || "";

      const b = data.branding || {};
      setForm({
        brandName: b.brandName || "",
        tagline: b.tagline || "",
        logoUrl: resolveRealAssetUrl(b.logoUrl),
        faviconUrl: resolveRealAssetUrl(b.faviconUrl),
        accentColor: b.accentColor || "#c4511f",
        customDomain: b.customDomain || "",
        emailSenderName: b.emailSenderName || "",
        replyToEmail: b.replyToEmail || "",
        invoiceFooter: b.invoiceFooter || "",
        hidePoweredBy: Boolean(b.hidePoweredBy),
      });
      setDomainMeta({
        domainVerificationToken: b.domainVerificationToken || "",
        domainVerified: Boolean(b.domainVerified),
        cnameTarget: b.cnameTarget || "shops.commerceos.app",
      });
      const baseLinks = data.portalLinks || { storefrontPath: "", returnsPath: "/returns", trackingPath: "/track" };
      setPortalLinks({
        ...baseLinks,
        storefrontPath: publicSlug ? `/store/${encodeURIComponent(publicSlug)}` : baseLinks.storefrontPath,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranding();
  }, [loadBranding]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...form,
        logoUrl: resolveRealAssetUrl(form.logoUrl) || null,
        faviconUrl: resolveRealAssetUrl(form.faviconUrl) || null,
      };
      const res = await apiFetch("/api/v1/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(extractApiError(data, "Unable to save white-label branding."));
      const b = data.branding || {};
      setForm((prev) => ({
        ...prev,
        logoUrl: resolveRealAssetUrl(b.logoUrl ?? payload.logoUrl),
        faviconUrl: resolveRealAssetUrl(b.faviconUrl ?? payload.faviconUrl),
        tagline: b.tagline ?? prev.tagline,
        accentColor: b.accentColor ?? prev.accentColor,
        customDomain: b.customDomain ?? prev.customDomain,
        hidePoweredBy: b.hidePoweredBy !== undefined ? Boolean(b.hidePoweredBy) : prev.hidePoweredBy,
      }));
      setDomainMeta({
        domainVerificationToken: b.domainVerificationToken || "",
        domainVerified: Boolean(b.domainVerified),
        cnameTarget: b.cnameTarget || "shops.commerceos.app",
      });
      setNotice("White-label branding & custom domain settings saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyDns() {
    setVerifying(true);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/api/v1/branding/verify-domain", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(extractApiError(data, "Domain verification failed."));
      setDomainMeta((prev) => ({ ...prev, domainVerified: Boolean(data.verified) }));
      setNotice(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  function copyValue(key, text) {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1800);
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const activeAccent = /^#[0-9a-fA-F]{6}$/.test(form.accentColor) ? form.accentColor : "#c4511f";
  const realLogo = resolveRealAssetUrl(form.logoUrl);
  const realFavicon = resolveRealAssetUrl(form.faviconUrl);

  if (loading) {
    return <BrandingSkeleton />;
  }

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {error && <div className="adminErrorBanner">{error}</div>}
      {notice && (
        <div
          style={{
            background: "var(--dash-accent-soft, #fbf1eb)",
            border: "1px solid var(--dash-border, #f4d9ca)",
            color: "var(--dash-accent-ink, #9a3d15)",
            padding: "10px 14px",
            borderRadius: "8px",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          {notice}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "18px" }}>
        {/* Main Branding Form */}
        <form onSubmit={handleSave} className="adminCard" style={{ padding: "20px", display: "grid", gap: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Palette size={17} color={activeAccent} />
            <div>
              <h2 style={{ margin: 0, fontSize: "16px", color: "var(--dash-ink, #141413)" }}>White-Label Brand Identity</h2>
              <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "var(--dash-muted, #65635d)" }}>
                Applies dynamically across your Storefront, Express Checkout Links, Public Order Tracking, and Self-Service Returns Portal.
              </p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label className="shopifyFieldLabel">
              Public Brand Name *
              <input
                className="shopifyInput"
                required
                value={form.brandName}
                onChange={(e) => setForm((p) => ({ ...p, brandName: e.target.value }))}
              />
            </label>
            <label className="shopifyFieldLabel">
              Storefront Tagline
              <input
                className="shopifyInput"
                placeholder="Enter a short brand tagline"
                value={form.tagline}
                onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              />
            </label>
          </div>

          <BrandAssetUploader
            label="Brand Logo"
            hint="PNG, JPG, WEBP or SVG (max 4 MB)"
            value={form.logoUrl}
            onChange={(nextUrl) => setForm((p) => ({ ...p, logoUrl: nextUrl }))}
            accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
            emptyTitle="No brand logo uploaded"
            previewSize={56}
            urlInputPlaceholder="Upload a logo file above or paste an image URL"
          />

          <BrandAssetUploader
            label="Favicon"
            hint="Square 32x32+ PNG, ICO or SVG"
            value={form.faviconUrl}
            onChange={(nextUrl) => setForm((p) => ({ ...p, faviconUrl: nextUrl }))}
            accept="image/png,image/x-icon,image/vnd.microsoft.icon,image/svg+xml,image/webp"
            emptyTitle="No favicon uploaded"
            previewSize={44}
            urlInputPlaceholder="Upload a favicon file above or paste an icon URL"
          />

          {/* Accent Color Picker */}
          <div style={{ display: "grid", gap: "8px" }}>
            <label className="shopifyFieldLabel">
              Signature Accent Color (Hex)
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="color"
                  value={activeAccent}
                  onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value.toUpperCase() }))}
                  style={{ width: "42px", height: "36px", padding: "2px", border: "1px solid var(--dash-border-strong, #ddd5c9)", borderRadius: "8px", background: "var(--dash-surface, #fff)", cursor: "pointer" }}
                />
                <input
                  className="shopifyInput"
                  style={{ width: "120px", fontFamily: "monospace" }}
                  value={form.accentColor}
                  onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value }))}
                />
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    title={preset.name}
                    onClick={() => setForm((p) => ({ ...p, accentColor: preset.hex }))}
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "999px",
                      background: preset.hex,
                      border: form.accentColor.toUpperCase() === preset.hex ? "2px solid #141413" : "1px solid #ddd5c9",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label className="shopifyFieldLabel">
              Email Sender Name
              <input
                className="shopifyInput"
                value={form.emailSenderName}
                onChange={(e) => setForm((p) => ({ ...p, emailSenderName: e.target.value }))}
              />
            </label>
            <label className="shopifyFieldLabel">
              Reply-To Support Email
              <input
                className="shopifyInput"
                type="email"
                placeholder="support@yourdomain.com"
                value={form.replyToEmail}
                onChange={(e) => setForm((p) => ({ ...p, replyToEmail: e.target.value }))}
              />
            </label>
          </div>

          <label className="shopifyFieldLabel">
            Invoice &amp; Packing Slip Footer Note
            <input
              className="shopifyInput"
              value={form.invoiceFooter}
              onChange={(e) => setForm((p) => ({ ...p, invoiceFooter: e.target.value }))}
            />
          </label>

          <label className="shopifyFieldLabel">
            Custom White-Label Domain
            <input
              className="shopifyInput"
              placeholder="e.g. shop.yourbrand.com"
              value={form.customDomain}
              onChange={(e) => setForm((p) => ({ ...p, customDomain: e.target.value }))}
            />
          </label>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              padding: "10px 12px",
              borderRadius: "10px",
              border: "1px solid var(--dash-border, #e9e2d8)",
              background: form.hidePoweredBy ? "var(--dash-accent-soft, #fbf1eb)" : "var(--dash-surface-2, #faf8f4)",
              fontSize: "13px",
              color: "var(--dash-ink, #141413)",
              cursor: "pointer",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={form.hidePoweredBy}
                onChange={(e) => setForm((p) => ({ ...p, hidePoweredBy: e.target.checked }))}
              />
              Hide &quot;Powered by CommerceOS&quot; badge on customer-facing portals (White-Label mode)
            </span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: "999px",
                background: form.hidePoweredBy ? "#c4511f" : "var(--dash-border, #e9e2d8)",
                color: form.hidePoweredBy ? "#ffffff" : "var(--dash-muted, #52504b)",
                whiteSpace: "nowrap",
              }}
            >
              {form.hidePoweredBy ? "White-Label Active" : "Badge Shown"}
            </span>
          </label>

          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <button type="submit" className="shopifyBtnPrimary" disabled={saving}>
              {saving ? "Saving..." : "Save White-Label Branding"}
            </button>
          </div>
        </form>

        {/* Right Column: Live Preview + Custom Domain DNS Verification + Public Portal URLs */}
        <div style={{ display: "grid", gap: "16px", alignContent: "start" }}>
          {/* Live Brand Preview */}
          <section className="adminCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--dash-muted, #65635d)", textTransform: "uppercase" }}>
                Live Customer Portal Preview
              </div>
              <span style={{ fontSize: "11px", color: "var(--dash-muted, #77746d)" }}>
                {form.customDomain || "Default storefront URL"}
              </span>
            </div>

            <div style={{ border: "1px solid var(--dash-border, #e9e2d8)", borderRadius: "12px", overflow: "hidden", background: "var(--dash-surface-2, #fafafc)" }}>
              {/* Browser Tab Strip with Favicon */}
              <div
                style={{
                  background: "var(--dash-surface-2, #faf8f4)",
                  borderBottom: "1px solid var(--dash-border, #e9e2d8)",
                  padding: "7px 12px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "var(--dash-surface, #ffffff)",
                    border: "1px solid var(--dash-border, #e9e2d8)",
                    borderRadius: "6px",
                    padding: "4px 10px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    color: "var(--dash-ink, #141413)",
                    maxWidth: "240px",
                  }}
                >
                  {realFavicon ? (
                    <img
                      src={realFavicon}
                      alt="Favicon preview"
                      style={{ width: "14px", height: "14px", objectFit: "contain", borderRadius: "3px" }}
                    />
                  ) : (
                    <Globe size={13} color="#979289" />
                  )}
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {form.brandName || "Storefront Title"}
                  </span>
                </div>
                {!realFavicon && (
                  <span style={{ fontSize: "11px", color: "var(--dash-faint, #979289)" }}>No favicon set</span>
                )}
              </div>

              {/* Storefront Header Preview */}
              <div
                style={{
                  background: "var(--dash-surface, #ffffff)",
                  borderBottom: "1px solid var(--dash-border, #e9e2d8)",
                  padding: "14px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                  {realLogo ? (
                    <img
                      src={realLogo}
                      alt={form.brandName || "Brand logo"}
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "8px",
                        objectFit: "contain",
                        border: "1px solid var(--dash-border, #e9e2d8)",
                        background: "var(--dash-surface, #ffffff)",
                        padding: "3px",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "8px",
                        border: "1px dashed var(--dash-border-strong, #ddd5c8)",
                        background: "var(--dash-surface-2, #faf8f4)",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "13px",
                        fontWeight: 800,
                        color: activeAccent,
                      }}
                      title="No logo uploaded yet"
                    >
                      {(form.brandName || "B").slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--dash-ink, #141413)" }}>
                      {form.brandName || "Unnamed Brand"}
                    </div>
                    <div style={{ fontSize: "11.5px", color: form.tagline ? "var(--dash-muted, #65635d)" : "var(--dash-faint, #a8a298)" }}>
                      {form.tagline || "No tagline configured"}
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    background: activeAccent,
                    color: "#ffffff",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    fontSize: "12px",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                  }}
                >
                  Shop Now
                </span>
              </div>

              {/* Portal Footer Preview */}
              <div
                style={{
                  padding: "12px 16px",
                  fontSize: "12px",
                  color: "var(--dash-muted, #65635d)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <span>{form.invoiceFooter || "No footer note configured"}</span>
                {!form.hidePoweredBy ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "11px",
                      color: "var(--dash-muted, #77746d)",
                      padding: "2px 8px",
                      borderRadius: "999px",
                      border: "1px solid var(--dash-border, #e9e2d8)",
                      background: "var(--dash-surface, #ffffff)",
                    }}
                  >
                    <Sparkles size={10} /> Powered by CommerceOS
                  </span>
                ) : (
                  <span style={{ fontSize: "11px", color: "var(--dash-accent-ink, #c4511f)", fontWeight: 600 }}>
                    White-label footer (badge hidden)
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Custom Domain DNS Setup */}
          <section className="adminCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Globe size={16} color={activeAccent} />
                <h3 style={{ margin: 0, fontSize: "15px", color: "var(--dash-ink, #141413)" }}>Custom Domain DNS</h3>
              </div>
              {form.customDomain && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "3px 10px",
                    borderRadius: "999px",
                    fontSize: "11.5px",
                    fontWeight: 700,
                    background: domainMeta.domainVerified ? "var(--dash-accent-soft, #fbf1eb)" : "var(--dash-accent-soft, #fbf1eb)",
                    color: domainMeta.domainVerified ? "var(--dash-accent-ink, #9a3d15)" : "var(--dash-accent-ink, #9a3d15)",
                    border: `1px solid ${domainMeta.domainVerified ? "#f4d9ca" : "#f7e3d7"}`,
                  }}
                >
                  <ShieldCheck size={12} /> {domainMeta.domainVerified ? "Verified" : "Pending DNS"}
                </span>
              )}
            </div>

            {!form.customDomain ? (
              <p style={{ margin: 0, fontSize: "12.5px", color: "var(--dash-muted, #65635d)" }}>
                Enter and save a custom domain (e.g. <code>shop.yourbrand.com</code>) on the left to generate your DNS CNAME and TXT verification records.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "10px", fontSize: "12.5px" }}>
                <div style={{ background: "var(--dash-surface-2, #faf8f4)", border: "1px solid var(--dash-border, #e9e2d8)", borderRadius: "8px", padding: "10px 12px" }}>
                  <div style={{ fontWeight: 700, color: "var(--dash-ink, #141413)" }}>1. CNAME Record</div>
                  <div style={{ fontFamily: "monospace", marginTop: "4px", color: "var(--dash-ink-2, #353431)" }}>
                    Host: <b>{form.customDomain}</b> &rarr; Target: <b>{domainMeta.cnameTarget}</b>
                  </div>
                </div>
                {domainMeta.domainVerificationToken && (
                  <div style={{ background: "var(--dash-surface-2, #faf8f4)", border: "1px solid var(--dash-border, #e9e2d8)", borderRadius: "8px", padding: "10px 12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <b style={{ color: "var(--dash-ink, #141413)" }}>2. TXT Verification Record</b>
                      <button
                        type="button"
                        className="shopifyRowBtn"
                        style={{ padding: "2px 8px", fontSize: "11px" }}
                        onClick={() => copyValue("txt", domainMeta.domainVerificationToken)}
                      >
                        <Copy size={11} /> {copiedKey === "txt" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <div style={{ fontFamily: "monospace", marginTop: "4px", wordBreak: "break-all", color: "var(--dash-ink-2, #353431)" }}>
                      Host: <b>_commerceos.{form.customDomain}</b><br />
                      Value: <b>{domainMeta.domainVerificationToken}</b>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  className="shopifyRowBtn primary"
                  disabled={verifying}
                  onClick={handleVerifyDns}
                  style={{ justifySelf: "start" }}
                >
                  {verifying ? <Loader2 size={13} /> : <RefreshCw size={13} />}
                  {verifying ? "Checking DNS..." : "Verify Custom Domain DNS"}
                </button>
              </div>
            )}
          </section>

          {/* Customer-Facing Portal Links */}
          <section className="adminCard" style={{ padding: "18px", display: "grid", gap: "10px" }}>
            <h3 style={{ margin: 0, fontSize: "15px", color: "var(--dash-ink, #141413)" }}>Customer-Facing White-Label Portals</h3>
            {[
              ...(portalLinks.storefrontPath
                ? [{ key: "storefront", label: "Hosted Storefront & Landing Page", path: portalLinks.storefrontPath }]
                : []),
              { key: "returns", label: "Self-Service Returns & Exchanges Portal", path: portalLinks.returnsPath },
              { key: "track", label: "Public Order Tracking Portal", path: portalLinks.trackingPath },
            ].map((item) => {
              const fullUrl = item.path ? `${origin}${item.path}` : "";
              return (
                <div
                  key={item.key}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 12px",
                    border: "1px solid var(--dash-border, #e9e2d8)",
                    borderRadius: "8px",
                    background: "var(--dash-surface-2, #fafafc)",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--dash-ink, #141413)" }}>{item.label}</div>
                    <div style={{ fontSize: "11.5px", fontFamily: "monospace", color: activeAccent, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {item.path}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      className="shopifyRowBtn"
                      onClick={() => copyValue(item.key, fullUrl)}
                    >
                      {copiedKey === item.key ? <CheckCircle2 size={12} /> : <Copy size={12} />}
                    </button>
                    {item.path && (
                      <a
                        href={item.path}
                        target="_blank"
                        rel="noreferrer"
                        className="shopifyRowBtn primary"
                        style={{ textDecoration: "none" }}
                      >
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
