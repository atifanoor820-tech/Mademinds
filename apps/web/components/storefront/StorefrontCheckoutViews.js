"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, CreditCard, Landmark, Lock, Minus, Package, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { isSampleProduct } from "../../lib/brandHelpers";
import { policyPages } from "../../lib/policyPages";
import { pageSettings } from "../../lib/storePages";
import StorefrontShell, { StorefrontSkeleton } from "./StorefrontShell";
import { useStoreBase } from "./StoreBase";
import { useStorefrontPage } from "./StorefrontViews";
import { cartLine, freshLines, replaceCart, useStoreCart } from "./storeCart";
import { CartOffers, defaultCountry, deliveryCountries, useStoreOffers } from "./StoreExtras";
import { countryName } from "../../lib/countries";
import { storeLang, t, translateAll } from "../../lib/storeI18n";
import { cartToken, readCustomerToken, setCartToken, storeGet, visitorId } from "../../lib/storeVisitor";
import { sized } from "../../lib/storeImage";
import { contentsOf, track, trackingContext } from "../../lib/tracking";
import { FreeDeliveryBar, TrustBadges } from "./StoreCro";

/* Hosted storefront cart + checkout. All money is re-priced on the server; the browser only displays it. */

const S = {
  card: { background: "var(--sf-card, #ffffff)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 16, padding: 22 },
  label: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--sf-ink-2, #2d3444)" },
  input: { height: 44, borderRadius: 10, border: "1px solid var(--sf-line-strong, #d1d6e2)", padding: "0 12px", fontSize: 16, color: "var(--sf-ink, #11141c)", background: "var(--sf-card, #ffffff)", width: "100%", boxSizing: "border-box" },
  error: { padding: "10px 12px", borderRadius: 10, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: 13 },
  muted: { fontSize: 13, color: "var(--sf-muted, #5a6376)" },
  h2: { margin: "0 0 14px", fontSize: 16, fontWeight: 800, color: "var(--sf-ink, #11141c)" },
};

const checkoutStateKey = (slug) => `mm-checkout:${slug}`;
function readCheckoutState(slug) {
  try {
    return JSON.parse(window.sessionStorage.getItem(checkoutStateKey(slug)) || "{}");
  } catch {
    return {};
  }
}
function writeCheckoutState(slug, patch) {
  try {
    window.sessionStorage.setItem(checkoutStateKey(slug), JSON.stringify({ ...readCheckoutState(slug), ...patch }));
  } catch {
    // storage unavailable
  }
}

async function postJson(url, body, headers = {}) {
  const res = await fetch(url, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || (Array.isArray(data?.issues) ? data.issues[0]?.message : "") || t("Something went wrong. Please try again.");
    const err = new Error(typeof msg === "string" ? msg : t("Something went wrong. Please try again."));
    err.status = res.status;
    throw err;
  }
  return data;
}

const accentOf = (store) => (/^#[0-9a-fA-F]{6}$/.test(store?.branding?.accentColor || "") ? store.branding.accentColor : "#008060");

const nothing = () => {};
/** The shopper's cart. In the store editor: two sample items, and the merchant's own cart is left alone. */
function usePageCart(slug, preview, products) {
  const cart = useStoreCart(slug);
  const sample = useMemo(() => {
    const real = preview ? (products || []).filter((p) => !isSampleProduct(p)) : [];
    const picked = real.filter((p) => p.inStock).slice(0, 2);
    return (picked.length ? picked : real.slice(0, 2)).map((p) => ({ ...cartLine(p, (p.variants || []).find((v) => v.inStock) || p.variants?.[0] || null), quantity: 1 }));
  }, [preview, products]);
  const lines = useMemo(() => freshLines(cart.lines, products), [cart.lines, products]);
  if (!preview) return { ...cart, lines, subtotalMinor: lines.reduce((s, l) => s + Number(l.priceMinor || 0) * l.quantity, 0) };
  return { lines: sample, ready: true, count: sample.length, subtotalMinor: sample.reduce((t, l) => t + l.priceMinor, 0), add: nothing, setQty: nothing, remove: nothing, clear: nothing };
}

/** Merchant's note on cart and checkout. */
function PageNote({ text }) {
  return text ? (
    <p data-mm-field="note" style={{ margin: 0, padding: "12px 14px", borderRadius: 12, background: "var(--sf-soft, #fafbfd)", color: "var(--sf-ink-2, #2d3444)", fontSize: 13.5, lineHeight: 1.55, whiteSpace: "pre-line" }}>
      {text}
    </p>
  ) : null;
}

/** Server-priced cart summary (automatic discounts, coupon, gift cards). */
function useCartPreview(slug, lines, couponCode, giftCardCodes, where, token) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify([lines.map((l) => [l.productId, l.variantId, l.quantity]), couponCode, giftCardCodes, where, token]);

  useEffect(() => {
    if (!lines.length || !where) {
      setPreview(null);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      postJson(`/api/v1/public/store/${encodeURIComponent(slug)}/cart/preview`, {
        items: lines.map((l) => ({ productId: l.productId, ...(l.variantId ? { variantId: l.variantId } : {}), quantity: l.quantity })),
        ...(couponCode ? { couponCode } : {}),
        giftCardCodes: giftCardCodes || [],
        ...where,
        visitorId: visitorId(),
      }, token ? { "X-Customer-Token": token } : {})
        .then((d) => {
          if (!alive) return;
          setPreview(d);
          setError("");
        })
        .catch((err) => alive && setError(err.message))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, key]);

  return { preview, error, loading };
}

function QtyControl({ value, max, onChange }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", border: "1px solid var(--sf-line-strong, #d1d6e2)", borderRadius: 9, overflow: "hidden", height: 34 }}>
      <button type="button" aria-label={t("Decrease quantity")} onClick={() => onChange(value - 1)} style={{ width: 32, height: "100%", border: 0, background: "var(--sf-soft, #fafbfd)", cursor: "pointer", color: "inherit", display: "grid", placeItems: "center" }}>
        <Minus size={13} />
      </button>
      <span style={{ minWidth: 30, textAlign: "center", fontWeight: 700, fontSize: 13.5 }}>{value}</span>
      <button
        type="button"
        aria-label={t("Increase quantity")}
        disabled={max && value >= max}
        onClick={() => onChange(value + 1)}
        style={{ width: 32, height: "100%", border: 0, background: "var(--sf-soft, #fafbfd)", cursor: "pointer", color: "inherit", display: "grid", placeItems: "center", opacity: max && value >= max ? 0.4 : 1 }}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}

function LineThumb({ src, alt }) {
  return src ? (
    <img src={sized(src, 160)} alt={alt} style={{ width: 64, height: 64, borderRadius: 10, objectFit: "cover", border: "1px solid var(--sf-line, #eef1f7)", flexShrink: 0 }} />
  ) : (
    <div style={{ width: 64, height: 64, borderRadius: 10, background: "var(--sf-soft, #f4f6fb)", display: "grid", placeItems: "center", color: "var(--sf-muted, #8a93a6)", flexShrink: 0 }}>
      <Package size={20} />
    </div>
  );
}

const freeByPromo = (preview) => (preview?.automaticDiscounts || []).some((a) => a.kind === "free_shipping");
/** Delivery and what is left to pay, with the delivery option picked at checkout (if any). */
function amounts(preview, shippingMinor) {
  const ship = shippingMinor == null ? preview.shippingMinor : freeByPromo(preview) ? 0 : shippingMinor;
  return { ship, due: Math.max(0, Math.max(0, preview.subtotalMinor - preview.discountMinor + ship) - Number(preview.giftCardAppliedMinor || 0)) };
}

function SummaryRows({ preview, currency, shippingMinor, shippingLabel }) {
  const m = (v) => formatTenantMoney(Number(v || 0) / 100, currency);
  if (!preview) return null;
  const { ship, due } = amounts(preview, shippingMinor);
  const row = (label, value, strong) => (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: strong ? 16 : 14, fontWeight: strong ? 800 : 500, color: strong ? "var(--sf-ink, #11141c)" : "var(--sf-ink-2, #2d3444)" }}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {row(t("Subtotal"), m(preview.subtotalMinor))}
      {preview.automaticDiscountMinor > 0 && row((preview.automaticDiscounts || []).map((a) => t(a.title)).filter(Boolean).join(", ") || t("Automatic discount"), `− ${m(preview.automaticDiscountMinor)}`)}
      {preview.couponDiscountMinor > 0 && row(t("Coupon {code}", { code: preview.coupon?.code || "" }), `− ${m(preview.couponDiscountMinor)}`)}
      {row(shippingLabel || t("Shipping"), ship === 0 ? t("Free") : m(ship))}
      {preview.giftCardAppliedMinor > 0 && row(t("Gift card"), `− ${m(preview.giftCardAppliedMinor)}`)}
      <div style={{ borderTop: "1px solid var(--sf-line, #eef1f7)", margin: "4px 0" }} />
      {row(preview.giftCardAppliedMinor > 0 ? t("To pay") : t("Total"), m(due), true)}
    </div>
  );
}

function StoreNotFound() {
  return (
    <div style={{ padding: 48, textAlign: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
      {t("Store not found.")} <Link href="/">{t("Go home")}</Link>
    </div>
  );
}

// =========================================================================== cart
export function StorefrontCartView({ slug, preview = false }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontPage(slug, preview);
  const cart = usePageCart(slug, preview, data?.products);
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [recovered, setRecovered] = useState("");
  const { offers } = useStoreOffers(slug, data?.store, preview);
  const products = data?.products;
  const market = data?.store?.market?.current;
  const country = data?.store ? defaultCountry(data.store) : "";
  const where = useMemo(() => (market ? { marketId: market, ...(country ? { countryCode: country } : {}) } : null), [market, country]);

  // Opened from a cart reminder: ?recover=… brings back the cart it was about.
  useEffect(() => {
    if (preview || !products) return;
    const url = new URL(window.location.href);
    const link = url.searchParams.get("recover");
    if (!link) return;
    url.searchParams.delete("recover");
    window.history.replaceState(window.history.state, "", url);
    storeGet(slug, `recover/${encodeURIComponent(link)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.open) return setRecovered("old");
        replaceCart(slug, d.items, products);
        setCartToken(slug, d.cartToken);
        setRecovered("yes");
      })
      .catch(() => setRecovered("old"));
  }, [slug, preview, products]);

  useEffect(() => {
    const st = preview ? {} : readCheckoutState(slug);
    if (st.couponCode) {
      setCoupon(st.couponCode);
      setAppliedCoupon(st.couponCode);
    }
  }, [slug, preview]);

  const { preview: totals, error } = useCartPreview(slug, cart.lines, appliedCoupon, [], where, preview ? "" : readCustomerToken(slug));

  if (loading || !cart.ready) return <StorefrontSkeleton />;
  if (!data?.store) return <StoreNotFound />;
  const { store, pages = [] } = data;
  const accent = accentOf(store);
  const currency = totals?.currencyCode || store.currencyCode;
  const m = (v) => formatTenantMoney(Number(v || 0) / 100, currency);
  const catalogHref = `${base}/products`;
  const page = translateAll(pageSettings(store, "cart"));

  function applyCoupon(e) {
    e.preventDefault();
    const code = coupon.trim().toUpperCase();
    setAppliedCoupon(code);
    if (!preview) writeCheckoutState(slug, { couponCode: code });
  }

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} title={page.heading}>
      <div style={{ maxWidth: 1080, margin: "0 auto", padding: "36px 24px 0", display: "grid", gap: 20 }}>
        <h1 data-mm-field="heading" style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em" }}>{page.heading}</h1>
        <p role="status" className={recovered === "yes" ? "sfSent" : "sfMuted"} hidden={!recovered}>
          {recovered === "yes" ? t("We put your cart back. You can finish your order now.") : t("This cart link is no longer valid.")}
        </p>

        {cart.lines.length === 0 ? (
          <div style={{ ...S.card, textAlign: "center", padding: 48, display: "grid", gap: 12, justifyItems: "center" }}>
            <ShoppingBag size={36} color="var(--sf-muted, #8a93a6)" />
            <p style={{ margin: 0, fontSize: 15, color: "var(--sf-ink-2, #2d3444)" }}>{page.emptyText}</p>
            <Link href={catalogHref} style={{ padding: "11px 20px", borderRadius: "var(--sf-radius, 10px)", background: accent, color: "var(--sf-on-accent, #ffffff)", fontWeight: 700, textDecoration: "none" }}>
              {page.emptyButton}
            </Link>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 20, alignItems: "start" }}>
            <div style={{ ...S.card, display: "grid", gap: 14, gridColumn: "span 1" }}>
              {cart.lines.map((l) => {
                const server = totals?.lines?.find((p) => p.productId === l.productId && (p.variantId || null) === (l.variantId || null));
                const unit = server ? server.unitPriceMinor : l.priceMinor;
                return (
                  <div key={`${l.productId}:${l.variantId || ""}`} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                    <LineThumb src={l.image} alt={l.title} />
                    {/* Title takes the row; on narrow screens price + controls wrap underneath. */}
                    <div style={{ flex: "1 1 150px", minWidth: 0 }}>
                      <Link href={`${base}/products/${encodeURIComponent(l.slug || "")}`} style={{ fontWeight: 700, color: "var(--sf-ink, #11141c)", textDecoration: "none", fontSize: 14.5 }}>
                        {l.title}
                      </Link>
                      {l.variantTitle && <div style={S.muted}>{l.variantTitle}</div>}
                      <div style={{ ...S.muted, marginTop: 2 }}>{t("{price} each", { price: m(unit) })}</div>
                    </div>
                    <div style={{ display: "grid", gap: 6, justifyItems: "end", marginInlineStart: "auto" }}>
                      <strong style={{ fontSize: 14.5 }}>{m(unit * l.quantity)}</strong>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <QtyControl value={l.quantity} max={l.maxQty} onChange={(q) => cart.setQty(l, q)} />
                        <button type="button" aria-label={t("Remove {name}", { name: l.title })} onClick={() => cart.remove(l)} style={{ width: 34, height: 34, borderRadius: 9, border: "1px solid var(--sf-line, #e5e8f0)", background: "var(--sf-card, #ffffff)", cursor: "pointer", display: "grid", placeItems: "center", color: "var(--sf-muted, #8a93a6)" }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              <Link href={catalogHref} style={{ fontSize: 13.5, fontWeight: 650, color: accent, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <ArrowLeft size={14} /> {t("Continue shopping")}
              </Link>
              <CartOffers offers={offers} cart={cart} products={products} currency={store.currencyCode} />
            </div>

            <div style={{ ...S.card, display: "grid", gap: 16, position: "sticky", top: 16 }}>
              <h2 style={{ ...S.h2, margin: 0 }}>{t("Order summary")}</h2>
              {page.showFreeDelivery && <FreeDeliveryBar store={store} subtotalMinor={totals?.subtotalMinor ?? cart.subtotalMinor} free={freeByPromo(totals)} />}
              {page.showCoupon && (
                <form data-mm-field="showCoupon" onSubmit={applyCoupon} style={{ display: "flex", gap: 8 }}>
                  <input style={{ ...S.input, height: 40 }} placeholder={t("Discount code")} value={coupon} onChange={(e) => setCoupon(e.target.value)} />
                  <button type="submit" style={{ height: 40, padding: "0 14px", borderRadius: 10, border: "1px solid var(--sf-line-strong, #d1d6e2)", background: "var(--sf-card, #ffffff)", fontWeight: 700, cursor: "pointer", color: "inherit" }}>
                    {t("Apply")}
                  </button>
                </form>
              )}
              {totals?.coupon && (
                <div style={{ fontSize: 12.5, color: totals.coupon.valid ? "#006e52" : "#b91c1c" }}>{totals.coupon.message}</div>
              )}
              {error && <div style={S.error}>{error}</div>}
              {totals ? <SummaryRows preview={totals} currency={currency} /> : <div style={S.muted}>{t("Calculating…")}</div>}
              <p style={{ ...S.muted, margin: 0, fontSize: 12 }}>{t("Shipping is confirmed at checkout for your city.")}</p>
              <PageNote text={page.note} />
              <Link
                data-mm-field="checkoutText"
                href={`${base}/checkout`}
                aria-disabled={Boolean(error)}
                onClick={(e) => error && e.preventDefault()}
                style={{ height: 48, borderRadius: "var(--sf-radius, 12px)", background: accent, color: "var(--sf-on-accent, #ffffff)", fontWeight: 800, fontSize: 15, display: "grid", placeItems: "center", textDecoration: "none", opacity: error ? 0.5 : 1 }}
              >
                {page.checkoutText}
              </Link>
              {page.showTrust && <TrustBadges store={store} />}
            </div>
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}

// =========================================================================== checkout
const newIdempotencyKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function StorefrontCheckoutView({ slug, preview = false, thanks = false }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontPage(slug, preview);
  const cart = usePageCart(slug, preview, data?.products);

  const [token, setToken] = useState("");
  const [form, setForm] = useState({ customerName: "", customerPhone: "", customerEmail: "", addressLine1: "", addressLine2: "", city: "", postalCode: "", notes: "" });
  const [couponCode, setCouponCode] = useState("");
  const [giftInput, setGiftInput] = useState("");
  const [giftCodes, setGiftCodes] = useState([]);
  const [rates, setRates] = useState(null); // { source, deliverable, options }
  const [rateId, setRateId] = useState("");
  const [ratesLoading, setRatesLoading] = useState(false);
  const [method, setMethod] = useState("");
  const [provider, setProvider] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState(null);
  const idemRef = useRef("");
  const [countryPick, setCountryPick] = useState("");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const store = data?.store;
  const countries = store ? deliveryCountries(store) : [];
  const countryCode = countries.includes(countryPick) ? countryPick : store ? defaultCountry(store) : "";
  const market = store?.market?.current;

  useEffect(() => {
    if (preview) return;
    const st = readCheckoutState(slug);
    if (st.couponCode) setCouponCode(st.couponCode);
    if (st.form) setForm((f) => ({ ...f, ...st.form }));
    // Signed-in customers: prefill contact + default address.
    const saved = readCustomerToken(slug);
    if (!saved) return;
    fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/account/me`, { headers: { "X-Customer-Token": saved }, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.account) return;
        setToken(saved);
        const a = d.account;
        const addr = (a.addresses || []).find((x) => x.isDefault) || (a.addresses || [])[0] || {};
        setForm((f) => ({
          ...f,
          customerName: f.customerName || addr.fullName || a.fullName || "",
          customerPhone: f.customerPhone || addr.phone || a.phone || "",
          customerEmail: f.customerEmail || a.email || "",
          addressLine1: f.addressLine1 || addr.line1 || "",
          addressLine2: f.addressLine2 || addr.line2 || "",
          city: f.city || addr.city || "",
          postalCode: f.postalCode || addr.postalCode || "",
        }));
        if (addr.countryCode) setCountryPick((c) => c || addr.countryCode);
      })
      .catch(() => {});
  }, [slug, preview]);

  // Keep what the shopper typed if they leave and come back (session only).
  useEffect(() => {
    if (!preview) writeCheckoutState(slug, { form: { ...form } });
  }, [slug, form, preview]);

  const [cities, setCities] = useState([]);
  const areas = store?.shipping?.areas;
  useEffect(() => {
    if (!countryCode) return undefined;
    let alive = true;
    import("../../lib/cities").then((l) => alive && setCities(l.cityOptions(countryCode, areas)), () => {});
    return () => {
      alive = false;
    };
  }, [countryCode, areas]);

  const pickedRate = rates?.source === "zones" ? rates.options?.find((o) => o.id === rateId) : null;
  const advanceByCity = Boolean(store?.codAdvance);
  const [cityForPrice, setCityForPrice] = useState("");
  useEffect(() => {
    if (!advanceByCity) return undefined;
    const timer = setTimeout(() => setCityForPrice(form.city.trim()), 500);
    return () => clearTimeout(timer);
  }, [advanceByCity, form.city]);
  const rateFee = pickedRate ? pickedRate.priceMinor : null;
  const where = useMemo(
    () => (market ? { marketId: market, ...(countryCode ? { countryCode } : {}), ...(cityForPrice ? { city: cityForPrice } : {}), ...(rateFee != null ? { shippingMinor: rateFee } : {}) } : null),
    [market, countryCode, cityForPrice, rateFee],
  );
  const { preview: totals, error: previewError } = useCartPreview(slug, cart.lines, couponCode, giftCodes, where, token);
  const currency = totals?.currencyCode || store?.currencyCode || "USD";

  // Lets the store remind the shopper about this cart when they leave without ordering.
  const { customerName, customerPhone, customerEmail, city } = form;
  const itemsKey = JSON.stringify(cart.lines.map((l) => ({ productId: l.productId, variantId: l.variantId || null, quantity: l.quantity })));
  const ordered = Boolean(placed) || placing;
  useEffect(() => {
    const email = /^\S+@\S+\.\S+$/.test(customerEmail.trim()) ? customerEmail.trim() : "";
    const phone = customerPhone.replace(/\D/g, "").length >= 7 ? customerPhone.trim() : "";
    if (preview || thanks || ordered || !market || itemsKey === "[]" || (!email && !phone)) return undefined;
    const timer = setTimeout(() => {
      postJson(`/api/v1/public/store/${encodeURIComponent(slug)}/abandoned-cart`, {
        cartToken: cartToken(slug),
        customerName: customerName.trim(),
        phone,
        email,
        city: city.trim(),
        lang: storeLang(),
        items: JSON.parse(itemsKey),
        marketId: market,
        ...(countryCode ? { countryCode } : {}),
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [slug, preview, thanks, ordered, market, countryCode, itemsKey, customerName, customerPhone, customerEmail, city]);

  const begun = useRef(false);
  useEffect(() => {
    if (preview || thanks || begun.current || !totals) return;
    begun.current = true;
    track("InitiateCheckout", { valueMinor: totals.totalMinor, currency: totals.currencyCode, contents: contentsOf(totals.lines.map((l) => ({ ...l, priceMinor: l.unitPriceMinor }))) });
  }, [preview, thanks, totals]);

  // Shipping options for the entered city.
  const subtotalForRates = totals ? Math.max(0, totals.subtotalMinor - totals.discountMinor) : cart.subtotalMinor;
  const weightGrams = cart.lines.reduce((s, l) => s + Number(l.weightGrams || 0) * l.quantity, 0);
  useEffect(() => {
    const city = form.city.trim();
    if (city.length < 2 || !cart.lines.length) {
      setRates(null);
      return undefined;
    }
    let alive = true;
    setRatesLoading(true);
    const t = setTimeout(() => {
      postJson(`/api/v1/public/store/${encodeURIComponent(slug)}/shipping-rates`, { city, countryCode, subtotalMinor: subtotalForRates, weightGrams, ...(market ? { marketId: market } : {}) })
        .then((d) => {
          if (!alive) return;
          setRates(d);
          setRateId((cur) => (d.options?.some((o) => o.id === cur) ? cur : d.options?.[0]?.id || ""));
        })
        .catch(() => alive && setRates(null))
        .finally(() => alive && setRatesLoading(false));
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [slug, form.city, countryCode, market, subtotalForRates, weightGrams, cart.lines.length]);

  const methods = useMemo(() => {
    const list = store?.payment?.enabledMethods || ["cod"];
    return list.filter((m) => ["cod", "bank_transfer", "online"].includes(m));
  }, [store]);
  const codBlocked = pickedRate && pickedRate.codAvailable === false;

  useEffect(() => {
    if (!methods.length) return;
    setMethod((cur) => {
      if (cur && methods.includes(cur) && !(cur === "cod" && codBlocked)) return cur;
      return methods.find((m) => !(m === "cod" && codBlocked)) || methods[0];
    });
  }, [methods, codBlocked]);
  useEffect(() => {
    const online = store?.payment?.online || [];
    if (online.length && !online.some((o) => o.provider === provider)) setProvider(online[0].provider);
  }, [store, provider]);

  const placeOrder = useCallback(
    async (e) => {
      e.preventDefault();
      if (preview) return; // the editor never places orders
      setError("");
      if (rates && rates.deliverable === false) {
        setError(t("Sorry, we don't deliver to {city} yet.", { city: form.city }));
        return;
      }
      if (method === "cod" && codBlocked) {
        setError(t("Cash on delivery isn't available for this delivery option. Please choose another payment method."));
        return;
      }
      if (!idemRef.current) idemRef.current = newIdempotencyKey();
      setPlacing(true);
      try {
        const res = await postJson(
          `/api/v1/public/store/${encodeURIComponent(slug)}/checkout`,
          {
            items: cart.lines.map((l) => ({ productId: l.productId, ...(l.variantId ? { variantId: l.variantId } : {}), quantity: l.quantity })),
            ...form,
            countryCode: countryCode || undefined,
            ...(pickedRate ? { shippingRateId: pickedRate.id } : {}),
            paymentMethod: method,
            ...((method === "online" || (method === "cod" && totals?.codAdvanceMinor > 0)) && provider ? { paymentProvider: provider } : {}),
            ...(market ? { marketId: market } : {}),
            visitorId: visitorId(),
            cartToken: cartToken(slug),
            tracking: trackingContext(),
            ...(method === "bank_transfer" && paymentReference ? { paymentReference } : {}),
            ...(couponCode ? { couponCode } : {}),
            ...(giftCodes.length ? { giftCardCodes: giftCodes } : {}),
            idempotencyKey: idemRef.current,
          },
          token ? { "X-Customer-Token": token } : {},
        );
        if (optIn && form.customerEmail.trim()) {
          // Not worth holding up the order for; keepalive lets it finish while the page changes.
          fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/subscribe`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.customerEmail.trim(), source: "checkout" }) }).catch(() => {});
        }
        cart.clear();
        setCartToken(slug, ""); // the next cart is a new one
        writeCheckoutState(slug, { couponCode: "", form: {} });
        idemRef.current = "";
        if (res.payment?.payUrl) {
          window.location.assign(`${res.payment.payUrl}?start=1`);
          return;
        }
        setPlaced(res.order);
        track("Purchase", {
          id: `order-${res.order.id}`,
          orderNumber: res.order.orderNumber,
          valueMinor: res.order.totalMinor,
          currency: res.order.currencyCode,
          contents: contentsOf((totals?.lines || []).map((l) => ({ ...l, priceMinor: l.unitPriceMinor }))),
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        setError(err.message);
        // A stock or validation error means a different order next time.
        if (err.status && err.status < 500) idemRef.current = "";
      } finally {
        setPlacing(false);
      }
    },
    [preview, slug, cart, form, countryCode, pickedRate, method, provider, paymentReference, couponCode, giftCodes, token, rates, codBlocked, market, totals, optIn],
  );

  if (loading || !cart.ready) return <StorefrontSkeleton />;
  if (!store) return <StoreNotFound />;
  const pages = data.pages || [];
  const accent = accentOf(store);
  const m = (v) => formatTenantMoney(Number(v || 0) / 100, currency);
  const guestBlocked = store.checkoutConfig?.guestCheckoutEnabled === false && !token;
  const online = store.payment?.online || [];
  const advanceMinor = method === "cod" ? Number(totals?.codAdvanceMinor || 0) : 0;
  const advanceOnline = advanceMinor > 0 && online.length > 0;
  const requireEmail = Boolean(store.checkoutConfig?.requireEmail) || method === "online";
  const bank = store.payment?.bankTransfer || {};
  const page = translateAll(pageSettings(store, "checkout"));
  // The button only names an amount once delivery to the shopper's city is part of it.
  const dueNow = page.showTotal && totals && rates && rates.deliverable !== false && !ratesLoading ? amounts(totals, pickedRate ? pickedRate.priceMinor : null).due : null;
  const withTotal = (label) => (dueNow == null ? label : `${label} · ${m(dueNow)}`);
  const cartPage = translateAll(pageSettings(store, "cart"));
  const thanksPage = translateAll(pageSettings(store, "thanks"));
  const done = thanks ? { orderNumber: "1001", totalMinor: cart.subtotalMinor, paymentMethod: methods[0] || "cod", trackingUrl: "/track" } : placed;

  // ---- order placed (COD / bank transfer)
  if (done) {
    const paidIn = done.currencyCode || currency;
    const dm = (v) => formatTenantMoney(Number(v || 0) / 100, paidIn);
    const advance = Number(done.codAdvanceMinor || 0);
    return (
      <StorefrontShell slug={slug} store={store} pages={pages} title={thanksPage.heading}>
        <div style={{ maxWidth: 560, margin: "48px auto 0", padding: "0 24px" }}>
          <div style={{ ...S.card, textAlign: "center", display: "grid", gap: 14, padding: 32 }}>
            <CheckCircle2 size={48} color={accent} style={{ margin: "0 auto" }} />
            <h1 data-mm-field="heading" style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{thanksPage.heading}</h1>
            <p style={{ margin: 0, fontSize: 14.5, color: "var(--sf-ink-2, #465066)" }}>
              <b>{t("Order {number}", { number: done.orderNumber })}</b> · {dm(done.totalMinor)}
            </p>
            {thanksPage.text && (
              <p data-mm-field="text" style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, whiteSpace: "pre-line" }}>
                {thanksPage.text}
              </p>
            )}
            {done.paymentMethod === "cod" && !advance && <p style={S.muted}>{t("We may call you to confirm before dispatch. Pay in cash when it arrives.")}</p>}
            {(done.paymentMethod === "bank_transfer" || advance > 0) && (
              <div style={{ textAlign: "start", background: "var(--sf-soft, #fafbfd)", border: "1px solid var(--sf-line, #e5e8f0)", borderRadius: 12, padding: 14, fontSize: 13.5, display: "grid", gap: 4 }}>
                <b>{t("Transfer {amount} to:", { amount: dm(advance || done.totalMinor) })}</b>
                {bank.bankName && <span>{t("Bank: {value}", { value: bank.bankName })}</span>}
                {bank.bankTitle && <span>{t("Account title: {value}", { value: bank.bankTitle })}</span>}
                {bank.accountNumber && <span>{t("Account no: {value}", { value: bank.accountNumber })}</span>}
                {bank.iban && <span>IBAN: {bank.iban}</span>}
                {advance > 0 && <span>{t("This confirms your order. You pay {rest} in cash when it arrives.", { rest: dm(done.codDueMinor) })}</span>}
                <span style={S.muted}>
                  {t("Use {number} as the reference.", { number: done.orderNumber })} {bank.whatsappNumber && t("Send the receipt on WhatsApp {phone}.", { phone: bank.whatsappNumber })}
                </span>
              </div>
            )}
            <a data-mm-field="buttonText" href={done.trackingUrl} style={{ height: 46, borderRadius: "var(--sf-radius, 12px)", background: accent, color: "var(--sf-on-accent, #ffffff)", fontWeight: 800, display: "grid", placeItems: "center", textDecoration: "none" }}>
              {thanksPage.buttonText}
            </a>
            <Link href={`${base}/products`} style={{ fontSize: 13.5, color: accent, fontWeight: 650 }}>
              {t("Continue shopping")}
            </Link>
          </div>
        </div>
      </StorefrontShell>
    );
  }

  if (!cart.lines.length) {
    return (
      <StorefrontShell slug={slug} store={store} pages={pages} title={t("Checkout")}>
        <div style={{ maxWidth: 560, margin: "48px auto 0", padding: "0 24px" }}>
          <div style={{ ...S.card, textAlign: "center", display: "grid", gap: 12, justifyItems: "center", padding: 40 }}>
            <ShoppingBag size={34} color="var(--sf-muted, #8a93a6)" />
            <p style={{ margin: 0 }}>{cartPage.emptyText}</p>
            <Link href={`${base}/products`} style={{ padding: "11px 20px", borderRadius: "var(--sf-radius, 10px)", background: accent, color: "var(--sf-on-accent, #ffffff)", fontWeight: 700, textDecoration: "none" }}>
              {cartPage.emptyButton}
            </Link>
          </div>
        </div>
      </StorefrontShell>
    );
  }

  const shippingMinor = rates?.source === "zones" ? (pickedRate ? pickedRate.priceMinor : null) : null;
  const methodCard = (id, icon, title, sub, disabled) => (
    <label
      key={id}
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        padding: "13px 14px",
        borderRadius: 12,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        border: method === id ? `1.5px solid ${accent}` : "1px solid var(--sf-line, #e5e8f0)",
        background: method === id ? "var(--sf-tint, #f7fbf9)" : "var(--sf-card, #ffffff)",
      }}
    >
      <input type="radio" name="payment" checked={method === id} disabled={disabled} onChange={() => setMethod(id)} style={{ marginTop: 3 }} />
      <span style={{ display: "grid", gap: 2 }}>
        <span style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 700, fontSize: 14 }}>
          {icon} {title}
        </span>
        {sub && <span style={S.muted}>{sub}</span>}
      </span>
    </label>
  );

  const providers = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingInlineStart: method === "online" ? 34 : 0 }}>
      {online.map((o) => (
        <button
          key={o.provider}
          type="button"
          aria-pressed={provider === o.provider}
          onClick={() => setProvider(o.provider)}
          style={{ padding: "8px 12px", borderRadius: 9, fontWeight: 650, fontSize: 13, cursor: "pointer", color: "inherit", border: provider === o.provider ? `1.5px solid ${accent}` : "1px solid var(--sf-line-strong, #d1d6e2)", background: "var(--sf-card, #ffffff)" }}
        >
          {o.label}
          {o.testMode ? " (test)" : ""}
        </button>
      ))}
    </div>
  );
  const bankDetails = (
    <>
      {bank.bankName && <span>{t("Bank: {value}", { value: bank.bankName })}</span>}
      {bank.bankTitle && <span>{t("Account title: {value}", { value: bank.bankTitle })}</span>}
      {bank.accountNumber && <span>{t("Account no: {value}", { value: bank.accountNumber })}</span>}
      {bank.iban && <span>IBAN: {bank.iban}</span>}
    </>
  );

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} title={page.heading}>
      <form onSubmit={placeOrder} style={{ maxWidth: 1080, margin: "0 auto", padding: "32px 24px 0", display: "grid", gap: 18 }}>
        <Link href={`${base}/cart`} style={{ fontSize: 13, color: accent, fontWeight: 650, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ArrowLeft size={14} /> {t("Back to cart")}
        </Link>
        <h1 data-mm-field="heading" style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em" }}>{page.heading}</h1>
        <PageNote text={page.note} />

        {guestBlocked && (
          <div style={S.error}>
            <Link href={`${base}/account`} style={{ color: "inherit", fontWeight: 700 }}>{t("Please sign in or create an account to check out.")}</Link>
          </div>
        )}
        {!token && !guestBlocked && (
          <div style={S.muted}>
            <Link href={`${base}/account`} style={{ color: accent, fontWeight: 650 }}>{t("Have an account? Sign in for faster checkout.")}</Link>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 20, alignItems: "start" }}>
          <div style={{ display: "grid", gap: 18 }}>
            <section style={S.card}>
              <h2 style={S.h2}>{t("Contact")}</h2>
              <div style={{ display: "grid", gap: 12 }}>
                <label style={S.label}>
                  {t("Full name")}
                  <input style={S.input} required minLength={2} autoComplete="name" value={form.customerName} onChange={set("customerName")} />
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                  <label style={S.label}>
                    {t("Phone")}
                    <input style={S.input} required minLength={6} type="tel" autoComplete="tel" value={form.customerPhone} onChange={set("customerPhone")} />
                  </label>
                  <label style={S.label}>
                    <span>{t("Email")} {requireEmail ? "" : <span style={{ fontWeight: 500, color: "var(--sf-muted, #8a93a6)" }}>{t("(optional)")}</span>}</span>
                    <input style={S.input} required={requireEmail} type="email" autoComplete="email" value={form.customerEmail} onChange={set("customerEmail")} />
                  </label>
                </div>
                {page.showOptIn && (
                  <label data-mm-field="showOptIn" style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, cursor: "pointer" }}>
                    <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} style={{ marginTop: 2 }} />
                    {t("Email me about new products and offers")}
                  </label>
                )}
              </div>
            </section>

            <section style={S.card}>
              <h2 style={S.h2}>{t("Delivery address")}</h2>
              <div style={{ display: "grid", gap: 12 }}>
                <label style={S.label}>
                  {t("Address")}
                  <input style={S.input} required minLength={4} autoComplete="address-line1" placeholder={t("House, street, area")} value={form.addressLine1} onChange={set("addressLine1")} />
                </label>
                <label style={S.label}>
                  <span>{t("Apartment, landmark")} <span style={{ fontWeight: 500, color: "var(--sf-muted, #8a93a6)" }}>{t("(optional)")}</span></span>
                  <input style={S.input} autoComplete="address-line2" value={form.addressLine2} onChange={set("addressLine2")} />
                </label>
                {countries.length > 1 && (
                  <label style={S.label}>
                    {t("Country")}
                    <select style={S.input} autoComplete="country" value={countryCode} onChange={(e) => setCountryPick(e.target.value)}>
                      {countries.map((c) => <option key={c} value={c}>{countryName(c, storeLang())}</option>)}
                    </select>
                  </label>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                  <label style={S.label}>
                    {t("City")}
                    <input style={S.input} required minLength={2} autoComplete="address-level2" list={page.showCities && cities.length ? "sf-cities" : undefined} data-mm-field="showCities" value={form.city} onChange={set("city")} />
                    <datalist id="sf-cities">
                      {cities.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </label>
                  <label style={S.label}>
                    <span>{t("Postal code")} <span style={{ fontWeight: 500, color: "var(--sf-muted, #8a93a6)" }}>{t("(optional)")}</span></span>
                    <input style={S.input} autoComplete="postal-code" value={form.postalCode} onChange={set("postalCode")} />
                  </label>
                </div>
              </div>
            </section>

            <section style={S.card}>
              <h2 style={S.h2}>{t("Delivery")}</h2>
              {form.city.trim().length < 2 ? (
                <div style={S.muted}>{t("Enter your city to see delivery options.")}</div>
              ) : ratesLoading && !rates ? (
                <div style={S.muted}>{t("Checking delivery options…")}</div>
              ) : rates && rates.deliverable === false ? (
                <div style={S.error}>{t("Sorry, we don't deliver to {city} yet.", { city: form.city })}</div>
              ) : rates?.source === "zones" ? (
                <div style={{ display: "grid", gap: 8 }}>
                  {rates.options.map((o) => (
                    <label key={o.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", padding: "12px 14px", borderRadius: 12, cursor: "pointer", border: rateId === o.id ? `1.5px solid ${accent}` : "1px solid var(--sf-line, #e5e8f0)" }}>
                      <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <input type="radio" name="rate" checked={rateId === o.id} onChange={() => setRateId(o.id)} />
                        <span>
                          <span style={{ fontWeight: 700, fontSize: 14 }}>{o.name}</span>
                          {o.etaLabel && <span style={S.muted}> · {o.etaLabel}</span>}
                        </span>
                      </span>
                      <strong>{o.priceMinor === 0 ? t("Free") : m(o.priceMinor)}</strong>
                    </label>
                  ))}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
                  <Truck size={16} color={accent} /> {t("Standard delivery · {time}", { time: store.shipping?.estimatedDeliveryWindow || t("3–5 business days") })}
                </div>
              )}
            </section>

            <section style={S.card}>
              <h2 style={S.h2}>{t("Payment")}</h2>
              <div style={{ display: "grid", gap: 8 }}>
                {methods.includes("online") &&
                  methodCard(
                    "online",
                    <CreditCard size={16} />,
                    t("Pay online"),
                    (store.payment?.online || []).map((o) => o.label).join(" · "),
                    false,
                  )}
                {method === "online" && online.length > 1 && providers}
                {methods.includes("cod") &&
                  methodCard(
                    "cod",
                    <Truck size={16} />,
                    store.payment?.cod?.heading || t("Cash on delivery"),
                    codBlocked ? t("Not available for the selected delivery option.") : store.payment?.cod?.instructions || t("Pay in cash when your order arrives."),
                    codBlocked,
                  )}
                {advanceMinor > 0 && (
                  <div style={{ display: "grid", gap: 8, padding: "12px 14px", borderRadius: 12, background: "var(--sf-soft, #fafbfd)", border: "1px solid var(--sf-line, #e5e8f0)", fontSize: 13.5 }}>
                    <b>{t("Pay {advance} now to confirm the order. You pay {rest} in cash when it arrives.", { advance: m(advanceMinor), rest: m(totals.amountDueMinor - advanceMinor) })}</b>
                    {advanceOnline ? (
                      <>
                        <span style={S.muted}>{t("Pay the advance with")} {online.length === 1 && online[0].label}</span>
                        {online.length > 1 && providers}
                      </>
                    ) : (
                      bankDetails
                    )}
                  </div>
                )}
                {methods.includes("bank_transfer") &&
                  methodCard("bank_transfer", <Landmark size={16} />, bank.heading || t("Bank transfer"), bank.instructions || t("Transfer the amount and share the receipt."), false)}
                {method === "bank_transfer" && (
                  <div style={{ display: "grid", gap: 8, padding: "12px 14px", borderRadius: 12, background: "var(--sf-soft, #fafbfd)", border: "1px solid var(--sf-line, #e5e8f0)", fontSize: 13.5 }}>
                    {bankDetails}
                    <label style={S.label}>
                      <span>{t("Transaction reference (optional, you can send it later)")}</span>
                      <input style={S.input} value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} />
                    </label>
                  </div>
                )}
              </div>
            </section>

            {page.showOrderNote && (
              <label data-mm-field="showOrderNote" style={S.label}>
                <span>{t("Order note")} <span style={{ fontWeight: 500, color: "var(--sf-muted, #8a93a6)" }}>{t("(optional)")}</span></span>
                <textarea style={{ ...S.input, height: 72, padding: "10px 12px", resize: "vertical" }} maxLength={400} value={form.notes} onChange={set("notes")} />
              </label>
            )}
          </div>

          <aside style={{ ...S.card, display: "grid", gap: 14, position: "sticky", top: 16 }}>
            <h2 style={{ ...S.h2, margin: 0 }}>{t("Order summary")}</h2>
            <div style={{ display: "grid", gap: 10 }}>
              {cart.lines.map((l) => (
                <div key={`${l.productId}:${l.variantId || ""}`} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <div style={{ position: "relative" }}>
                    <LineThumb src={l.image} alt={l.title} />
                    <span style={{ position: "absolute", top: -6, insetInlineEnd: -6, minWidth: 20, height: 20, borderRadius: 999, background: "#11141c", color: "#fff", fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center", padding: "0 5px" }}>
                      {l.quantity}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 13.5 }}>
                    <div style={{ fontWeight: 650 }}>{l.title}</div>
                    {l.variantTitle && <div style={S.muted}>{l.variantTitle}</div>}
                  </div>
                </div>
              ))}
            </div>

            {page.showCoupon && (
              <div data-mm-field="showCoupon" style={{ display: "flex", gap: 8 }}>
                <input style={{ ...S.input, height: 40 }} placeholder={t("Discount code")} key={couponCode} defaultValue={couponCode} onBlur={(e) => {
                  const code = e.target.value.trim().toUpperCase();
                  setCouponCode(code);
                  if (!preview) writeCheckoutState(slug, { couponCode: code });
                }} />
              </div>
            )}
            {totals?.coupon && <div style={{ fontSize: 12.5, color: totals.coupon.valid ? "#006e52" : "#b91c1c" }}>{totals.coupon.message}</div>}
            {page.showGiftCard && (
              <div data-mm-field="showGiftCard" style={{ display: "flex", gap: 8 }}>
                <input style={{ ...S.input, height: 40 }} placeholder={t("Gift card code")} value={giftInput} onChange={(e) => setGiftInput(e.target.value)} />
                <button
                  type="button"
                  onClick={() => {
                    const c = giftInput.trim().toUpperCase();
                    if (c.length >= 4 && !giftCodes.includes(c) && giftCodes.length < 5) setGiftCodes([...giftCodes, c]);
                    setGiftInput("");
                  }}
                  style={{ height: 40, padding: "0 14px", borderRadius: 10, border: "1px solid var(--sf-line-strong, #d1d6e2)", background: "var(--sf-card, #ffffff)", fontWeight: 700, cursor: "pointer", color: "inherit" }}
                >
                  {t("Apply")}
                </button>
              </div>
            )}
            {(totals?.giftCards || []).map((g, i) => (
              <div key={i} style={{ fontSize: 12.5, color: g.valid ? "#006e52" : "#b91c1c" }}>
                {g.maskedCode} {g.message}
              </div>
            ))}

            {totals && totals.currencyCode !== store.currencyCode && (
              <div style={S.muted}>{t("Orders to this country are charged in {currency}.", { currency: totals.currencyCode })}</div>
            )}
            {previewError && <div style={S.error}>{previewError}</div>}
            {totals ? (
              <SummaryRows preview={totals} currency={currency} shippingMinor={shippingMinor} shippingLabel={pickedRate ? `${t("Shipping")} · ${pickedRate.name}` : t("Shipping")} />
            ) : (
              <div style={S.muted}>{t("Calculating…")}</div>
            )}

            {error && <div style={S.error}>{error}</div>}
            <button
              type="submit"
              data-mm-field="buttonText"
              disabled={placing || guestBlocked || Boolean(previewError) || (rates && rates.deliverable === false) || !method}
              style={{ height: 52, borderRadius: "var(--sf-radius, 12px)", border: 0, background: accent, color: "var(--sf-on-accent, #ffffff)", fontWeight: 800, fontSize: 15.5, cursor: "pointer", opacity: placing ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            >
              <Lock size={15} />
              {placing ? t("Placing order…") : method === "online" ? withTotal(t("Continue to payment")) : advanceOnline ? t("Pay {amount} and order", { amount: m(advanceMinor) }) : withTotal(page.buttonText)}
            </button>
            {page.showTrust && <TrustBadges store={store} />}
            <p style={{ ...S.muted, margin: 0, fontSize: 12 }}>{t("Prices and stock are confirmed when you place the order.")}</p>
            {policyPages(pages).length > 0 && (
              <p style={{ ...S.muted, margin: 0, fontSize: 12, display: "flex", flexWrap: "wrap", gap: "4px 12px" }}>
                {/* In a new tab, so the shopper keeps the filled-in form. */}
                {policyPages(pages).map((p) => (
                  <a key={p.handle} href={`${base}/pages/${p.handle}`} target="_blank" rel="noopener" style={{ color: "inherit" }}>{p.title}</a>
                ))}
              </p>
            )}
          </aside>
        </div>
      </form>
    </StorefrontShell>
  );
}
