"use client";

import { useStoreBase } from "./StoreBase";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  FileText,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
} from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages, isSampleProduct, resolveRealAssetUrl } from "../../lib/brandHelpers";
import StorefrontShell, { StorefrontSkeleton } from "./StorefrontShell";
import { useStoreCart } from "./storeCart";
import { THEMES } from "../landing/themesData";

const THEME_IDS = new Set(THEMES.map((t) => t.id));

export function useStorefrontBootstrap(slug) {
  const [data, setData] = useState(null);
  const [blogPosts, setBlogPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    Promise.all([
      fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/bootstrap`, { cache: "no-store" }),
      fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/blog`, { cache: "no-store" }).catch(() => null),
    ])
      .then(async ([bootRes, blogRes]) => {
        const bootJson = await bootRes.json().catch(() => ({}));
        if (!bootRes.ok) throw new Error(bootJson?.error?.message || bootJson?.error || "Storefront not found.");
        const blogJson = blogRes && blogRes.ok ? await blogRes.json().catch(() => ({})) : { posts: [] };
        if (!alive) return;
        setData(bootJson);
        setBlogPosts(Array.isArray(blogJson.posts) ? blogJson.posts : []);
      })
      .catch((err) => {
        if (alive) setError(err.message || "Unable to load storefront.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  return { data, blogPosts, loading, error };
}

function resolveStoreLink(base, rawHref = "") {
  const href = String(rawHref || "").trim();
  if (!href) return base || "/";
  if (/^https?:\/\//i.test(href) || href.startsWith("#") || href.startsWith("/")) return href;
  return `${base}/${href.replace(/^\/+/, "")}`;
}

function ProductCard({ product, slug, currency, accent }) {
  const base = useStoreBase(slug);
  const images = getRealProductImages(product);
  const img = images[0] || "";
  const hasStock = Boolean(product.inStock) && Number(product.availableStock || 0) > 0;
  const priceDisplay = formatTenantMoney(Number(product.price || 0), product.currencyCode || currency);
  const compareDisplay =
    product.compareAtPrice && Number(product.compareAtPrice) > Number(product.price || 0)
      ? formatTenantMoney(Number(product.compareAtPrice), product.currencyCode || currency)
      : "";

  return (
    <Link
      href={`${base}/products/${encodeURIComponent(product.slug)}`}
      style={{
        textDecoration: "none",
        color: "inherit",
        background: "#ffffff",
        border: "1px solid #e5e8f0",
        borderRadius: "14px",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transition: "transform 0.15s ease, box-shadow 0.15s ease",
      }}
    >
      <div style={{ aspectRatio: "4 / 3", background: "#f4f6fb", position: "relative", overflow: "hidden" }}>
        {img ? (
          <img src={img} alt={product.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#8a93a6" }}>
            <Package size={28} />
          </div>
        )}
        {product.onSale && product.discountPercent > 0 && (
          <span
            style={{
              position: "absolute",
              top: 10,
              left: 10,
              background: accent,
              color: "#ffffff",
              fontSize: "11px",
              fontWeight: 700,
              padding: "3px 9px",
              borderRadius: "999px",
            }}
          >
            Save {product.discountPercent}%
          </span>
        )}
      </div>

      <div style={{ padding: "14px 16px", display: "grid", gap: "8px", flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: accent }}>
            {product.category || "Featured"}
          </span>
          <span
            style={{
              fontSize: "11px",
              fontWeight: 650,
              padding: "2px 8px",
              borderRadius: "999px",
              background: hasStock ? "#ecf6f3" : "#fef2f2",
              color: hasStock ? "#006e52" : "#b91c1c",
            }}
          >
            {hasStock ? `${product.availableStock} in stock` : "Out of stock"}
          </span>
        </div>

        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#11141c", lineHeight: 1.35 }}>
          {product.title}
        </h3>

        <div style={{ display: "flex", alignItems: "baseline", gap: "8px", marginTop: "auto", paddingTop: "4px" }}>
          <strong style={{ fontSize: "16px", fontWeight: 800, color: "#11141c" }}>{priceDisplay}</strong>
          {compareDisplay && (
            <span style={{ fontSize: "12.5px", color: "#8a93a6", textDecoration: "line-through" }}>{compareDisplay}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

function FaqAccordion({ items = [], accent }) {
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <div style={{ display: "grid", gap: "10px" }}>
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={idx}
            style={{
              background: "#ffffff",
              border: `1px solid ${isOpen ? accent : "#e5e8f0"}`,
              borderRadius: "12px",
              overflow: "hidden",
            }}
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              style={{
                width: "100%",
                padding: "16px 18px",
                background: "transparent",
                border: "none",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                textAlign: "left",
                cursor: "pointer",
                fontSize: "15px",
                fontWeight: 700,
                color: "#11141c",
              }}
            >
              <span>{item.q}</span>
              <ChevronDown
                size={16}
                color={isOpen ? accent : "#6b7488"}
                style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s ease", flexShrink: 0 }}
              />
            </button>
            {isOpen && (
              <div style={{ padding: "0 18px 16px", fontSize: "14px", color: "#465066", lineHeight: 1.6 }}>
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function StorefrontHomeView({ slug }) {
  const base = useStoreBase(slug);
  const { data, blogPosts, loading, error } = useStorefrontBootstrap(slug);
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const products = useMemo(() => {
    const raw = Array.isArray(data?.products) ? data.products : [];
    return raw.filter((p) => !isSampleProduct(p));
  }, [data?.products]);

  const categories = useMemo(() => {
    const set = new Set();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return ["ALL", ...Array.from(set)];
  }, [products]);

  if (loading) return <StorefrontSkeleton />;
  if (error || !data?.store) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px", background: "#fafafc" }}>
        <div style={{ maxWidth: 440, background: "#ffffff", border: "1px solid #e5e8f0", borderRadius: 16, padding: 32, textAlign: "center" }}>
          <h1 style={{ margin: "0 0 8px", fontSize: 22 }}>Storefront Unavailable</h1>
          <p style={{ margin: "0 0 20px", fontSize: 14, color: "#5a6376" }}>{error || "We could not find this store."}</p>
          <Link href="/" className="shopifyBtnPrimary" style={{ textDecoration: "none" }}>Back to MadeMinds</Link>
        </div>
      </main>
    );
  }

  // Theme picked in Online store → Themes: the home page is that theme, filled with this store's products.
  const themeId = data.store.theme?.id;
  if (THEME_IDS.has(themeId)) {
    const src = `/theme-runtime/${themeId}/${encodeURIComponent(data.store.publicSlug || slug)}?base=${encodeURIComponent(base)}`;
    return (
      <iframe
        key={src}
        src={src}
        title={data.store.branding?.brandName || data.store.name || "Store"}
        style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, display: "block", background: "#ffffff" }}
        allow="fullscreen"
      />
    );
  }

  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";
  const hero = store.hero || {};
  const heroImg = resolveRealAssetUrl(hero.desktopImage);
  const sections = (Array.isArray(store.homepageSections) ? store.homepageSections : []).filter((s) => s && s.visible !== false);
  const filteredProducts =
    selectedCategory === "ALL" ? products : products.filter((p) => (p.category || "Featured") === selectedCategory);
  const hasExplicitFeaturedSection = sections.some((s) => s.type === "featured_products");

  return (
    <StorefrontShell slug={slug} store={store} pages={pages}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px 0", display: "grid", gap: "48px" }}>
        {/* Hero Banner */}
        {hero.enabled !== false && (
          <section
            style={{
              position: "relative",
              borderRadius: "20px",
              overflow: "hidden",
              border: "1px solid #e5e8f0",
              background: "#161b26",
              minHeight: "360px",
              display: "grid",
              alignItems: "center",
            }}
          >
            {heroImg && (
              <img
                src={heroImg}
                alt={hero.heading || store.name}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  opacity: Math.max(0.25, 1 - Number(hero.overlayIntensity ?? 35) / 100),
                }}
              />
            )}
            <div
              style={{
                position: "relative",
                zIndex: 1,
                padding: "48px 40px",
                maxWidth: hero.textAlignment === "center" ? "760px" : "640px",
                margin: hero.textAlignment === "center" ? "0 auto" : undefined,
                textAlign: hero.textAlignment === "center" ? "center" : "left",
                color: "#ffffff",
                display: "grid",
                gap: "14px",
              }}
            >
              {(hero.eyebrow || store?.branding?.tagline) && (
                <span style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#d1fae5" }}>
                  {hero.eyebrow || store.branding.tagline}
                </span>
              )}
              <h1 style={{ margin: 0, fontSize: "clamp(28px, 4vw, 44px)", fontWeight: 800, lineHeight: 1.12, letterSpacing: "-0.025em" }}>
                {hero.heading || `Welcome to ${store?.branding?.brandName || store.name}`}
              </h1>
              <p style={{ margin: 0, fontSize: "15.5px", lineHeight: 1.6, color: "rgba(255,255,255,0.88)" }}>
                {hero.supportingText || "Thoughtfully crafted essentials with direct studio pricing and fast tracked delivery."}
              </p>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: hero.textAlignment === "center" ? "center" : "flex-start", paddingTop: "6px" }}>
                <a
                  href={resolveStoreLink(base, hero.primaryButtonLink || "#catalog")}
                  style={{
                    background: accent,
                    color: "#ffffff",
                    padding: "11px 22px",
                    borderRadius: "10px",
                    fontSize: "14px",
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  {hero.primaryButtonText || "Shop Catalog"} <ArrowRight size={15} />
                </a>
                {hero.secondaryButtonText && (
                  <Link
                    href={resolveStoreLink(base, hero.secondaryButtonLink || "pages/about-us")}
                    style={{
                      background: "rgba(255,255,255,0.14)",
                      color: "#ffffff",
                      border: "1px solid rgba(255,255,255,0.3)",
                      padding: "11px 20px",
                      borderRadius: "10px",
                      fontSize: "14px",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    {hero.secondaryButtonText}
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Modular Landing Page Sections */}
        {sections.map((sec, idx) => {
          if (sec.type === "featured_products") {
            const limit = Math.max(1, Number(sec.limit || 6));
            return (
              <section key={sec.id || idx} id="catalog" style={{ display: "grid", gap: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
                  <div>
                    {sec.eyebrow && <div style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>{sec.eyebrow}</div>}
                    <h2 style={{ margin: "4px 0 0", fontSize: "24px", fontWeight: 800, letterSpacing: "-0.02em" }}>{sec.heading || "Featured Products"}</h2>
                    {sec.subtitle && <p style={{ margin: "4px 0 0", fontSize: "14px", color: "#5a6376" }}>{sec.subtitle}</p>}
                  </div>
                  {categories.length > 2 && (
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "999px",
                            border: "1px solid #d1d6e2",
                            background: selectedCategory === cat ? accent : "#ffffff",
                            color: selectedCategory === cat ? "#ffffff" : "#2d3444",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {cat === "ALL" ? "All" : cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="unifiedEmptyState" style={{ border: "1px solid #e5e8f0", borderRadius: 14 }}>
                    <div className="emptyStateIcon"><Package /></div>
                    <h3>No live products in this view</h3>
                    <p>Check back soon or reset the category filter to browse available items.</p>
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "18px" }}>
                    {filteredProducts.slice(0, limit).map((p) => (
                      <ProductCard key={p.id} product={p} slug={slug} currency={store.currencyCode} accent={accent} />
                    ))}
                  </div>
                )}
              </section>
            );
          }

          if (sec.type === "split_feature") {
            const imgUrl = resolveRealAssetUrl(sec.imageUrl);
            const imgRight = sec.imagePosition === "right";
            return (
              <section
                key={sec.id || idx}
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e8f0",
                  borderRadius: "18px",
                  overflow: "hidden",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  alignItems: "center",
                }}
              >
                {!imgRight && imgUrl && (
                  <div style={{ height: "100%", minHeight: "280px", background: "#f4f6fb" }}>
                    <img src={imgUrl} alt={sec.heading || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                )}
                <div style={{ padding: "36px", display: "grid", gap: "12px" }}>
                  {sec.eyebrow && <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>{sec.eyebrow}</span>}
                  <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 800, letterSpacing: "-0.02em" }}>{sec.heading}</h2>
                  <p style={{ margin: 0, fontSize: "14.5px", color: "#465066", lineHeight: 1.65 }}>{sec.body}</p>
                  {sec.ctaLabel && (
                    <div style={{ paddingTop: "4px" }}>
                      <Link
                        href={resolveStoreLink(base, sec.ctaHref || "#catalog")}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          background: accent,
                          color: "#ffffff",
                          padding: "9px 18px",
                          borderRadius: "9px",
                          fontSize: "13.5px",
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        {sec.ctaLabel} <ArrowRight size={14} />
                      </Link>
                    </div>
                  )}
                </div>
                {imgRight && imgUrl && (
                  <div style={{ height: "100%", minHeight: "280px", background: "#f4f6fb" }}>
                    <img src={imgUrl} alt={sec.heading || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                )}
              </section>
            );
          }

          if (sec.type === "rich_text") {
            return (
              <section
                key={sec.id || idx}
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e8f0",
                  borderRadius: "18px",
                  padding: "40px 32px",
                  textAlign: "center",
                  display: "grid",
                  gap: "12px",
                  justifyItems: "center",
                }}
              >
                {sec.eyebrow && <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>{sec.eyebrow}</span>}
                <h2 style={{ margin: 0, fontSize: "26px", fontWeight: 800, maxWidth: 680 }}>{sec.heading}</h2>
                <p style={{ margin: 0, fontSize: "15px", color: "#465066", lineHeight: 1.7, maxWidth: 660 }}>{sec.body}</p>
                {sec.ctaLabel && (
                  <Link href={resolveStoreLink(base, sec.ctaHref || "pages/about-us")} style={{ marginTop: 6, color: accent, fontWeight: 700, fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    {sec.ctaLabel} <ArrowRight size={14} />
                  </Link>
                )}
              </section>
            );
          }

          if (sec.type === "pillars") {
            const items = Array.isArray(sec.items) ? sec.items : [];
            const icons = [Sparkles, Truck, ShieldCheck];
            return (
              <section key={sec.id || idx} style={{ display: "grid", gap: "18px" }}>
                {sec.heading && <h2 style={{ margin: 0, fontSize: "22px", fontWeight: 800 }}>{sec.heading}</h2>}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
                  {items.map((item, k) => {
                    const Icon = icons[k % icons.length];
                    return (
                      <div key={k} style={{ background: "#ffffff", border: "1px solid #e5e8f0", borderRadius: "14px", padding: "22px", display: "grid", gap: "8px" }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, background: "#f4f6fb", color: accent, display: "grid", placeItems: "center" }}>
                          <Icon size={18} />
                        </div>
                        <strong style={{ fontSize: "15px", color: "#11141c" }}>{item.title}</strong>
                        <p style={{ margin: 0, fontSize: "13.5px", color: "#5a6376", lineHeight: 1.55 }}>{item.text}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (sec.type === "faq_preview") {
            return (
              <section key={sec.id || idx} id="faqs" style={{ display: "grid", gap: "16px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "22px", fontWeight: 800 }}>{sec.heading || "Frequently Asked Questions"}</h2>
                  {sec.subtitle && <p style={{ margin: "4px 0 0", fontSize: "14px", color: "#5a6376" }}>{sec.subtitle}</p>}
                </div>
                <FaqAccordion items={sec.items || []} accent={accent} />
              </section>
            );
          }

          if (sec.type === "promo_banner") {
            const bg = resolveRealAssetUrl(sec.imageUrl);
            return (
              <section
                key={sec.id || idx}
                style={{
                  position: "relative",
                  borderRadius: "18px",
                  overflow: "hidden",
                  background: "#11141c",
                  color: "#ffffff",
                  padding: "36px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "20px",
                  flexWrap: "wrap",
                }}
              >
                {bg && (
                  <img src={bg} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.3 }} />
                )}
                <div style={{ position: "relative", zIndex: 1, maxWidth: 620, display: "grid", gap: "6px" }}>
                  {sec.eyebrow && <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#a7f3d0" }}>{sec.eyebrow}</span>}
                  <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 800 }}>{sec.heading}</h2>
                  {sec.body && <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.85)" }}>{sec.body}</p>}
                </div>
                {sec.ctaLabel && (
                  <Link
                    href={resolveStoreLink(base, sec.ctaHref || "#catalog")}
                    style={{ position: "relative", zIndex: 1, background: accent, color: "#ffffff", padding: "10px 20px", borderRadius: "10px", fontWeight: 700, fontSize: "13.5px", textDecoration: "none" }}
                  >
                    {sec.ctaLabel}
                  </Link>
                )}
              </section>
            );
          }

          return null;
        })}

        {/* Fallback live catalog if merchant didn't place a featured_products section explicitly */}
        {!hasExplicitFeaturedSection && (
          <section id="catalog" style={{ display: "grid", gap: "18px" }}>
            <div>
              <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>Catalog</span>
              <h2 style={{ margin: "4px 0 0", fontSize: "24px", fontWeight: 800 }}>Live Products</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "18px" }}>
              {filteredProducts.map((p) => (
                <ProductCard key={p.id} product={p} slug={slug} currency={store.currencyCode} accent={accent} />
              ))}
            </div>
          </section>
        )}

        {/* Journal / Blog Highlights */}
        {blogPosts.length > 0 && (
          <section style={{ display: "grid", gap: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div>
                <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>Editorial</span>
                <h2 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: 800 }}>From Our Blog</h2>
              </div>
              <Link href={`${base}/blog`} style={{ fontSize: "13.5px", fontWeight: 700, color: accent, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                All Articles <ArrowRight size={14} />
              </Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "18px" }}>
              {blogPosts.slice(0, 3).map((post) => {
                const cover = resolveRealAssetUrl(post.coverImageUrl);
                return (
                  <Link
                    key={post.id}
                    href={`${base}/blog/${encodeURIComponent(post.handle)}`}
                    style={{
                      textDecoration: "none",
                      color: "inherit",
                      background: "#ffffff",
                      border: "1px solid #e5e8f0",
                      borderRadius: "14px",
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    {cover && (
                      <div style={{ aspectRatio: "16 / 9", background: "#f4f6fb", overflow: "hidden" }}>
                        <img src={cover} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                    )}
                    <div style={{ padding: "16px", display: "grid", gap: "8px" }}>
                      <div style={{ fontSize: "11.5px", color: "#6b7488", display: "flex", gap: "8px", alignItems: "center" }}>
                        <Calendar size={12} />
                        <span>{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : "Published"}</span>
                        {post.authorName && <span>· {post.authorName}</span>}
                      </div>
                      <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>{post.title}</h3>
                      {post.excerpt && <p style={{ margin: 0, fontSize: "13px", color: "#5a6376", lineHeight: 1.5 }}>{post.excerpt}</p>}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </StorefrontShell>
  );
}

export function StorefrontBlogIndexView({ slug }) {
  const base = useStoreBase(slug);
  const { data, blogPosts, loading, error } = useStorefrontBootstrap(slug);
  if (loading) return <StorefrontSkeleton />;
  if (error || !data?.store) return <StorefrontHomeView slug={slug} />;
  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";

  return (
    <StorefrontShell slug={slug} store={store} pages={pages}>
      <div style={{ maxWidth: 1040, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "28px" }}>
        <div>
          <Link href={base || "/"} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <ArrowLeft size={14} /> Back to Storefront
          </Link>
          <h1 style={{ margin: "10px 0 6px", fontSize: "32px", fontWeight: 800, letterSpacing: "-0.025em" }}>
            {store?.branding?.brandName || store.name} Journal
          </h1>
          <p style={{ margin: 0, fontSize: "15px", color: "#5a6376" }}>
            Lookbooks, fabric care guides, and studio stories.
          </p>
        </div>

        {blogPosts.length === 0 ? (
          <div className="unifiedEmptyState" style={{ border: "1px solid #e5e8f0", borderRadius: 14 }}>
            <div className="emptyStateIcon"><BookOpen /></div>
            <h3>No published stories yet</h3>
            <p>Our editorial journal is being prepared. Explore our live catalog in the meantime.</p>
            <Link href={base ? `${base}#catalog` : "/#catalog"} className="emptyStateAction" style={{ textDecoration: "none" }}>
              Browse Products
            </Link>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "20px" }}>
            {blogPosts.map((post) => {
              const cover = resolveRealAssetUrl(post.coverImageUrl);
              return (
                <Link
                  key={post.id}
                  href={`${base}/blog/${encodeURIComponent(post.handle)}`}
                  style={{
                    textDecoration: "none",
                    color: "inherit",
                    background: "#ffffff",
                    border: "1px solid #e5e8f0",
                    borderRadius: "16px",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  {cover && (
                    <div style={{ aspectRatio: "16 / 9", background: "#f4f6fb", overflow: "hidden" }}>
                      <img src={cover} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  )}
                  <div style={{ padding: "20px", display: "grid", gap: "10px", flex: 1 }}>
                    <div style={{ fontSize: "12px", color: "#6b7488", display: "flex", gap: "8px", alignItems: "center" }}>
                      <Calendar size={13} />
                      <span>{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : "Published"}</span>
                      {post.authorName && <span>· {post.authorName}</span>}
                    </div>
                    <h2 style={{ margin: 0, fontSize: "19px", fontWeight: 750, lineHeight: 1.3 }}>{post.title}</h2>
                    {post.excerpt && <p style={{ margin: 0, fontSize: "13.5px", color: "#5a6376", lineHeight: 1.55 }}>{post.excerpt}</p>}
                    <div style={{ marginTop: "auto", paddingTop: "6px", fontSize: "13px", fontWeight: 700, color: accent, display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      Read article <ArrowRight size={13} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}

export function StorefrontBlogPostView({ slug, handle }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontBootstrap(slug);
  const [post, setPost] = useState(null);
  const [postLoading, setPostLoading] = useState(true);
  const [postErr, setPostErr] = useState("");

  useEffect(() => {
    let alive = true;
    setPostLoading(true);
    fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/blog/${encodeURIComponent(handle)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error?.message || "Article not found.");
        if (alive) setPost(json.post);
      })
      .catch((e) => {
        if (alive) setPostErr(e.message);
      })
      .finally(() => {
        if (alive) setPostLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug, handle]);

  if (loading || postLoading) return <StorefrontSkeleton />;
  if (!data?.store) return <StorefrontHomeView slug={slug} />;

  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";
  const cover = resolveRealAssetUrl(post?.coverImageUrl);

  return (
    <StorefrontShell slug={slug} store={store} pages={pages}>
      <article style={{ maxWidth: 820, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "20px" }}>
        <Link href={`${base}/blog`} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <ArrowLeft size={14} /> All Blog Posts
        </Link>

        {postErr || !post ? (
          <div className="unifiedEmptyState" style={{ border: "1px solid #e5e8f0", borderRadius: 14 }}>
            <div className="emptyStateIcon"><BookOpen /></div>
            <h3>Article not found</h3>
            <p>{postErr || "This blog post may have been moved or unpublished."}</p>
            <Link href={`${base}/blog`} className="emptyStateAction" style={{ textDecoration: "none" }}>
              Back to Blog
            </Link>
          </div>
        ) : (
          <div style={{ background: "#ffffff", border: "1px solid #e5e8f0", borderRadius: "18px", overflow: "hidden" }}>
            {cover && (
              <div style={{ maxHeight: 400, overflow: "hidden", background: "#f4f6fb" }}>
                <img src={cover} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
            )}
            <div style={{ padding: "32px", display: "grid", gap: "16px" }}>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", fontSize: "12.5px", color: "#5a6376" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <Calendar size={13} /> {post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : "Published"}
                </span>
                {post.authorName && <span>· By {post.authorName}</span>}
                {Array.isArray(post.tags) && post.tags.map((t) => (
                  <span key={t} style={{ padding: "2px 8px", borderRadius: "999px", background: "#f4f6fb", fontSize: "11.5px", fontWeight: 600 }}>{t}</span>
                ))}
              </div>
              <h1 style={{ margin: 0, fontSize: "clamp(24px, 3vw, 34px)", fontWeight: 800, lineHeight: 1.2 }}>{post.title}</h1>
              {post.excerpt && <p style={{ margin: 0, fontSize: "16px", color: "#465066", lineHeight: 1.6 }}>{post.excerpt}</p>}
              <hr style={{ border: 0, borderTop: "1px solid #eef1f7", margin: "4px 0" }} />
              <div
                style={{ fontSize: "15px", lineHeight: 1.75, color: "#1f2937" }}
                dangerouslySetInnerHTML={{ __html: post.bodyHtml || "" }}
              />
            </div>
          </div>
        )}
      </article>
    </StorefrontShell>
  );
}

export function StorefrontPageView({ slug, handle }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontBootstrap(slug);
  const [page, setPage] = useState(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageErr, setPageErr] = useState("");

  useEffect(() => {
    let alive = true;
    setPageLoading(true);
    fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/pages/${encodeURIComponent(handle)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error?.message || "Page not found.");
        if (alive) setPage(json.page);
      })
      .catch((e) => {
        if (alive) setPageErr(e.message);
      })
      .finally(() => {
        if (alive) setPageLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug, handle]);

  if (loading || pageLoading) return <StorefrontSkeleton />;
  if (!data?.store) return <StorefrontHomeView slug={slug} />;

  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";

  return (
    <StorefrontShell slug={slug} store={store} pages={pages}>
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "20px" }}>
        <Link href={base || "/"} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <ArrowLeft size={14} /> Back to Storefront
        </Link>

        {pageErr || !page ? (
          <div className="unifiedEmptyState" style={{ border: "1px solid #e5e8f0", borderRadius: 14 }}>
            <div className="emptyStateIcon"><FileText /></div>
            <h3>Page not found</h3>
            <p>{pageErr || "This store page is not published yet."}</p>
            <Link href={base || "/"} className="emptyStateAction" style={{ textDecoration: "none" }}>
              Return to Storefront
            </Link>
          </div>
        ) : (
          <div style={{ background: "#ffffff", border: "1px solid #e5e8f0", borderRadius: "18px", padding: "34px", display: "grid", gap: "18px" }}>
            <h1 style={{ margin: 0, fontSize: "30px", fontWeight: 800, letterSpacing: "-0.025em" }}>{page.title}</h1>
            <div
              className="storefrontRichPage"
              style={{ fontSize: "15px", lineHeight: 1.75, color: "#2d3444" }}
              dangerouslySetInnerHTML={{ __html: page.bodyHtml || "" }}
            />
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}

export function StorefrontProductView({ slug, handle }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontBootstrap(slug);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const cart = useStoreCart(slug);

  if (loading) return <StorefrontSkeleton />;
  if (!data?.store) return <StorefrontHomeView slug={slug} />;

  const { store, pages = [], products = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";
  const product = products.find((p) => p.slug === handle || p.sku === handle);

  if (!product || isSampleProduct(product)) {
    return (
      <StorefrontShell slug={slug} store={store} pages={pages}>
        <div style={{ maxWidth: 820, margin: "40px auto", padding: "0 24px" }}>
          <div className="unifiedEmptyState" style={{ border: "1px solid #e5e8f0", borderRadius: 14 }}>
            <div className="emptyStateIcon"><Package /></div>
            <h3>Product unavailable</h3>
            <p>This product is no longer listed. Browse active products in our catalog.</p>
            <Link href={base ? `${base}#catalog` : "/#catalog"} className="emptyStateAction" style={{ textDecoration: "none" }}>
              View Live Products
            </Link>
          </div>
        </div>
      </StorefrontShell>
    );
  }

  const images = getRealProductImages(product);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const activeVar = variants[selectedVariantIdx] || variants[0] || null;
  const priceDisplay = formatTenantMoney(
    Number(activeVar?.price ?? product.price ?? 0),
    product.currencyCode || store.currencyCode,
  );
  const stockCount = activeVar ? Number(activeVar.availableStock || 0) : Number(product.availableStock || 0);
  const inCart = cart.lines.find((l) => l.productId === product.id && (l.variantId || "") === (activeVar?.id || ""))?.quantity || 0;
  const canAdd = stockCount > 0 && inCart < stockCount;

  function addToCart(goToCheckout = false) {
    if (!canAdd) return;
    cart.add(
      {
        productId: product.id,
        variantId: activeVar?.id || null,
        slug: product.slug,
        title: product.title,
        variantTitle: activeVar && variants.length > 1 ? activeVar.title : "",
        image: activeVar?.imageUrl || images[0] || "",
        priceMinor: Number(activeVar?.priceMinor ?? product.priceMinor ?? 0),
        maxQty: stockCount,
        weightGrams: Number(activeVar?.weightGrams ?? product.weightGrams ?? 0) || 0,
      },
      Math.max(1, Math.min(qty, stockCount - inCart)),
    );
    if (goToCheckout) {
      window.location.assign(`${base}/checkout`);
      return;
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  }

  return (
    <StorefrontShell slug={slug} store={store} pages={pages}>
      <div style={{ maxWidth: 1080, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "24px" }}>
        <Link href={base ? `${base}#catalog` : "/#catalog"} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <ArrowLeft size={14} /> Back to Catalog
        </Link>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "28px", background: "#ffffff", border: "1px solid #e5e8f0", borderRadius: "18px", padding: "24px" }}>
          <div style={{ display: "grid", gap: "12px", alignContent: "start" }}>
            <div style={{ aspectRatio: "4 / 3", borderRadius: "14px", overflow: "hidden", background: "#f4f6fb", border: "1px solid #eef1f7" }}>
              {images[0] ? (
                <img src={images[0]} alt={product.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#8a93a6" }}>
                  <Package size={38} />
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {images.map((src, i) => (
                  <img key={i} src={src} alt={`${product.title} ${i + 1}`} style={{ width: 68, height: 68, borderRadius: 10, objectFit: "cover", border: "1px solid #e5e8f0" }} />
                ))}
              </div>
            )}
          </div>

          <div style={{ display: "grid", gap: "16px", alignContent: "start" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: 700, textTransform: "uppercase", color: accent }}>
                <Tag size={12} /> {product.category || "Catalog"}
              </span>
              <span style={{ fontSize: "12px", fontWeight: 650, padding: "3px 10px", borderRadius: "999px", background: stockCount > 0 ? "#ecf6f3" : "#fef2f2", color: stockCount > 0 ? "#006e52" : "#b91c1c" }}>
                {stockCount > 0 ? `${stockCount} in stock` : "Out of stock"}
              </span>
            </div>

            <h1 style={{ margin: 0, fontSize: "28px", fontWeight: 800, letterSpacing: "-0.02em" }}>{product.title}</h1>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "#11141c" }}>{priceDisplay}</div>

            {variants.length > 0 && (
              <div style={{ display: "grid", gap: "8px" }}>
                <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#2d3444" }}>Select Option</span>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {variants.map((v, idx) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "8px",
                        border: idx === selectedVariantIdx ? `1.5px solid ${accent}` : "1px solid #d1d6e2",
                        background: idx === selectedVariantIdx ? "#ecf6f3" : "#ffffff",
                        color: "#11141c",
                        fontSize: "13px",
                        fontWeight: 650,
                        cursor: "pointer",
                      }}
                    >
                      {v.title} ({v.availableStock} left)
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ display: "inline-flex", alignItems: "center", border: "1px solid #d1d6e2", borderRadius: "10px", overflow: "hidden" }}>
                <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} style={{ width: 38, height: 44, border: 0, background: "#fafbfd", cursor: "pointer", fontSize: 18 }}>
                  −
                </button>
                <span aria-live="polite" style={{ minWidth: 36, textAlign: "center", fontWeight: 700 }}>{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(Math.max(1, stockCount - inCart), q + 1))}
                  style={{ width: 38, height: 44, border: 0, background: "#fafbfd", cursor: "pointer", fontSize: 18 }}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                disabled={!canAdd}
                onClick={() => addToCart(false)}
                style={{ flex: "1 1 160px", height: 46, borderRadius: 10, border: `1.5px solid ${accent}`, background: "#ffffff", color: accent, fontWeight: 750, fontSize: 14.5, cursor: canAdd ? "pointer" : "not-allowed", opacity: canAdd ? 1 : 0.5, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}
              >
                <ShoppingBag size={16} /> {added ? "Added ✓" : "Add to cart"}
              </button>
              <button
                type="button"
                disabled={!canAdd}
                onClick={() => addToCart(true)}
                style={{ flex: "1 1 160px", height: 46, borderRadius: 10, border: 0, background: accent, color: "#ffffff", fontWeight: 750, fontSize: 14.5, cursor: canAdd ? "pointer" : "not-allowed", opacity: canAdd ? 1 : 0.5 }}
              >
                Buy now
              </button>
            </div>
            {stockCount > 0 && inCart >= stockCount && (
              <span style={{ fontSize: 12.5, color: "#b45309" }}>You already have all available units in your cart.</span>
            )}
            {added && (
              <Link href={`${base}/cart`} style={{ fontSize: 13, fontWeight: 650, color: accent }}>
                View cart ({cart.count}) →
              </Link>
            )}

            {product.description && (
              <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "#465066" }}>{product.description}</p>
            )}

            <div style={{ display: "grid", gap: "8px", padding: "14px", borderRadius: "12px", background: "#fafbfd", border: "1px solid #e5e8f0", fontSize: "13px", color: "#2d3444" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <CheckCircle2 size={15} color={accent} /> Verified live inventory ({stockCount} units available)
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Truck size={15} color={accent} /> {store?.shipping?.estimatedDeliveryWindow || "2–4 business days delivery"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
