"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Package, Search, ShoppingBag, Truck } from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages, isSampleProduct } from "../../lib/brandHelpers";
import { pageSettings } from "../../lib/storePages";
import StorefrontShell, { StorefrontSkeleton } from "./StorefrontShell";
import { useStoreBase } from "./StoreBase";
import StoreReviews, { Stars } from "./StoreReviews";
import { cartLine, useStoreCart } from "./storeCart";
import { ProductCard, StorefrontHomeView, useStorefrontPage } from "./StorefrontViews";
import { ProductOffers, useStoreOffers } from "./StoreExtras";
import StoreQuestions from "./StoreQuestions";
import { t, translateAll } from "../../lib/storeI18n";
import { photo, sized } from "../../lib/storeImage";
import { contentsOf, track, trackAdd } from "../../lib/tracking";
import { chartRows, LOW_STOCK, saveViewed, SizeChart, StickyBuy, stockText, TrustBadges, useRecentlyViewed } from "./StoreCro";
import { openSideCart } from "./StoreSideCart";
import { StockAlertForm } from "./StoreSignups";
import { WishlistButton, wishlistOn } from "./storeWishlist";

/* Products page (also collections) and product page. Texts and switches come from Online store → Themes. */

const PAGE_SIZE = 24;
const SORTS = [
  { id: "", label: "Featured" },
  { id: "newest", label: "Newest" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
];
const accentOf = (store) => (/^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#c4511f");
const categoriesOf = (p) => (Array.isArray(p.categories) && p.categories.length ? p.categories : [p.category]).filter(Boolean);

function sortProducts(list, sort) {
  if (sort === "newest") return [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  if (sort === "low") return [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  if (sort === "high") return [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  return list;
}

function TrackView({ slug, product }) {
  useEffect(() => {
    saveViewed(slug, product.id);
    track("ViewContent", { valueMinor: Number(product.priceMinor || 0), contents: contentsOf([product]) });
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per product
  return null;
}

function Notice({ title, children }) {
  return (
    <div className="sfNotice">
      <Package size={30} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

// =========================================================================== products
export function StorefrontProductsView({ slug, preview = false, collection = "", initial = {} }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontPage(slug, preview);
  const [query, setQuery] = useState(initial.q || "");
  const [category, setCategory] = useState(initial.category || "");
  const [sort, setSort] = useState(SORTS.some((s) => s.id === initial.sort) ? initial.sort : "");
  const [limit, setLimit] = useState(PAGE_SIZE);

  // Keep the filters in the address, so a filtered list can be shared and survives "back".
  useEffect(() => {
    if (preview) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category) params.set("category", category);
    if (sort) params.set("sort", sort);
    const search = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  }, [preview, query, category, sort]);

  useEffect(() => {
    const search = query.trim();
    if (preview || search.length < 2) return undefined;
    const timer = setTimeout(() => track("Search", { search }), 1200);
    return () => clearTimeout(timer);
  }, [preview, query]);

  const group = collection ? (data?.collections || []).find((c) => c.handle === collection) : null;
  const products = useMemo(() => {
    const all = (data?.products || []).filter((p) => !isSampleProduct(p));
    return collection ? all.filter((p) => (p.collectionHandles || []).includes(collection)) : all;
  }, [data?.products, collection]);
  const categories = useMemo(() => [...new Set(products.flatMap(categoriesOf))], [products]);
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = products.filter((p) => {
      if (category && !categoriesOf(p).includes(category)) return false;
      const haystack = [p.title, p.brand, p.sku, ...categoriesOf(p), ...(p.tags || [])].join(" ").toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
    return sortProducts(hits, sort);
  }, [products, query, category, sort]);

  if (loading) return <StorefrontSkeleton />;
  if (!data?.store) return <StorefrontHomeView slug={slug} />;

  const { store, pages = [] } = data;
  const page = translateAll(pageSettings(store, "products"));
  const heading = group?.title || page.heading;
  const intro = group ? group.description : page.text;
  const missing = collection && !group;

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} products={preview ? null : products} preview={preview} title={missing ? t("Collection not found") : group?.seoTitle || heading}>
      <div className="sfPage sfPage--wide">
        {missing ? (
          <Notice title={t("Collection not found")}>
            <Link className="sfBtn" href={`${base}/products`}>
              {t("See all products")}
            </Link>
          </Notice>
        ) : (
          <>
            <header className="sfHead">
              <h1 data-mm-field="heading">{heading}</h1>
              {intro && <p data-mm-field="text">{intro}</p>}
            </header>

            {(page.showSearch || page.showSort || (page.showFilters && categories.length > 1)) && (
              <div className="sfTools">
                {page.showFilters && categories.length > 1 && (
                  <div className="sfChips" data-mm-field="showFilters" role="group" aria-label={t("Categories")}>
                    {["", ...categories].map((c) => (
                      <button key={c} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); setLimit(PAGE_SIZE); }}>
                        {c || t("All")}
                      </button>
                    ))}
                  </div>
                )}
                <div className="sfTools__end">
                  {page.showSearch && (
                    <label className="sfSearch" data-mm-field="showSearch">
                      <Search size={15} aria-hidden="true" />
                      <input type="search" value={query} placeholder={t("Search products")} aria-label={t("Search products")} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE_SIZE); }} />
                    </label>
                  )}
                  {page.showSort && (
                    <select className="sfSelect" data-mm-field="showSort" value={sort} aria-label={t("Sort products")} onChange={(e) => setSort(e.target.value)}>
                      {SORTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {t(s.label)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}

            {shown.length ? (
              <div className="sfGrid" data-cols={page.columns} data-mm-field="columns">
                {shown.slice(0, limit).map((p) => (
                  <ProductCard key={p.id} store={store} preview={preview} product={p} slug={slug} currency={store.currencyCode} accent={accentOf(store)} shape={page.imageShape} showStock={page.showStock} />
                ))}
              </div>
            ) : (
              <Notice title={products.length ? t("Nothing matches") : t("No products yet")}>
                {products.length > 0 && (
                  <button type="button" className="sfBtn" onClick={() => { setQuery(""); setCategory(""); }}>
                    {t("Show everything")}
                  </button>
                )}
              </Notice>
            )}
            {shown.length > limit && (
              <button type="button" className="sfBtn sfBtn--line sfMore" onClick={() => setLimit(limit + PAGE_SIZE)}>
                {t("Show more ({n})", { n: shown.length - limit })}
              </button>
            )}
          </>
        )}
      </div>
    </StorefrontShell>
  );
}

// =========================================================================== product
const SIZE_RX = /size|مقاس|سائز/i;
/** Option names shared by every variant ("Size", "Colour"), or [] when variants only have a title. */
function optionNames(variants) {
  const names = Object.keys(variants[0]?.options || {});
  return names.length && variants.every((v) => names.every((n) => v.options?.[n])) ? names : [];
}

export function StorefrontProductView({ slug, handle = "", preview = false }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontPage(slug, preview);
  const [variantId, setVariantId] = useState("");
  const [photo, setPhoto] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const cart = useStoreCart(slug);
  const { offers } = useStoreOffers(slug, data?.store);
  const buttons = useRef(null);

  useEffect(() => {
    if (!added) return undefined;
    const timer = setTimeout(() => setAdded(false), 2600);
    return () => clearTimeout(timer);
  }, [added]);

  const products = useMemo(() => (data?.products || []).filter((p) => !isSampleProduct(p)), [data?.products]);
  const openId = products.find((p) => p.slug === handle || p.sku === handle)?.id || "";
  const viewed = useRecentlyViewed(slug, products, { except: openId, preview });

  if (loading) return <StorefrontSkeleton />;
  if (!data?.store) return <StorefrontHomeView slug={slug} />;

  const { store, pages = [] } = data;
  const page = translateAll(pageSettings(store, "product"));
  const sideCart = pageSettings(store, "cart").showSideCart;
  const product = preview && !handle ? products.find((p) => p.inStock) || products[0] : products.find((p) => p.slug === handle || p.sku === handle);

  if (!product) {
    return (
      <StorefrontShell slug={slug} store={store} pages={pages} title={t("Product unavailable")}>
        <div className="sfPage">
          <Notice title={preview ? "Add a product to see this page" : t("This product is no longer available")}>
            <Link className="sfBtn" href={`${base}/products`}>
              {t("See all products")}
            </Link>
          </Notice>
        </div>
      </StorefrontShell>
    );
  }

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const active = variants.find((v) => v.id === variantId) || variants.find((v) => v.inStock) || variants[0] || null;
  const names = optionNames(variants);
  const currency = product.currencyCode || store.currencyCode;
  const price = Number(active?.price ?? product.price ?? 0);
  const compare = Number(active?.compareAtPrice ?? product.compareAtPrice ?? 0);
  const stock = Number((active || product).availableStock || 0);
  const inCart = cart.lines.find((l) => l.productId === product.id && (l.variantId || "") === (active?.id || ""))?.quantity || 0;
  const left = Math.max(0, stock - inCart);
  const colourPhotos = product.colorImages?.[active?.color] || [];
  const images = [...new Set([active?.imageUrl, ...colourPhotos, ...getRealProductImages(product)].filter(Boolean))];
  const mainPhoto = images.includes(photo) ? photo : images[0];
  const rating = page.showReviews && Number(product.rating?.count || 0) > 0 ? product.rating : null;
  const related = page.showRelated
    ? products
        .filter((p) => p.id !== product.id)
        .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category) || Number(Boolean(b.inStock)) - Number(Boolean(a.inStock)))
        .slice(0, 4)
    : [];
  // What is already in "You may also like" is not shown again.
  const recent = page.showRecent ? viewed.filter((p) => preview || !related.includes(p)) : [];
  const saving = page.showSavings && compare > price ? compare - price : 0;
  // The product's own chart, or the one for all products that come in sizes.
  const hasSizes = names.some((n) => SIZE_RX.test(n)) || product.sizes?.length > 0;
  const chart = page.showSizeChart ? [product.sizeChart, hasSizes ? page.sizeChartText : ""].find((c) => chartRows(c).length) || "" : "";
  const sizeName = names.find((n) => SIZE_RX.test(n)) || "";
  const choice = variants.length > 1 ? active?.title || "" : "";

  function pickVariant(v) {
    if (!v) return;
    setVariantId(v.id);
    setPhoto("");
    setQty(1);
  }
  const pickOption = (name, value) => {
    const wanted = { ...active.options, [name]: value };
    const withValue = variants.filter((v) => v.options[name] === value);
    pickVariant(withValue.find((v) => names.every((n) => v.options[n] === wanted[n])) || withValue.find((v) => v.inStock) || withValue[0]);
  };

  function addToCart(goToCheckout) {
    if (preview || !left) return;
    const line = cartLine(product, active);
    cart.add(line, Math.min(qty, left));
    trackAdd(line, Math.min(qty, left));
    setQty(1);
    if (goToCheckout) window.location.assign(`${base}/checkout`);
    else {
      setAdded(true);
      if (sideCart) openSideCart(slug);
    }
  }

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} products={preview ? null : products} preview={preview} title={product.seoTitle || product.title}>
      {!preview && <TrackView slug={slug} product={product} />}
      <div className="sfPage">
        <Link className="sfBack" href={`${base}/products`}>
          <ArrowLeft size={14} /> {t("All products")}
        </Link>

        <div className="sfProduct" data-side={page.imageSide}>
          <div className="sfGallery" data-mm-field="imageSide">
            <div className="sfGallery__main">{mainPhoto ? <img key={mainPhoto} {...photo(mainPhoto, { sizes: "(min-width: 820px) 520px, 100vw", max: 1280, first: true })} alt={product.title} /> : <Package size={38} />}</div>
            {images.length > 1 && (
              <div className="sfGallery__thumbs">
                {images.map((src, i) => (
                  <button key={src} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={src === mainPhoto} onClick={() => setPhoto(src)}>
                    <img src={sized(src, 160)} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="sfInfo">
            {product.category && (
              <Link className="sfInfo__cat" href={`${base}/products?category=${encodeURIComponent(product.category)}`}>
                {product.category}
              </Link>
            )}
            <h1>{product.title}</h1>
            {rating && (
              <div className="sfInfo__rating">
                <Stars value={Number(rating.average)} /> {rating.average} ({rating.count})
              </div>
            )}
            <div className="sfPrice">
              <b>{formatTenantMoney(price, currency)}</b>
              {compare > price && <s>{formatTenantMoney(compare, currency)}</s>}
              {saving > 0 && (
                <span className="sfSave" data-mm-field="showSavings">
                  {t("You save {amount} ({n}%)", { amount: formatTenantMoney(saving, currency), n: Math.round((saving / compare) * 100) })}
                </span>
              )}
            </div>

            {names.map((name) => (
              <fieldset key={name} className="sfOption">
                <legend>
                  {t(name)}: <span>{active.options[name]}</span>
                </legend>
                {[...new Set(variants.map((v) => v.options[name]))].map((value) => {
                  const match = variants.find((v) => names.every((n) => v.options[n] === (n === name ? value : active.options[n])));
                  const swatch = product.colorHexMap?.[value];
                  return (
                    <button key={value} type="button" aria-pressed={active.options[name] === value} data-out={match?.inStock ? undefined : ""} onClick={() => pickOption(name, value)}>
                      {/^#[0-9a-f]{3,8}$/i.test(swatch || "") && <i style={{ background: swatch }} />}
                      {value}
                    </button>
                  );
                })}
                {chart && name === sizeName && <SizeChart text={chart} title={product.title} />}
              </fieldset>
            ))}
            {!names.length && variants.length > 1 && (
              <fieldset className="sfOption">
                <legend>{t("Option")}</legend>
                {variants.map((v) => (
                  <button key={v.id} type="button" aria-pressed={v.id === active.id} data-out={v.inStock ? undefined : ""} onClick={() => pickVariant(v)}>
                    {v.title}
                  </button>
                ))}
              </fieldset>
            )}

            {chart && !sizeName && <SizeChart text={chart} title={product.title} />}

            <div className="sfStock" data-mm-field="showStock" data-out={stock > 0 ? undefined : ""} data-low={page.showStock && stock > 0 && stock <= LOW_STOCK ? "" : undefined}>
              {stock > 0 ? (page.showStock ? stockText(stock) : t("In stock")) : t("Out of stock")}
            </div>

            <div className="sfBuy" ref={buttons}>
              <div className="sfQty">
                <button type="button" aria-label={t("Decrease quantity")} disabled={qty <= 1} onClick={() => setQty(qty - 1)}>
                  −
                </button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label={t("Increase quantity")} disabled={qty >= left} onClick={() => setQty(qty + 1)}>
                  +
                </button>
              </div>
              <button type="button" data-mm-field="addText" className={page.showBuyNow ? "sfBtn sfBtn--line" : "sfBtn"} disabled={!left} onClick={() => addToCart(false)}>
                <ShoppingBag size={16} /> {added ? t("Added ✓") : page.addText}
              </button>
              {page.showBuyNow && (
                <button type="button" data-mm-field="buyText" className="sfBtn" disabled={!left} onClick={() => addToCart(true)}>
                  {page.buyText}
                </button>
              )}
              {wishlistOn(store) && <WishlistButton slug={slug} product={product} preview={preview} className="sfHeartBtn" />}
            </div>
            {stock <= 0 && active?.id && page.showStockAlert && <StockAlertForm key={active.id} slug={slug} store={store} variantId={active.id} preview={preview} />}
            {stock > 0 && !left && <p className="sfMuted">{t("You already have all available units in your cart.")}</p>}
            {added && (
              <Link className="sfLink" href={`${base}/cart`}>
                {t("View cart ({n})", { n: cart.count })}
              </Link>
            )}
            {page.showTrust && <TrustBadges store={store} />}
            {page.note && (
              <p className="sfNote" data-mm-field="note">
                {page.note}
              </p>
            )}
            <p className="sfDelivery">
              <Truck size={15} /> {t("Delivery: {time}", { time: store.shipping?.estimatedDeliveryWindow || t("3–5 business days") })}
            </p>
            {product.description && <p className="sfDescription">{product.description}</p>}
          </div>
        </div>

        <ProductOffers offers={offers} product={product} products={products} currency={currency} cart={cart} preview={preview} onAdded={sideCart ? () => openSideCart(slug) : undefined} />

        {page.showReviews && <StoreReviews slug={slug} productId={product.id} showForm={page.showReviewForm} photos={Boolean(store.features?.reviewPhotos)} preview={preview} />}
        {page.showQuestions && <StoreQuestions slug={slug} productId={product.id} preview={preview} />}

        {related.length > 0 && (
          <section className="sfBlock">
            <h2 data-mm-field="relatedHeading">{page.relatedHeading}</h2>
            <div className="sfGrid" data-cols="4">
              {related.map((p) => (
                <ProductCard key={p.id} store={store} preview={preview} product={p} slug={slug} currency={store.currencyCode} accent={accentOf(store)} shape="portrait" showStock={false} />
              ))}
            </div>
          </section>
        )}
        {recent.length > 0 && (
          <section className="sfBlock">
            <h2 data-mm-field="recentHeading">{page.recentHeading}</h2>
            <div className="sfGrid" data-cols="4">
              {recent.map((p) => (
                <ProductCard key={p.id} store={store} preview={preview} product={p} slug={slug} currency={store.currencyCode} accent={accentOf(store)} shape="portrait" showStock={false} />
              ))}
            </div>
          </section>
        )}
      </div>
      {page.showStickyBar && left > 0 && (
        <StickyBuy watch={buttons} price={formatTenantMoney(price, currency)} detail={choice}>
          <button type="button" className={page.showBuyNow ? "sfBtn sfBtn--line" : "sfBtn"} aria-label={page.addText} onClick={() => addToCart(false)}>
            <ShoppingBag size={18} /> {!page.showBuyNow && page.addText}
          </button>
          {page.showBuyNow && (
            <button type="button" className="sfBtn" onClick={() => addToCart(true)}>
              {page.buyText}
            </button>
          )}
        </StickyBuy>
      )}
    </StorefrontShell>
  );
}
