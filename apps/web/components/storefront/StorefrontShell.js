"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText, MapPin, RotateCcw, ShoppingBag, Sparkles, User } from "lucide-react";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { useStoreBase } from "./StoreBase";
import { useStoreCart } from "./storeCart";

/** Black or white, whichever reads better on the accent colour. */
function accentForeground(hexColor) {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(hexColor.slice(k, k + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.62 ? "#111111" : "#ffffff";
}

export function StorefrontSkeleton() {
  return (
    <div style={{ minHeight: "100vh", background: "#fafafc", padding: "0 0 64px" }} aria-busy="true">
      <div style={{ background: "#ffffff", borderBottom: "1px solid #e5e8f0", padding: "16px 24px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="adminSkeleton" style={{ width: 38, height: 38, borderRadius: 10 }} />
            <div style={{ display: "grid", gap: 6 }}>
              <div className="adminSkeleton" style={{ width: 140, height: 15 }} />
              <div className="adminSkeleton" style={{ width: 96, height: 11 }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            <div className="adminSkeleton" style={{ width: 64, height: 14 }} />
            <div className="adminSkeleton" style={{ width: 64, height: 14 }} />
            <div className="adminSkeleton" style={{ width: 64, height: 14 }} />
          </div>
        </div>
      </div>
      <div style={{ maxWidth: 1180, margin: "28px auto 0", padding: "0 24px", display: "grid", gap: 28 }}>
        <div className="adminSkeleton" style={{ height: 340, borderRadius: 18 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 18 }}>
          <div className="adminSkeleton" style={{ height: 280, borderRadius: 14 }} />
          <div className="adminSkeleton" style={{ height: 280, borderRadius: 14 }} />
          <div className="adminSkeleton" style={{ height: 280, borderRadius: 14 }} />
        </div>
      </div>
    </div>
  );
}

export default function StorefrontShell({ slug, store, pages = [], children }) {
  const brand = store?.branding || {};
  const brandName = brand.brandName || store?.name || "Storefront";
  const tagline = brand.tagline || "";
  const accent = /^#[0-9a-fA-F]{6}$/.test(brand.accentColor || "") ? brand.accentColor : "#008060";
  // Colours from Online store → Themes (falls back to the default light design).
  const themeColors = store?.theme?.colors || {};
  const hex = (v) => (/^#[0-9a-fA-F]{6}$/.test(v || "") ? v : "");
  const themed = Boolean(hex(themeColors.background) || hex(themeColors.text));
  const pageBg = hex(themeColors.background) || "#fafafc";
  const ink = hex(themeColors.text) || "#11141c";
  const surface = themed ? pageBg : "#ffffff";
  const line = themed ? `color-mix(in srgb, ${ink} 14%, transparent)` : "#e5e8f0";
  const navInk = themed ? ink : "#2d3444";
  const mutedInk = themed ? `color-mix(in srgb, ${ink} 68%, ${pageBg})` : "#5a6376";
  const accentInk = accentForeground(accent);
  const realLogo = resolveRealAssetUrl(store?.logoUrl);
  const realFavicon = resolveRealAssetUrl(brand.faviconUrl);
  const hidePoweredBy = Boolean(brand.hidePoweredBy);
  const announcements = Array.isArray(store?.announcements) ? store.announcements : [];
  const { count: cartCount } = useStoreCart(slug);
  const announcementText = announcements[0]
    ? (typeof announcements[0] === "string" ? announcements[0] : announcements[0]?.text || "")
    : "";
  const baseHref = useStoreBase(slug);

  useEffect(() => {
    if (!store) return;
    const suffix = store?.seo?.titleSuffix || "";
    const titleBase = store?.seo?.homeTitle || brandName;
    if (titleBase) {
      document.title = suffix && !titleBase.includes(suffix) ? `${titleBase}${suffix}` : titleBase;
    }
    if (realFavicon) {
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = realFavicon;
    }
  }, [store, brandName, realFavicon]);

  const publishedPages = Array.isArray(pages) ? pages : [];
  const faqPage = publishedPages.find((p) => p.handle === "faqs" || p.handle === "faq");
  const aboutPage = publishedPages.find((p) => p.handle === "about-us" || p.handle === "about");

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: pageBg,
        color: ink,
        fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      {announcementText && (
        <div
          style={{
            background: accent,
            color: accentInk,
            textAlign: "center",
            padding: "8px 16px",
            fontSize: "12.5px",
            fontWeight: 600,
          }}
        >
          {announcementText}
        </div>
      )}

      <header
        style={{
          background: surface,
          borderBottom: `1px solid ${line}`,
          position: "sticky",
          top: 0,
          zIndex: 40,
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: "0 auto",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <Link href={baseHref || "/"} style={{ display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", color: "inherit" }}>
            {realLogo ? (
              <img
                src={realLogo}
                alt={brandName}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  objectFit: "contain",
                  background: "#ffffff",
                  border: `1px solid ${line}`,
                  padding: "3px",
                }}
              />
            ) : (
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: "#f4f6fb",
                  border: `1px solid ${line}`,
                  color: accent,
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 800,
                  fontSize: "16px",
                }}
              >
                {brandName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div style={{ fontSize: "16px", fontWeight: 750, color: ink, letterSpacing: "-0.02em" }}>
                {brandName}
              </div>
              {tagline && (
                <div style={{ fontSize: "12px", color: mutedInk }}>{tagline}</div>
              )}
            </div>
          </Link>

          <nav style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap", fontSize: "13.5px", fontWeight: 600 }}>
            <Link href={baseHref ? `${baseHref}#catalog` : "/#catalog"} style={{ color: navInk, textDecoration: "none" }}>
              Shop
            </Link>
            <Link href={`${baseHref}/blog`} style={{ color: navInk, textDecoration: "none" }}>
              Blog
            </Link>
            {aboutPage && (
              <Link href={`${baseHref}/pages/${aboutPage.handle}`} style={{ color: navInk, textDecoration: "none" }}>
                {aboutPage.title}
              </Link>
            )}
            {faqPage && (
              <Link href={`${baseHref}/pages/${faqPage.handle}`} style={{ color: navInk, textDecoration: "none" }}>
                FAQs
              </Link>
            )}
            <Link href="/track" style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <MapPin size={14} /> Track Order
            </Link>
            <Link href={`${baseHref}/account`} style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <User size={14} /> Account
            </Link>
            <Link href="/returns" style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <RotateCcw size={14} /> Returns
            </Link>
            <Link
              href={`${baseHref}/cart`}
              aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
              style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "999px", background: accent, color: accentInk, textDecoration: "none" }}
            >
              <ShoppingBag size={15} /> Cart
              {cartCount > 0 && (
                <span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 999, background: accentInk, color: accent, fontSize: 11.5, fontWeight: 800, display: "inline-grid", placeItems: "center" }}>
                  {cartCount}
                </span>
              )}
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer style={{ background: surface, borderTop: `1px solid ${line}`, marginTop: "64px" }}>
        <div
          style={{
            maxWidth: 1180,
            margin: "0 auto",
            padding: "36px 24px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "24px",
          }}
        >
          <div style={{ display: "grid", gap: "8px", alignContent: "start" }}>
            <strong style={{ fontSize: "15px", color: ink }}>{brandName}</strong>
            {tagline && <p style={{ margin: 0, fontSize: "13px", color: mutedInk, lineHeight: 1.5 }}>{tagline}</p>}
            {store?.supportEmail && (
              <span style={{ fontSize: "12.5px", color: mutedInk }}>{store.supportEmail}</span>
            )}
          </div>

          <div style={{ display: "grid", gap: "8px", alignContent: "start" }}>
            <strong style={{ fontSize: "12.5px", textTransform: "uppercase", letterSpacing: "0.06em", color: mutedInk }}>
              Storefront
            </strong>
            <Link href={baseHref || "/"} style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ShoppingBag size={13} /> Featured Catalog
            </Link>
            <Link href={`${baseHref}/blog`} style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <BookOpen size={13} /> Journal &amp; Blog
            </Link>
          </div>

          <div style={{ display: "grid", gap: "8px", alignContent: "start" }}>
            <strong style={{ fontSize: "12.5px", textTransform: "uppercase", letterSpacing: "0.06em", color: mutedInk }}>
              Pages &amp; Support
            </strong>
            {publishedPages.map((pg) => (
              <Link
                key={pg.id || pg.handle}
                href={`${baseHref}/pages/${pg.handle}`}
                style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <FileText size={13} /> {pg.title}
              </Link>
            ))}
            <Link href="/track" style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ArrowRight size={13} /> Track Order
            </Link>
            <Link href="/returns" style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ArrowRight size={13} /> Self-Service Returns
            </Link>
          </div>
        </div>

        <div
          style={{
            borderTop: `1px solid ${line}`,
            padding: "14px 24px",
            maxWidth: 1180,
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            fontSize: "12px",
            color: mutedInk,
          }}
        >
          <span>© {new Date().getFullYear()} {brandName}. All rights reserved.</span>
          {!hidePoweredBy && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 10px",
                borderRadius: "999px",
                border: `1px solid ${line}`,
                background: pageBg,
                color: mutedInk,
                fontWeight: 600,
              }}
            >
              <Sparkles size={11} color={accent} /> Powered by CommerceOS
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
