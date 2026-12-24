"use client";

import { useStoreBase } from "./StoreBase";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  FileText,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages, isSampleProduct, resolveRealAssetUrl } from "../../lib/brandHelpers";
import StorefrontShell, { StorefrontSkeleton, resolveStoreLink } from "./StorefrontShell";
import StoreCodeFrame from "./StoreCodeFrame";
import StoreComponent from "./StoreComponent";
import StoreOwnCard from "./StoreOwnCard";
import { THEMES } from "../landing/themesData";
import { withPreview } from "../../lib/storeDraft";
import { hasOwnCard } from "../../lib/storeCard";
import { localizeStore, setStoreLanguage, storeDate, t } from "../../lib/storeI18n";
import { detectedLanguage, savePrefs, storeGet } from "../../lib/storeVisitor";
import { photo, setMediaBases } from "../../lib/storeImage";
import { trackAdd } from "../../lib/tracking";
import { LOW_STOCK, stockText } from "./StoreCro";
import { cartLine } from "./storeCart";
import { StoreSwitcher, StoreTracking, useStoreOffers } from "./StoreExtras";
import { WishlistButton, wishlistOn } from "./storeWishlist";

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
    const load = () => Promise.all([storeGet(slug, "bootstrap"), storeGet(slug, "blog").catch(() => null)]);
    const readBoot = async (res) => {
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || json?.error || "Storefront not found.");
      return json;
    };
    load()
      .then(async ([bootRes, blogRes]) => {
        let bootJson = await readBoot(bootRes);
        // First visit: go on in the browser's language when the store has it.
        const lang = detectedLanguage(slug, bootJson.store?.language);
        if (lang) {
          savePrefs(slug, { lang });
          [bootRes, blogRes] = await load();
          bootJson = await readBoot(bootRes);
        }
        const blogJson = blogRes && blogRes.ok ? await blogRes.json().catch(() => ({})) : { posts: [] };
        if (!alive) return;
        setStoreLanguage(bootJson.store?.language);
        setMediaBases(bootJson.store?.mediaBases);
        setData({ ...bootJson, store: localizeStore(bootJson.store) });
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

/**
 * Store editor preview (Online store → Themes): the editor is the same-origin parent window. It holds the
 * draft in window.__MM_PREVIEW__ and says when it changed. Clicks select the matching panel instead of navigating.
 */
export function useEditorPreview(enabled) {
  const [patch, setPatch] = useState(null);
  useEffect(() => {
    if (!enabled || window.parent === window) return undefined;
    let editor = null;
    try {
      editor = window.parent.__MM_PREVIEW__ ? window.parent : null;
    } catch {
      editor = null;
    }
    if (!editor) return undefined;
    const read = () => setPatch(editor.__MM_PREVIEW__?.store || null);
    const find = (id) => [...document.querySelectorAll("[data-mm-section]")].find((n) => n.dataset.mmSection === id);
    const findField = (id) => [...document.querySelectorAll("[data-mm-field]")].find((n) => n.dataset.mmField === id);
    const onMessage = (e) => {
      if (e.source !== editor || e.origin !== window.location.origin) return;
      if (e.data?.type === "mm-update") read();
      if (e.data?.type === "mm-show") {
        const target = e.data.kind === "section" ? find(e.data.id) : e.data.kind === "page" ? findField(e.data.id) : document.querySelector("[data-mm-hero]");
        if (!target) return;
        // Not scrollIntoView: that would also move the editor around this frame. The editor is told where it is instead.
        const box = target.getBoundingClientRect();
        const most = document.documentElement.scrollHeight - window.innerHeight;
        const to = Math.max(0, Math.min(most, window.scrollY + box.top - Math.max(0, (window.innerHeight - box.height) / 2)));
        window.scrollTo({ top: to, behavior: "smooth" });
        editor.postMessage({ type: "mm-shown", top: box.top + window.scrollY - to, height: box.height }, window.location.origin);
      }
    };
    const onClick = (e) => {
      const hit = e.target.closest?.("[data-mm-section],[data-mm-hero],[data-mm-announce],[data-mm-menu],[data-mm-field]");
      const link = e.target.closest?.("a");
      if (link) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (!hit) return;
      const d = hit.dataset;
      const pick = d.mmField ? { kind: "page", id: d.mmField } : d.mmSection ? { kind: "section", id: d.mmSection } : "mmHero" in d ? { kind: "slot", id: "hero.heading" } : { kind: "mmMenu" in d ? "menu" : "announcement" };
      editor.postMessage({ type: "mm-select", ...pick }, window.location.origin);
    };
    read();
    document.documentElement.classList.add("sfEditing");
    window.addEventListener("message", onMessage);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onClick, true);
    };
  }, [enabled]);
  return patch;
}

/** Store data for a page; inside the store editor the unpublished draft is on top. */
export function useStorefrontPage(slug, preview = false) {
  const { data: published, ...rest } = useStorefrontBootstrap(slug);
  const draft = useEditorPreview(preview);
  const data = useMemo(() => (draft && published?.store ? { ...published, store: withPreview(published.store, draft) } : published), [published, draft]);
  return { data, ...rest };
}

const CARD_SHAPES = { portrait: "3 / 4", square: "1 / 1", landscape: "4 / 3" };

/** Products put in the cart inside a theme or uploaded code, which report it by message. Counted with the store's own prices. */
function useFrameTracking(products) {
  useEffect(() => {
    const onMessage = (e) => {
      if (e.data?.type !== "mm-track" || ![...document.querySelectorAll("iframe")].some((f) => f.contentWindow === e.source)) return;
      const product = products.find((p) => p.id === e.data.productId);
      const quantity = Math.min(200, Math.max(1, Math.floor(Number(e.data.quantity)) || 1));
      if (product) trackAdd(cartLine(product, product.variants?.find((v) => v.id === e.data.variantId) || null), quantity);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [products]);
}

/** A theme or uploaded code as the whole page, with what the store adds around it. */
function HomeFrame({ slug, store, children }) {
  const { message } = useStoreOffers(slug, store);
  return (
    <div className="sfFrame" lang={store.language?.current} dir={store.language?.dir} style={store.branding?.accentColor ? { "--sf-accent": store.branding.accentColor } : undefined}>
      {message && <div className="sfBar">{t(message)}</div>}
      {children}
      <StoreSwitcher slug={slug} store={store} floating />
      <StoreTracking slug={slug} store={store} />
    </div>
  );
}

/** `card`: the merchant's own design (store.card), shown instead of the standard card. */
export function ProductCard({ store, preview = false, ...props }) {
  const base = useStoreBase(props.slug);
  const standard = <StandardCard {...props} base={base} />;
  const card = hasOwnCard(store.card) ? <StoreOwnCard card={store.card} product={props.product} base={base} currency={props.product.currencyCode || props.currency} fallback={standard} /> : standard;
  if (!wishlistOn(store)) return card;
  return (
    <div className="sfCard">
      {card}
      <WishlistButton slug={props.slug} product={props.product} preview={preview} />
    </div>
  );
}

function StandardCard({ product, base, currency, accent, shape = "landscape", showStock = true }) {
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
        background: "var(--sf-card, #ffffff)",
        border: "1px solid var(--sf-line, #e5e8f0)",
        borderRadius: "14px",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transition: "transform 0.15s ease, box-shadow 0.15s ease",
      }}
    >
      <div style={{ aspectRatio: CARD_SHAPES[shape], background: "var(--sf-soft, #f4f6fb)", position: "relative", overflow: "hidden" }}>
        {img ? (
          <img {...photo(img, { sizes: "(min-width: 1000px) 25vw, (min-width: 700px) 33vw, 50vw", max: 960 })} alt={product.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "var(--sf-muted, #8a93a6)" }}>
            <Package size={28} />
          </div>
        )}
        {product.onSale && product.discountPercent > 0 && (
          <span
            style={{
              position: "absolute",
              top: 10,
              insetInlineStart: 10,
              background: accent,
              color: "var(--sf-on-accent, #ffffff)",
              fontSize: "11px",
              fontWeight: 700,
              padding: "3px 9px",
              borderRadius: "999px",
            }}
          >
            {t("Save {n}%", { n: product.discountPercent })}
          </span>
        )}
      </div>

      <div style={{ padding: "14px 16px", display: "grid", gap: "8px", flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: accent }}>
            {product.category || t("Featured")}
          </span>
          {(showStock || !hasStock) && (
            <span
              style={{
                fontSize: "11px",
                fontWeight: 650,
                padding: "2px 8px",
                borderRadius: "999px",
                background: !hasStock ? "#fef2f2" : product.availableStock <= LOW_STOCK ? "#fef3c7" : "#ecf6f3",
                color: !hasStock ? "#b91c1c" : product.availableStock <= LOW_STOCK ? "#8a3d06" : "#006e52",
              }}
            >
              {hasStock ? stockText(product.availableStock) : t("Out of stock")}
            </span>
          )}
        </div>

        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--sf-ink, #11141c)", lineHeight: 1.35 }}>
          {product.title}
        </h3>

        <div style={{ display: "flex", alignItems: "baseline", gap: "8px", marginTop: "auto", paddingTop: "4px" }}>
          <strong style={{ fontSize: "16px", fontWeight: 800, color: "var(--sf-ink, #11141c)" }}>{priceDisplay}</strong>
          {compareDisplay && (
            <span style={{ fontSize: "12.5px", color: "var(--sf-muted, #8a93a6)", textDecoration: "line-through" }}>{compareDisplay}</span>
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
              background: "var(--sf-card, #ffffff)",
              border: `1px solid ${isOpen ? accent : "var(--sf-line, #e5e8f0)"}`,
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
                textAlign: "start",
                cursor: "pointer",
                fontSize: "15px",
                fontWeight: 700,
                color: "var(--sf-ink, #11141c)",
              }}
            >
              <span>{item.q}</span>
              <ChevronDown
                size={16}
                color={isOpen ? accent : "var(--sf-muted, #6b7488)"}
                style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s ease", flexShrink: 0 }}
              />
            </button>
            {isOpen && (
              <div style={{ padding: "0 18px 16px", fontSize: "14px", color: "var(--sf-ink-2, #465066)", lineHeight: 1.6 }}>
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function StorefrontHomeView({ slug, preview = false }) {
  const base = useStoreBase(slug);
  const { data, blogPosts, loading, error } = useStorefrontPage(slug, preview);
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const products = useMemo(() => {
    const raw = Array.isArray(data?.products) ? data.products : [];
    return raw.filter((p) => !isSampleProduct(p));
  }, [data?.products]);

  useFrameTracking(products);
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
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px", background: "var(--sf-soft, #fafafc)" }}>
        <div style={{ maxWidth: 440, background: "var(--sf-card, #ffffff)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 16, padding: 32, textAlign: "center" }}>
          <h1 style={{ margin: "0 0 8px", fontSize: 22 }}>Storefront Unavailable</h1>
          <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--sf-muted, #5a6376)" }}>{error || "We could not find this store."}</p>
          <Link href="/" className="shopifyBtnPrimary" style={{ textDecoration: "none" }}>Back to MadeMinds</Link>
        </div>
      </main>
    );
  }

  // Own code put live in Online store → Themes: it is the home page; the other store pages stay.
  if (!preview && data.store.code?.id) {
    return (
      <HomeFrame slug={slug} store={data.store}>
        <StoreCodeFrame
          key={data.store.code.id}
          storeId={data.store.id}
          uploadId={data.store.code.id}
          title={data.store.branding?.brandName || data.store.name || "Store"}
          base={base}
          cart={slug}
          products={products}
          query={new URLSearchParams({ lang: data.store.language?.current || "", market: data.store.market?.current || "" }).toString()}
        />
      </HomeFrame>
    );
  }

  // Theme picked in Online store → Themes: the home page is that theme, filled with this store's products.
  const themeId = data.store.theme?.id;
  if (!preview && THEME_IDS.has(themeId)) {
    const src = `/theme-runtime/${themeId}/${encodeURIComponent(data.store.publicSlug || slug)}?base=${encodeURIComponent(base)}&cart=${encodeURIComponent(slug)}&lang=${encodeURIComponent(data.store.language?.current || "")}&market=${encodeURIComponent(data.store.market?.current || "")}`;
    return (
      <HomeFrame slug={slug} store={data.store}>
        <iframe key={src} src={src} title={data.store.branding?.brandName || data.store.name || "Store"} allow="fullscreen" />
      </HomeFrame>
    );
  }

  const { store, pages = [] } = data;
  const accent = /^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060";
  const hero = store.hero || {};
  const heroImg = resolveRealAssetUrl(hero.desktopImage);
  const sections = (Array.isArray(store.homepageSections) ? store.homepageSections : []).filter((s) => s && s.visible !== false);
  const filteredProducts =
    selectedCategory === "ALL" ? products : products.filter((p) => (p.category || t("Featured")) === selectedCategory);
  const isEmpty = hero.enabled === false && store.homeAuto === false && !sections.length;
  const hasExplicitFeaturedSection = sections.some((s) => s.type === "featured_products");

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} products={preview ? null : products} preview={preview}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px 0", display: "grid", gap: "48px" }}>
        {/* Hero Banner */}
        {hero.enabled !== false && (
          <section
            data-mm-hero=""
            style={{
              position: "relative",
              borderRadius: "20px",
              overflow: "hidden",
              border: "1px solid var(--sf-line, #e5e8f0)",
              background: "#161b26",
              minHeight: "360px",
              display: "grid",
              alignItems: "center",
            }}
          >
            {heroImg && (
              <img
                {...photo(heroImg, { sizes: "100vw", max: 1600, first: true })}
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
                textAlign: hero.textAlignment === "center" ? "center" : "start",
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
                {hero.heading || t("Welcome to {name}", { name: store?.branding?.brandName || store.name })}
              </h1>
              <p style={{ margin: 0, fontSize: "15.5px", lineHeight: 1.6, color: "rgba(255,255,255,0.88)" }}>
                {hero.supportingText || "Thoughtfully crafted essentials with direct studio pricing and fast tracked delivery."}
              </p>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: hero.textAlignment === "center" ? "center" : "flex-start", paddingTop: "6px" }}>
                <a
                  href={resolveStoreLink(base, hero.primaryButtonLink || "#catalog", store)}
                  style={{
                    background: accent,
                    color: "var(--sf-on-accent, #ffffff)",
                    padding: "11px 22px",
                    borderRadius: "var(--sf-radius, 10px)",
                    fontSize: "14px",
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  {hero.primaryButtonText || t("Shop Catalog")} <ArrowRight size={15} />
                </a>
                {hero.secondaryButtonText && (
                  <Link
                    href={resolveStoreLink(base, hero.secondaryButtonLink || "pages/about-us", store)}
                    style={{
                      background: "rgba(255,255,255,0.14)",
                      color: "#ffffff",
                      border: "1px solid rgba(255,255,255,0.3)",
                      padding: "11px 20px",
                      borderRadius: "var(--sf-radius, 10px)",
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

        {/* Landing page sections from the store editor */}
        {sections.map((sec, idx) => {
          if (sec.type === "featured_products") {
            const limit = Math.max(1, Number(sec.limit || 6));
            return (
              <section key={sec.id || idx} data-mm-section={sec.id} id="catalog" style={{ display: "grid", gap: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
                  <div>
                    {sec.eyebrow && <div style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>{sec.eyebrow}</div>}
                    <h2 style={{ margin: "4px 0 0", fontSize: "24px", fontWeight: 800, letterSpacing: "-0.02em" }}>{sec.heading || t("Featured Products")}</h2>
                    {sec.subtitle && <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--sf-muted, #5a6376)" }}>{sec.subtitle}</p>}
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
                            border: "1px solid var(--sf-line-strong, #d1d6e2)",
                            background: selectedCategory === cat ? accent : "var(--sf-card, #ffffff)",
                            color: selectedCategory === cat ? "var(--sf-on-accent, #ffffff)" : "var(--sf-ink-2, #2d3444)",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {cat === "ALL" ? t("All") : cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="sfEmpty">
                    <div className="sfEmpty__icon"><Package /></div>
                    <h3>{t("No live products in this view")}</h3>
                    <p>Check back soon or reset the category filter to browse available items.</p>
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "18px" }}>
                    {filteredProducts.slice(0, limit).map((p) => (
                      <ProductCard key={p.id} store={store} product={p} slug={slug} currency={store.currencyCode} accent={accent} />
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
                data-mm-section={sec.id}
                style={{
                  background: "var(--sf-card, #ffffff)",
                  border: "1px solid var(--sf-line, #e5e8f0)",
                  borderRadius: "18px",
                  overflow: "hidden",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  alignItems: "center",
                }}
              >
                {!imgRight && imgUrl && (
                  <div style={{ height: "100%", minHeight: "280px", background: "var(--sf-soft, #f4f6fb)" }}>
                    <img {...photo(imgUrl, { sizes: "(min-width: 800px) 50vw, 100vw", max: 1280 })} alt={sec.heading || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                )}
                <div style={{ padding: "36px", display: "grid", gap: "12px" }}>
                  {sec.eyebrow && <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>{sec.eyebrow}</span>}
                  <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 800, letterSpacing: "-0.02em" }}>{sec.heading}</h2>
                  <p style={{ margin: 0, fontSize: "14.5px", color: "var(--sf-ink-2, #465066)", lineHeight: 1.65 }}>{sec.body}</p>
                  {sec.ctaLabel && (
                    <div style={{ paddingTop: "4px" }}>
                      <Link
                        href={resolveStoreLink(base, sec.ctaHref || "#catalog", store)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          background: accent,
                          color: "var(--sf-on-accent, #ffffff)",
                          padding: "9px 18px",
                          borderRadius: "var(--sf-radius, 9px)",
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
                  <div style={{ height: "100%", minHeight: "280px", background: "var(--sf-soft, #f4f6fb)" }}>
                    <img {...photo(imgUrl, { sizes: "(min-width: 800px) 50vw, 100vw", max: 1280 })} alt={sec.heading || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                )}
              </section>
            );
          }

          if (sec.type === "rich_text") {
            return (
              <section
                key={sec.id || idx}
                data-mm-section={sec.id}
                style={{
                  background: "var(--sf-card, #ffffff)",
                  border: "1px solid var(--sf-line, #e5e8f0)",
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
                <p style={{ margin: 0, fontSize: "15px", color: "var(--sf-ink-2, #465066)", lineHeight: 1.7, maxWidth: 660 }}>{sec.body}</p>
                {sec.ctaLabel && (
                  <Link href={resolveStoreLink(base, sec.ctaHref || "pages/about-us", store)} style={{ marginTop: 6, color: accent, fontWeight: 700, fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}>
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
              <section key={sec.id || idx} data-mm-section={sec.id} style={{ display: "grid", gap: "18px" }}>
                {sec.heading && <h2 style={{ margin: 0, fontSize: "22px", fontWeight: 800 }}>{sec.heading}</h2>}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
                  {items.map((item, k) => {
                    const Icon = icons[k % icons.length];
                    return (
                      <div key={k} style={{ background: "var(--sf-card, #ffffff)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: "14px", padding: "22px", display: "grid", gap: "8px" }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--sf-soft, #f4f6fb)", color: accent, display: "grid", placeItems: "center" }}>
                          <Icon size={18} />
                        </div>
                        <strong style={{ fontSize: "15px", color: "var(--sf-ink, #11141c)" }}>{item.title}</strong>
                        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--sf-muted, #5a6376)", lineHeight: 1.55 }}>{item.text}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (sec.type === "faq_preview") {
            return (
              <section key={sec.id || idx} data-mm-section={sec.id} id="faqs" style={{ display: "grid", gap: "16px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "22px", fontWeight: 800 }}>{sec.heading || t("Frequently Asked Questions")}</h2>
                  {sec.subtitle && <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--sf-muted, #5a6376)" }}>{sec.subtitle}</p>}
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
                data-mm-section={sec.id}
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
                  <img {...photo(bg, { sizes: "100vw", max: 1600 })} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.3 }} />
                )}
                <div style={{ position: "relative", zIndex: 1, maxWidth: 620, display: "grid", gap: "6px" }}>
                  {sec.eyebrow && <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#a7f3d0" }}>{sec.eyebrow}</span>}
                  <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 800 }}>{sec.heading}</h2>
                  {sec.body && <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.85)" }}>{sec.body}</p>}
                </div>
                {sec.ctaLabel && (
                  <Link
                    href={resolveStoreLink(base, sec.ctaHref || "#catalog", store)}
                    style={{ position: "relative", zIndex: 1, background: accent, color: "var(--sf-on-accent, #ffffff)", padding: "10px 20px", borderRadius: "var(--sf-radius, 10px)", fontWeight: 700, fontSize: "13.5px", textDecoration: "none" }}
                  >
                    {sec.ctaLabel}
                  </Link>
                )}
              </section>
            );
          }

          return <StoreComponent key={sec.id || idx} section={sec} store={store} products={products} slug={slug} preview={preview} />;
        })}

        {/* Fallback live catalog if merchant didn't place a featured_products section explicitly */}
        {preview && isEmpty && (
          <div className="sfEmpty sfEmpty--drop">
            <h3>Your page is empty</h3>
            <p>Click a section on the left, or drag it here, to start building.</p>
          </div>
        )}
        {store.homeAuto !== false && !hasExplicitFeaturedSection && (
          <section id="catalog" style={{ display: "grid", gap: "18px" }}>
            <div>
              <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>{t("Catalog")}</span>
              <h2 style={{ margin: "4px 0 0", fontSize: "24px", fontWeight: 800 }}>{t("Live Products")}</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "18px" }}>
              {filteredProducts.map((p) => (
                <ProductCard key={p.id} store={store} product={p} slug={slug} currency={store.currencyCode} accent={accent} />
              ))}
            </div>
          </section>
        )}

        {/* Journal / Blog Highlights */}
        {store.homeAuto !== false && blogPosts.length > 0 && (
          <section style={{ display: "grid", gap: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div>
                <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: accent }}>Editorial</span>
                <h2 style={{ margin: "4px 0 0", fontSize: "22px", fontWeight: 800 }}>{t("From Our Blog")}</h2>
              </div>
              <Link href={`${base}/blog`} style={{ fontSize: "13.5px", fontWeight: 700, color: accent, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                {t("All Articles")} <ArrowRight size={14} />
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
                      background: "var(--sf-card, #ffffff)",
                      border: "1px solid var(--sf-line, #e5e8f0)",
                      borderRadius: "14px",
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    {cover && (
                      <div style={{ aspectRatio: "16 / 9", background: "var(--sf-soft, #f4f6fb)", overflow: "hidden" }}>
                        <img {...photo(cover, { sizes: "(min-width: 800px) 33vw, 100vw", max: 960 })} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                    )}
                    <div style={{ padding: "16px", display: "grid", gap: "8px" }}>
                      <div style={{ fontSize: "11.5px", color: "var(--sf-muted, #6b7488)", display: "flex", gap: "8px", alignItems: "center" }}>
                        <Calendar size={12} />
                        <span>{post.publishedAt ? storeDate(post.publishedAt) : ""}</span>
                        {post.authorName && <span>· {post.authorName}</span>}
                      </div>
                      <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>{post.title}</h3>
                      {post.excerpt && <p style={{ margin: 0, fontSize: "13px", color: "var(--sf-muted, #5a6376)", lineHeight: 1.5 }}>{post.excerpt}</p>}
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
    <StorefrontShell slug={slug} store={store} pages={pages} title={t("Blog")}>
      <div style={{ maxWidth: 1040, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "28px" }}>
        <div>
          <Link href={base || "/"} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <ArrowLeft size={14} /> {t("Back to Storefront")}
          </Link>
          <h1 style={{ margin: "10px 0 6px", fontSize: "32px", fontWeight: 800, letterSpacing: "-0.025em" }}>
            {store?.branding?.brandName || store.name} Journal
          </h1>
          <p style={{ margin: 0, fontSize: "15px", color: "var(--sf-muted, #5a6376)" }}>
            Lookbooks, fabric care guides, and studio stories.
          </p>
        </div>

        {blogPosts.length === 0 ? (
          <div className="sfEmpty">
            <div className="sfEmpty__icon"><BookOpen /></div>
            <h3>{t("No published stories yet")}</h3>
            <p>Our editorial journal is being prepared. Explore our live catalog in the meantime.</p>
            <Link href={`${base}/products`} className="sfEmpty__action" style={{ textDecoration: "none" }}>
              {t("Browse Products")}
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
                    background: "var(--sf-card, #ffffff)",
                    border: "1px solid var(--sf-line, #e5e8f0)",
                    borderRadius: "16px",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  {cover && (
                    <div style={{ aspectRatio: "16 / 9", background: "var(--sf-soft, #f4f6fb)", overflow: "hidden" }}>
                      <img {...photo(cover, { sizes: "(min-width: 800px) 33vw, 100vw", max: 960 })} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  )}
                  <div style={{ padding: "20px", display: "grid", gap: "10px", flex: 1 }}>
                    <div style={{ fontSize: "12px", color: "var(--sf-muted, #6b7488)", display: "flex", gap: "8px", alignItems: "center" }}>
                      <Calendar size={13} />
                      <span>{post.publishedAt ? storeDate(post.publishedAt) : ""}</span>
                      {post.authorName && <span>· {post.authorName}</span>}
                    </div>
                    <h2 style={{ margin: 0, fontSize: "19px", fontWeight: 750, lineHeight: 1.3 }}>{post.title}</h2>
                    {post.excerpt && <p style={{ margin: 0, fontSize: "13.5px", color: "var(--sf-muted, #5a6376)", lineHeight: 1.55 }}>{post.excerpt}</p>}
                    <div style={{ marginTop: "auto", paddingTop: "6px", fontSize: "13px", fontWeight: 700, color: accent, display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      {t("Read article")} <ArrowRight size={13} />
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
    storeGet(slug, `blog/${encodeURIComponent(handle)}`)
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
    <StorefrontShell slug={slug} store={store} pages={pages} title={post ? post.seoTitle || post.title : t("Article not found")}>
      <article style={{ maxWidth: 820, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "20px" }}>
        <Link href={`${base}/blog`} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <ArrowLeft size={14} /> {t("All Blog Posts")}
        </Link>

        {postErr || !post ? (
          <div className="sfEmpty">
            <div className="sfEmpty__icon"><BookOpen /></div>
            <h3>{t("Article not found")}</h3>
            <p>{postErr || "This blog post may have been moved or unpublished."}</p>
            <Link href={`${base}/blog`} className="sfEmpty__action" style={{ textDecoration: "none" }}>
              {t("Back to Blog")}
            </Link>
          </div>
        ) : (
          <div style={{ background: "var(--sf-card, #ffffff)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: "18px", overflow: "hidden" }}>
            {cover && (
              <div style={{ maxHeight: 400, overflow: "hidden", background: "var(--sf-soft, #f4f6fb)" }}>
                <img {...photo(cover, { sizes: "(min-width: 800px) 760px, 100vw", max: 1600, first: true })} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
            )}
            <div style={{ padding: "32px", display: "grid", gap: "16px" }}>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", fontSize: "12.5px", color: "var(--sf-muted, #5a6376)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <Calendar size={13} /> {post.publishedAt ? storeDate(post.publishedAt) : ""}
                </span>
                {post.authorName && <span>· {t("By {name}", { name: post.authorName })}</span>}
                {Array.isArray(post.tags) && post.tags.map((t) => (
                  <span key={t} style={{ padding: "2px 8px", borderRadius: "999px", background: "var(--sf-soft, #f4f6fb)", fontSize: "11.5px", fontWeight: 600 }}>{t}</span>
                ))}
              </div>
              <h1 style={{ margin: 0, fontSize: "clamp(24px, 3vw, 34px)", fontWeight: 800, lineHeight: 1.2 }}>{post.title}</h1>
              {post.excerpt && <p style={{ margin: 0, fontSize: "16px", color: "var(--sf-ink-2, #465066)", lineHeight: 1.6 }}>{post.excerpt}</p>}
              <hr style={{ border: 0, borderTop: "1px solid var(--sf-line, #eef1f7)", margin: "4px 0" }} />
              <div
                style={{ fontSize: "15px", lineHeight: 1.75, color: "var(--sf-ink-2, #1f2937)" }}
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
    storeGet(slug, `pages/${encodeURIComponent(handle)}`)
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
    <StorefrontShell slug={slug} store={store} pages={pages} title={page ? page.seoTitle || page.title : t("Page not found")}>
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: "20px" }}>
        <Link href={base || "/"} style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <ArrowLeft size={14} /> {t("Back to Storefront")}
        </Link>

        {pageErr || !page ? (
          <div className="sfEmpty">
            <div className="sfEmpty__icon"><FileText /></div>
            <h3>{t("Page not found")}</h3>
            <p>{pageErr || "This store page is not published yet."}</p>
            <Link href={base || "/"} className="sfEmpty__action" style={{ textDecoration: "none" }}>
              Return to Storefront
            </Link>
          </div>
        ) : (
          <div style={{ background: "var(--sf-card, #ffffff)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: "18px", padding: "34px", display: "grid", gap: "18px" }}>
            <h1 style={{ margin: 0, fontSize: "30px", fontWeight: 800, letterSpacing: "-0.025em" }}>{page.title}</h1>
            <div
              className="storefrontRichPage"
              style={{ fontSize: "15px", lineHeight: 1.75, color: "var(--sf-ink-2, #2d3444)" }}
              dangerouslySetInnerHTML={{ __html: page.bodyHtml || "" }}
            />
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
