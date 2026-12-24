"use client";

import "../../app/storefront-pages.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText, MapPin, RotateCcw, ShoppingBag, Sparkles, User } from "lucide-react";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { storeTitle } from "../../lib/storeTitle";
import { onColour, shellDesign } from "../../lib/storeDesign";
import { useStoreBase } from "./StoreBase";
import { useStoreCart } from "./storeCart";
import { StoreSwitcher, StoreTracking, useStoreOffers } from "./StoreExtras";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { t, translateAll } from "../../lib/storeI18n";
import { sized } from "../../lib/storeImage";
import { pageSettings } from "../../lib/storePages";
import StoreSideCart, { openSideCart } from "./StoreSideCart";
import { NewsletterForm } from "./StoreSignups";
import { WishlistLink } from "./storeWishlist";

/** Link typed by the merchant: #anchor, /path, full URL, or a page of this store ("pages/about-us"). */
/** Address for a link typed by the merchant. "#catalog" is the product list on the home page; without one, the products page. */
export function resolveStoreLink(base, rawHref = "", store = null) {
  const href = String(rawHref || "").trim();
  const sections = store?.homepageSections || [];
  if (href === "#catalog" && store?.homeAuto === false && !sections.some((s) => s?.type === "featured_products" && s.visible !== false)) return `${base}/products`;
  if (!href) return base || "/";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(href) || href.startsWith("#") || href.startsWith("/")) return href;
  return `${base}/${href.replace(/^\/+/, "")}`;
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

/** `products`: the open catalog, on pages where the cart may open at the side. */
export default function StorefrontShell({ slug, store, pages = [], title = "", products = null, preview = false, children }) {
  const brand = store?.branding || {};
  const brandName = brand.brandName || store?.name || t("Storefront");
  const tagline = brand.tagline || "";
  const accent = /^#[0-9a-fA-F]{6}$/.test(brand.accentColor || "") ? brand.accentColor : "#c4511f";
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
  const accentInk = onColour(accent);
  // Pages inside the shell take their colours from these, so cart, checkout etc. follow the theme.
  const mix = (colour, percent) => `color-mix(in srgb, ${colour} ${percent}%, ${pageBg})`;
  const darkPage = themed && onColour(pageBg) === "#ffffff";
  const palette = {
    "--sf-ink": ink,
    "--sf-page": pageBg,
    "--sf-accent": accent,
    "--sf-on-accent": accentInk,
    ...(themed
      ? {
          "--sf-card": mix("#ffffff", darkPage ? 9 : 55),
          "--sf-soft": mix(ink, 6),
          "--sf-tint": mix(accent, 10),
          "--sf-line": line,
          "--sf-line-strong": `color-mix(in srgb, ${ink} 28%, transparent)`,
          "--sf-ink-2": mix(ink, 84),
          "--sf-muted": mutedInk,
        }
      : {}),
  };
  const realLogo = resolveRealAssetUrl(store?.logoUrl);
  const realFavicon = resolveRealAssetUrl(brand.faviconUrl);
  const hidePoweredBy = Boolean(brand.hidePoweredBy);
  const announcements = Array.isArray(store?.announcements) ? store.announcements : [];
  const { count: cartCount } = useStoreCart(slug);
  const { message: offerMessage, offers } = useStoreOffers(slug, store);
  const cartPage = translateAll(pageSettings(store, "cart"));
  const sideCart = Boolean(products) && cartPage.showSideCart;
  const extras = pageSettings(store, "products"); // switches for the parts that are on every page
  const lang = store?.language?.current;
  const wholesale = store?.wholesale;
  const announcementText = announcements[0]
    ? (typeof announcements[0] === "string" ? announcements[0] : announcements[0]?.text || "")
    : "";
  const baseHref = useStoreBase(slug);
  // Fonts, button shape and menus from Online store → Themes.
  const design = shellDesign(store?.design, store?.theme?.id);
  const headerMenu = store?.menu?.header || [];
  const footerMenu = store?.menu?.footer || [];
  const menuHref = (href) => {
    if (String(href).trim() === "#catalog") return `${baseHref}/products`;
    const url = resolveStoreLink(baseHref, href);
    return url.startsWith("#") ? `${baseHref || "/"}${url}` : url; // anchors live on the home page
  };

  useEffect(() => {
    if (!store) return;
    const fullTitle = storeTitle({ ...store?.seo, title, brandName });
    // Next.js may write the platform's own title after this runs, so keep the store's in place.
    const keepTitle = () => {
      if (fullTitle && document.title !== fullTitle) document.title = fullTitle;
    };
    keepTitle();
    const titleWatch = new MutationObserver(keepTitle);
    titleWatch.observe(document.head, { childList: true, subtree: true, characterData: true });
    if (realFavicon) {
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = realFavicon;
    }
    return () => titleWatch.disconnect();
  }, [store, brandName, realFavicon, title]);

  useEffect(() => {
    if (!lang) return undefined;
    const before = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = before;
    };
  }, [lang]);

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
        fontFamily: design.bodyFont || '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        ...palette,
        ...(design.buttonRadius ? { "--sf-radius": design.buttonRadius } : {}),
      }}
      className="sfShell"
      lang={lang}
      dir={store?.language?.dir}
    >
      <StoreTracking slug={slug} store={store} />
      {offerMessage && <div className="sfBar">{t(offerMessage)}</div>}
      {wholesale && (
        <div className="sfBar">
          {t("Wholesale prices: {name}", { name: wholesale.name })}
          {wholesale.minOrderMinor > 0 && <> · {t("Wholesale prices start at an order of {amount}.", { amount: formatTenantMoney(wholesale.minOrderMinor / 100, store.currencyCode) })}</>}
        </div>
      )}
      {design.fontHref && <link rel="stylesheet" href={design.fontHref} />}
      {design.headingFont && <style>{`.sfShell h1,.sfShell h2,.sfShell h3{font-family:${design.headingFont}${design.headingWeight ? `;font-weight:${design.headingWeight}!important` : ""}}`}</style>}
      {announcementText && (
        <div
          data-mm-announce=""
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
                src={sized(realLogo, 160)}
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

          <nav data-mm-menu="" style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap", fontSize: "13.5px", fontWeight: 600 }}>
            {headerMenu.map((l, i) => (
              <Link key={i} href={menuHref(l.href)} style={{ color: navInk, textDecoration: "none" }}>
                {l.label}
              </Link>
            ))}
            {!headerMenu.length && (
              <>
                <Link href={`${baseHref}/products`} style={{ color: navInk, textDecoration: "none" }}>
                  {t("Shop")}
                </Link>
                <Link href={`${baseHref}/blog`} style={{ color: navInk, textDecoration: "none" }}>
                  {t("Blog")}
                </Link>
              </>
            )}
            {!headerMenu.length && aboutPage && (
              <Link href={`${baseHref}/pages/${aboutPage.handle}`} style={{ color: navInk, textDecoration: "none" }}>
                {aboutPage.title}
              </Link>
            )}
            {!headerMenu.length && faqPage && (
              <Link href={`${baseHref}/pages/${faqPage.handle}`} style={{ color: navInk, textDecoration: "none" }}>
                {t("FAQs")}
              </Link>
            )}
            <Link href="/track" style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <MapPin size={14} /> {t("Track Order")}
            </Link>
            <Link href={`${baseHref}/account`} style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <User size={14} /> {t("Account")}
            </Link>
            {extras.showWishlist && <WishlistLink slug={slug} href={`${baseHref}/wishlist`} style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }} />}
            <Link href="/returns" style={{ color: mutedInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <RotateCcw size={14} /> {t("Returns")}
            </Link>
            <StoreSwitcher slug={slug} store={store} />
            <Link
              href={`${baseHref}/cart`}
              aria-label={t("Cart, {n} items", { n: cartCount })}
              aria-haspopup={sideCart ? "dialog" : undefined}
              onClick={(e) => {
                if (!sideCart || e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                openSideCart(slug);
              }}
              style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "999px", background: accent, color: accentInk, textDecoration: "none" }}
            >
              <ShoppingBag size={15} /> {t("Cart")}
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
      {sideCart && <StoreSideCart slug={slug} base={baseHref} store={store} page={cartPage} products={products} offers={offers} />}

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
              {t("Storefront")}
            </strong>
            {footerMenu.map((l, i) => (
              <Link key={i} href={menuHref(l.href)} style={{ fontSize: "13px", color: navInk, textDecoration: "none" }}>
                {l.label}
              </Link>
            ))}
            <Link href={`${baseHref}/products`} style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ShoppingBag size={13} /> {t("All products")}
            </Link>
            <Link href={`${baseHref}/blog`} style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <BookOpen size={13} /> {t("Journal & Blog")}
            </Link>
          </div>

          <div style={{ display: "grid", gap: "8px", alignContent: "start" }}>
            <strong style={{ fontSize: "12.5px", textTransform: "uppercase", letterSpacing: "0.06em", color: mutedInk }}>
              {t("Pages & Support")}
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
              <ArrowRight size={13} /> {t("Track Order")}
            </Link>
            <Link href="/returns" style={{ fontSize: "13px", color: navInk, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ArrowRight size={13} /> {t("Self-Service Returns")}
            </Link>
          </div>
          {extras.showNewsletter && <NewsletterForm slug={slug} preview={preview} />}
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
          <span>© {new Date().getFullYear()} {brandName}. {t("All rights reserved.")}</span>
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
