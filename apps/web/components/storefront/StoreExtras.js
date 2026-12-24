"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Globe, Package, Plus, X } from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages, isSampleProduct } from "../../lib/brandHelpers";
import { LANGUAGE_NAMES, t } from "../../lib/storeI18n";
import { savePrefs, storeGet, visitorCountry, visitorId } from "../../lib/storeVisitor";
import { hasPixels, readConsent, saveConsent, startCounting, startTracking, track, trackAdd } from "../../lib/tracking";
import { sized } from "../../lib/storeImage";
import { cartLine } from "./storeCart";

const minorMoney = (minor, currency) => formatTenantMoney(Number(minor || 0) / 100, currency);
const inFrame = () => typeof window !== "undefined" && window.parent !== window;

// --------------------------------------------------------------------------- language and currency
/** Language and currency menus; nothing when the store has one of each. */
export function StoreSwitcher({ slug, store, floating = false }) {
  const languages = store?.language?.options || [];
  const markets = store?.market?.options || [];
  if (languages.length < 2 && markets.length < 2) return null;
  // Prices and texts come from the server, so the page is loaded again in the new choice.
  const pick = (patch) => {
    savePrefs(slug, patch);
    window.location.reload();
  };
  return (
    <div className="sfSwitch" data-floating={floating ? "" : undefined}>
      <Globe size={14} aria-hidden="true" />
      {languages.length > 1 && (
        <select aria-label={t("Language")} value={store.language.current} onChange={(e) => pick({ lang: e.target.value })}>
          {languages.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]?.native || l}</option>)}
        </select>
      )}
      {markets.length > 1 && (
        <select aria-label={t("Currency")} value={store.market.current} onChange={(e) => pick({ market: e.target.value })}>
          {markets.map((m) => <option key={m.id} value={m.id}>{m.name ? `${m.currency} · ${m.name}` : m.currency}</option>)}
        </select>
      )}
    </div>
  );
}

/** Countries the shopper can choose at checkout: the store's own and those of its markets. */
export function deliveryCountries(store) {
  const own = store?.countryCode || "";
  const others = (store?.market?.options || []).flatMap((m) => m.countries || []);
  return others.length ? [...new Set([own, ...others])].filter(Boolean) : own ? [own] : [];
}
export function defaultCountry(store) {
  const market = (store?.market?.options || []).find((m) => m.id === store.market.current);
  if (market?.countries?.length) return market.countries.includes(visitorCountry()) ? visitorCountry() : market.countries[0];
  return store?.countryCode || "";
}

// --------------------------------------------------------------------------- pixels and consent
let lastView = "";
/** Loads the store's pixels, reports the page view and, if the store wants it, asks for permission first. */
export function StoreTracking({ slug, store }) {
  const pixels = store?.trackingPixels;
  const path = usePathname();
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (store) startCounting(slug, pixels);
    if (!hasPixels(pixels) || inFrame()) return;
    setAsk(Boolean(pixels.consentBanner) && !readConsent(slug));
    startTracking(slug, pixels, store.currencyCode);
    if (lastView === path) return;
    lastView = path;
    track("PageView");
  }, [slug, pixels, path, store?.currencyCode]);
  if (!ask) return null;
  const answer = (value) => {
    saveConsent(slug, value);
    setAsk(false);
    startTracking(slug, pixels, store.currencyCode);
  };
  return (
    <div className="sfConsent" role="region" aria-label="Cookies">
      <p>{t("We use cookies to see which ads work and to improve the store. Is that okay?")}</p>
      <button type="button" onClick={() => answer("no")}>{t("Decline")}</button>
      <button type="button" data-main="" onClick={() => answer("yes")}>{t("Accept")}</button>
    </div>
  );
}

// --------------------------------------------------------------------------- bundles, builder, cart offers
const loaded = new Map();
/** Live offers for this visitor. During an offer test the server leaves out the ones they should not see. */
export function useStoreOffers(slug, store, off = false) {
  const [data, setData] = useState({ offers: [], message: "" });
  const market = store?.market?.current;
  const country = store ? defaultCountry(store) : "";
  useEffect(() => {
    if (!market || off) return undefined;
    let alive = true;
    const key = `${slug}|${market}|${country}`;
    if (!loaded.has(key)) {
      loaded.set(
        key,
        storeGet(slug, "offers", { marketId: market, ...(country ? { countryCode: country } : {}), visitorId: visitorId() })
          .then((r) => (r.ok ? r.json() : { offers: [], message: "" }))
          .catch(() => ({ offers: [], message: "" })),
      );
    }
    loaded.get(key).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [slug, market, country, off]);
  return data;
}

/** What an offer takes off an amount. The cart works it out again on the server. */
export function offerSaving(offer, totalMinor) {
  const value = Number(offer.discountValue || 0);
  const saving = offer.discountKind === "percentage" ? Math.round((totalMinor * value) / 100) : offer.discountKind === "fixed" ? value : offer.discountKind === "fixed_price" ? totalMinor - value : 0;
  return Math.min(totalMinor, Math.max(0, saving));
}

const firstVariant = (p) => (p.variants || []).find((v) => v.inStock) || p.variants?.[0] || null;
const priceOf = (p, v) => Number(v?.priceMinor ?? p.priceMinor ?? 0);
const stockOf = (p, v) => Number((v || p).availableStock || 0);

function OfferPrice({ offer, total, currency }) {
  const saving = offerSaving(offer, total);
  return (
    <p className="sfOffer__price">
      <b>{t("Bought together: {price}", { price: minorMoney(total - saving, currency) })}</b>
      {saving > 0 && <s>{minorMoney(total, currency)}</s>}
      {saving > 0 && <span>{t("You save {amount}", { amount: minorMoney(saving, currency) })}</span>}
    </p>
  );
}
function OfferHead({ offer }) {
  return (
    <div>
      <h2>{t(offer.title)}</h2>
      {offer.subtitle && <p className="sfMuted">{t(offer.subtitle)}</p>}
    </div>
  );
}
function Thumb({ product, variant }) {
  const src = variant?.imageUrl || getRealProductImages(product)[0];
  return <span className="sfOffer__img">{src ? <img src={sized(src, 320)} alt="" loading="lazy" /> : <Package size={20} />}</span>;
}
function VariantSelect({ product, value, onChange }) {
  return (
    <select className="sfSelect" aria-label={t("Choose for {name}", { name: product.title })} value={value?.id || ""} onChange={(e) => onChange(product.variants.find((v) => v.id === e.target.value))}>
      {product.variants.map((v) => <option key={v.id} value={v.id} disabled={!v.inStock}>{v.title}{v.inStock ? "" : ` · ${t("Out of stock")}`}</option>)}
    </select>
  );
}

function BundleBlock({ offer, products, currency, onAdd }) {
  const [picked, setPicked] = useState({});
  const [done, setDone] = useState(false);
  const rows = (offer.items || []).map((i) => {
    const product = products.find((p) => p.id === i.productId);
    const fixed = product?.variants?.find((v) => v.id === i.variantId) || null;
    return { product, fixed, quantity: Number(i.quantity || 1), variant: fixed || picked[i.productId] || (product && firstVariant(product)) };
  });
  if (!rows.length || rows.some((r) => !r.product || stockOf(r.product, r.variant) < r.quantity)) return null;
  const total = rows.reduce((s, r) => s + priceOf(r.product, r.variant) * r.quantity, 0);
  return (
    <section className="sfOffer">
      <OfferHead offer={offer} />
      <div className="sfOffer__items">
        {rows.map((r, i) => (
          <div key={r.product.id} className="sfOffer__item">
            {i > 0 && <Plus size={16} aria-hidden="true" className="sfOffer__plus" />}
            <Thumb product={r.product} variant={r.variant} />
            <span>
              <b>{r.quantity > 1 ? `${r.quantity} × ` : ""}{r.product.title}</b>
              <small>{minorMoney(priceOf(r.product, r.variant) * r.quantity, currency)}</small>
            </span>
            {!r.fixed && r.product.variants?.length > 1 && <VariantSelect product={r.product} value={r.variant} onChange={(v) => setPicked({ ...picked, [r.product.id]: v })} />}
          </div>
        ))}
      </div>
      <OfferPrice offer={offer} total={total} currency={currency} />
      <button type="button" className="sfBtn" onClick={() => { onAdd(rows.map((r) => [cartLine(r.product, r.variant), r.quantity])); setDone(true); }}>
        {done ? t("Added ✓") : t("Add all to cart")}
      </button>
    </section>
  );
}

function BuilderBlock({ offer, products, currency, onAdd }) {
  const [picks, setPicks] = useState([]); // [{ product, variant }]
  const [chosen, setChosen] = useState({});
  const [done, setDone] = useState(false);
  const pool = products.filter((p) => offer.productIds.includes(p.id) && p.inStock);
  const need = Number(offer.pick || 3);
  if (!pool.length) return null;
  const total = picks.reduce((s, p) => s + priceOf(p.product, p.variant), 0);
  const left = need - picks.length;
  const countOf = (v, p) => picks.filter((x) => x.product.id === p.id && x.variant?.id === v?.id).length;
  return (
    <section className="sfOffer">
      <OfferHead offer={offer} />
      <div className="sfOffer__pool">
        {pool.slice(0, 24).map((p) => {
          const variant = chosen[p.id] || firstVariant(p);
          return (
            <div key={p.id} className="sfOffer__tile">
              <Thumb product={p} variant={variant} />
              <b>{p.title}</b>
              <small>{minorMoney(priceOf(p, variant), currency)}</small>
              {p.variants?.length > 1 && <VariantSelect product={p} value={variant} onChange={(v) => setChosen({ ...chosen, [p.id]: v })} />}
              <button type="button" className="sfBtn sfBtn--line" disabled={!left || countOf(variant, p) >= stockOf(p, variant)} onClick={() => { setPicks([...picks, { product: p, variant }]); setDone(false); }}>{t("Add")}</button>
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="sfMuted">{t("Picked {n} of {total}", { n: picks.length, total: need })}</p>
      {picks.length > 0 && (
        <div className="sfChips">
          {picks.map((x, i) => (
            <button key={i} type="button" aria-label={t("Remove {name}", { name: x.product.title })} onClick={() => setPicks(picks.filter((_, k) => k !== i))}>
              {x.product.title}{x.variant && x.product.variants.length > 1 ? ` (${x.variant.title})` : ""} <X size={12} />
            </button>
          ))}
        </div>
      )}
      {!left && <OfferPrice offer={offer} total={total} currency={currency} />}
      <button type="button" className="sfBtn" disabled={left > 0} onClick={() => { onAdd(picks.map((x) => [cartLine(x.product, x.variant), 1])); setPicks([]); setDone(true); }}>
        {done && !picks.length ? <><Check size={16} /> {t("Added ✓")}</> : left > 0 ? t("Pick {n} more", { n: left }) : t("Add all to cart")}
      </button>
    </section>
  );
}

/** Bundles and builders that include this product. */
export function ProductOffers({ offers, product, products, currency, cart, preview, onAdded }) {
  const mine = offers.filter((o) => (o.kind === "bundle" && o.items?.some((i) => i.productId === product.id)) || (o.kind === "mix_match" && o.productIds?.includes(product.id)));
  function add(lines) {
    if (preview) return;
    for (const [line, quantity] of lines) {
      cart.add(line, quantity);
      trackAdd(line, quantity);
    }
    onAdded?.();
  }
  return mine.map((o) => (o.kind === "bundle" ? <BundleBlock key={o.id} offer={o} products={products} currency={currency} onAdd={add} /> : <BuilderBlock key={o.id} offer={o} products={products} currency={currency} onAdd={add} />));
}

/** Cheaper extras shown in the cart. */
export function CartOffers({ offers, cart, products, currency }) {
  const inCart = useMemo(() => new Set(cart.lines.map((l) => l.productId)), [cart.lines]);
  const extras = offers
    .filter((o) => o.kind === "cart_upsell" && (!o.triggerProductIds?.length || o.triggerProductIds.some((id) => inCart.has(id))))
    .flatMap((o) => o.offerProductIds.filter((id) => !inCart.has(id)).map((id) => ({ offer: o, product: products.find((p) => p.id === id && p.inStock && !isSampleProduct(p)) })))
    .filter((x, i, all) => x.product && all.findIndex((y) => y.product?.id === x.product.id) === i)
    .slice(0, 3);
  const [chosen, setChosen] = useState({});
  if (!extras.length) return null;
  return (
    <section className="sfOffer sfOffer--cart">
      <h2>{t(extras[0].offer.title) || t("Often added with your order")}</h2>
      {extras.map(({ offer, product }) => {
        const variant = chosen[product.id] || firstVariant(product);
        const price = priceOf(product, variant);
        const saving = offerSaving(offer, price);
        return (
          <div key={product.id} className="sfOffer__item">
            <Thumb product={product} variant={variant} />
            <span>
              <b>{product.title}</b>
              <small>{minorMoney(price - saving, currency)} {saving > 0 && <s>{minorMoney(price, currency)}</s>}</small>
            </span>
            {product.variants?.length > 1 && <VariantSelect product={product} value={variant} onChange={(v) => setChosen({ ...chosen, [product.id]: v })} />}
            <button type="button" className="sfBtn sfBtn--line" onClick={() => { const line = cartLine(product, variant); cart.add(line, 1); trackAdd(line, 1); }}><Plus size={14} /> {t("Add")}</button>
          </div>
        );
      })}
    </section>
  );
}
