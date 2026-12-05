# CommerceOS — 1-Key Storefront Connection Guide

Connect **any external Storefront** (Next.js, React/Vite, Vue/Nuxt, Remix, React Native/Flutter, WordPress, PHP, or plain HTML) to your **CommerceOS Admin** using **just ONE Publishable Storefront Key (`cos_sfk_...`)**.

Everything managed in your Admin Dashboard — **products, variants, sizes, colors, color swatches, color-specific images, stock levels, categories, manual & smart collections, customer reviews, custom metafields, automatic discounts, coupons, gift cards, shipping fees, payment instructions, COD Risk Shield, WhatsApp/Email automations, order tracking, and returns** — syncs live to your storefront automatically.

---

## 1. Quick Start (2 Minutes)

### Step 1: Copy Your Storefront Key from Admin
1. Open your **CommerceOS Admin Dashboard** (`http://localhost:3000` or your production Admin URL).
2. Go to **Settings → Storefront Hub** (or **Settings → Custom Store & SDK**).
3. Under **1-Key Storefront Connection**, click **Copy `.env` Config** (or copy your `cos_sfk_...` key).

> **Security Note:** `cos_sfk_...` is a **Publishable Storefront Key** (like Shopify's `X-Shopify-Storefront-Access-Token` or Stripe's `pk_live_...`).
> - Safe for browser JavaScript, SSR, and mobile apps (`Origin: *` CORS is pre-enabled on `/api/v1/public/*`).
> - Never exposes internal product costs, supplier margins, or secret payment tokens.
> - Can be rotated anytime from **Settings → Storefront Hub → Rotate Key**.

### Step 2: Add 2 Variables to Your Storefront `.env.local`
```env
NEXT_PUBLIC_COMMERCE_API_URL=http://localhost:3000
NEXT_PUBLIC_STOREFRONT_KEY=cos_sfk_YOUR_STOREFRONT_KEY_HERE
```
*(In production, set `NEXT_PUBLIC_COMMERCE_API_URL=https://admin.yourbrand.com` or your API domain.)*

---

## 2. Universal Storefront SDK Client (`lib/commerce.ts`)

Copy this single file into your Next.js / React / TypeScript storefront (`src/lib/commerce.ts` or `lib/commerce.js`). It connects your entire storefront with zero extra dependencies:

```ts
// src/lib/commerce.ts
const API_BASE = (
  process.env.NEXT_PUBLIC_COMMERCE_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

const STOREFRONT_KEY = process.env.NEXT_PUBLIC_STOREFRONT_KEY || "";

async function sfFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  if (!STOREFRONT_KEY) {
    throw new Error("Missing NEXT_PUBLIC_STOREFRONT_KEY in environment variables.");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Storefront-Key": STOREFRONT_KEY,
      ...(init.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data?.error?.message || data?.error || data?.message || `Storefront API error (${res.status})`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }
  return data as T;
}

const encKey = () => encodeURIComponent(STOREFRONT_KEY);

export const commerce = {
  /**
   * 1. Bootstrap ENTIRE Storefront in 1 Request
   * Returns: store (branding, hero, announcements, shipping, payment, SEO, pixels),
   * categories, collections, products (full details + variants + stock), pages & activePromotions.
   */
  getBootstrap: (revalidateSeconds = 30) =>
    sfFetch("/api/v1/public/connect", {
      next: { revalidate: revalidateSeconds },
    } as RequestInit),

  /** 2. Fetch Full Active Product Catalog, Categories & Collections */
  getProducts: (revalidateSeconds = 30) =>
    sfFetch("/api/v1/public/connect/products", {
      next: { revalidate: revalidateSeconds },
    } as RequestInit),

  /**
   * 3. Fetch Single Product by Slug, SKU, or UUID
   * Includes: variants, stock, sizes, colors, colorHexMap, colorImages,
   * seoTitle/seoDescription, metafields, approved reviews + rating breakdown & relatedProducts.
   */
  getProduct: (slugOrSku: string) =>
    sfFetch(`/api/v1/public/connect/products/${encodeURIComponent(slugOrSku)}`, {
      cache: "no-store",
    }),

  /**
   * 4. Search & Faceted Filter
   * Params: q, category, collection, sizes (S,M), colors (Black,Red), brands, tags,
   * minPrice, maxPrice (major units), inStock (1), onSale (1), sort (newest|price_asc|price_desc|best_selling), page, pageSize
   */
  searchProducts: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    return sfFetch(`/api/v1/public/store/${encKey()}/search?${qs.toString()}`, {
      cache: "no-store",
    });
  },

  /** Type-ahead instant search suggestions (top 8 matches) */
  suggestProducts: (q: string) =>
    sfFetch(`/api/v1/public/store/${encKey()}/search/suggest?q=${encodeURIComponent(q)}`),

  /** 5. Collections (Manual + Smart Rule Collections) */
  getCollections: () => sfFetch(`/api/v1/public/store/${encKey()}/collections`),

  getCollectionByHandle: (handle: string) =>
    sfFetch(`/api/v1/public/store/${encKey()}/collections/${encodeURIComponent(handle)}`),

  /**
   * 6. Live Server-Side Cart Preview (No stock reserved)
   * Computes exact subtotal, automatic discounts, coupon discount, shipping & gift card deductions.
   */
  previewCart: (payload: {
    items: Array<{ variantId?: string; productId?: string; quantity: number }>;
    couponCode?: string;
    giftCardCodes?: string[];
  }) =>
    sfFetch(`/api/v1/public/store/${encKey()}/cart/preview`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** Validate a single coupon code */
  validateCoupon: (code: string, subtotalMinor: number) =>
    sfFetch("/api/v1/public/connect/validate-coupon", {
      method: "POST",
      body: JSON.stringify({ code, subtotalMinor }),
    }),

  /** Check gift card remaining balance */
  checkGiftCardBalance: (code: string) =>
    sfFetch(`/api/v1/public/store/${encKey()}/gift-cards/balance`, {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  /**
   * 7. Place Order Checkout (COD / Bank Transfer / Card)
   * Automatically locks & reserves variant stock, runs Jev COD Risk Shield,
   * sends confirmation email/WhatsApp, and records Meta Ads UTM attribution.
   */
  checkout: (payload: {
    items: Array<{
      variantId?: string;
      productId?: string;
      sku?: string;
      slug?: string;
      size?: string;
      color?: string;
      quantity: number;
    }>;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    postalCode?: string;
    paymentMethod?: "cod" | "bank_transfer" | "card";
    paymentReference?: string;
    couponCode?: string;
    giftCardCodes?: string[];
    notes?: string;
    idempotencyKey?: string;
    sourceChannel?: string;
    landingPageUrl?: string;
    utm?: {
      source?: string;
      medium?: string;
      campaign?: string;
      content?: string;
      term?: string;
      fbclid?: string;
    };
  }) =>
    sfFetch("/api/v1/public/connect/checkout", {
      method: "POST",
      body: JSON.stringify({
        paymentMethod: "cod",
        sourceChannel: "storefront",
        idempotencyKey:
          payload.idempotencyKey ||
          `sf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
        ...payload,
      }),
    }),

  /** 8. Product Reviews */
  getProductReviews: (productId: string, page = 1) =>
    sfFetch(`/api/v1/public/store/${encKey()}/products/${encodeURIComponent(productId)}/reviews?page=${page}`),

  submitReview: (payload: {
    productId: string;
    rating: number;
    title?: string;
    body: string;
    authorName: string;
    authorEmail?: string;
    orderNumber?: string;
    phone?: string;
    mediaUrls?: string[];
  }) =>
    sfFetch(`/api/v1/public/store/${encKey()}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** 9. CMS Pages, Blog & SEO */
  getPage: (handle: string) =>
    sfFetch(`/api/v1/public/store/${encKey()}/pages/${encodeURIComponent(handle)}`),

  getBlogPosts: (page = 1, tag = "") =>
    sfFetch(`/api/v1/public/store/${encKey()}/blog?page=${page}${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`),

  getBlogPost: (handle: string) =>
    sfFetch(`/api/v1/public/store/${encKey()}/blog/${encodeURIComponent(handle)}`),

  /** 10. Order Tracking & Self-Service Returns */
  trackOrder: (orderNumberOrTrackingNo: string) =>
    sfFetch(`/api/v1/public/connect/track/${encodeURIComponent(orderNumberOrTrackingNo)}`, {
      cache: "no-store",
    }),

  lookupOrderForReturn: (orderNumber: string, contact: string) =>
    sfFetch("/api/v1/public/returns/lookup", {
      method: "POST",
      body: JSON.stringify({ orderNumber, contact }),
    }),

  submitReturnRequest: (payload: {
    orderNumber: string;
    contact: string;
    reasonCategory: string;
    resolutionType?: "refund" | "exchange" | "store_credit";
    customerNotes?: string;
    items: Array<{ orderItemId: string; quantity: number }>;
  }) =>
    sfFetch("/api/v1/public/returns/request", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
```

---

## 3. Complete API Endpoints Reference

All endpoints below accept your `cos_sfk_...` key either via header `X-Storefront-Key: cos_sfk_...` (on `/api/v1/public/connect/*`) OR directly as `:storeKey` in `/api/v1/public/store/:storeKey/*`:

| Feature | Method | Endpoint | Description |
| :--- | :---: | :--- | :--- |
| **Storefront Bootstrap** | `GET` | `/api/v1/public/connect` | **1-call startup**: store branding, hero, shipping, payment, SEO, categories, collections, products, pages & active promos |
| **All Products & Catalog** | `GET` | `/api/v1/public/connect/products` | All active products with full details, variants, stock, sizes, colors & ratings |
| **Single Product Detail** | `GET` | `/api/v1/public/connect/products/:skuOrSlug` | Single product by `slug`, `sku`, or `id` + metafields + approved reviews + relatedProducts |
| **Search & Filter** | `GET` | `/api/v1/public/store/:key/search` | Full-text search + faceted filters (`sizes`, `colors`, `minPrice`, `maxPrice`, `inStock`, `onSale`, `sort`) |
| **Search Autocomplete** | `GET` | `/api/v1/public/store/:key/search/suggest?q=...` | Fast top-8 product title/image autocomplete |
| **Collections List** | `GET` | `/api/v1/public/store/:key/collections` | All active manual & smart collections with product counts |
| **Single Collection** | `GET` | `/api/v1/public/store/:key/collections/:handle` | Ordered products inside a collection |
| **Live Cart Preview** | `POST` | `/api/v1/public/store/:key/cart/preview` | Computes server-side subtotal, auto-discounts, coupon, shipping & gift cards |
| **Validate Coupon** | `POST` | `/api/v1/public/connect/validate-coupon` | Validates promo code & returns discount amount |
| **Gift Card Balance** | `POST` | `/api/v1/public/store/:key/gift-cards/balance` | Checks remaining balance on a gift card |
| **Checkout (Place Order)** | `POST` | `/api/v1/public/connect/checkout` | Places COD / Bank Transfer / Card order with atomic stock lock |
| **Order Tracking** | `GET` | `/api/v1/public/connect/track/:orderRef` | Live order status, courier AWB & shipment timeline |
| **Product Reviews** | `GET` / `POST` | `/api/v1/public/store/:key/reviews` | Read or submit verified customer product reviews |
| **Product Metafields** | `GET` | `/api/v1/public/store/:key/metafields/product/:id` | Storefront-visible custom product & variant specifications |
| **CMS Pages & Blog** | `GET` | `/api/v1/public/store/:key/pages/:handle` & `/blog` | Published policy/about pages and blog articles |
| **SEO, Sitemap & Robots** | `GET` | `/api/v1/public/store/:key/sitemap.xml` & `/robots.txt` | Auto-generated XML sitemap, robots.txt & `/redirect?path=...` |
| **Self-Service Returns** | `POST` | `/api/v1/public/returns/lookup` & `/request` | Customer RMA return/exchange lookup and submission |

---

## 4. Product & Store JSON Data Structure

### A. Single Product Object (`GET /api/v1/public/connect/products/:skuOrSlug`)

Every product includes **both major units** (`price`, `compareAtPrice` — ready to display, e.g. `2499`) **and minor units** (`priceMinor`, `basePriceMinor` — cents/paisa, e.g. `249900`):

```json
{
  "success": true,
  "store": {
    "id": "uuid",
    "name": "Emerald Apparel",
    "publicSlug": "emerald-apparel",
    "logoUrl": "https://admin.yourbrand.com/uploads/logo.png",
    "currencyCode": "PKR",
    "countryCode": "PK",
    "branding": {
      "brandName": "Emerald Apparel",
      "tagline": "Handcrafted Luxury Lawn",
      "accentColor": "#008060",
      "faviconUrl": ""
    },
    "shipping": {
      "standardShippingMinor": 25000,
      "standardShipping": 250,
      "freeShippingThresholdMinor": 500000,
      "freeShippingThreshold": 5000,
      "estimatedDeliveryWindow": "3–5 business days"
    },
    "payment": {
      "enabledMethods": ["cod", "bank_transfer"],
      "cod": {
        "enabled": true,
        "heading": "Cash on Delivery",
        "instructions": "Pay cash to the courier at your doorstep."
      },
      "bankTransfer": {
        "enabled": true,
        "heading": "Bank Transfer",
        "bankName": "Meezan Bank",
        "bankTitle": "Emerald Apparel Pvt Ltd",
        "accountNumber": "010123456789",
        "iban": "PK00MEZN00010123456789",
        "whatsappNumber": "+923001234567"
      }
    },
    "hero": {
      "enabled": true,
      "desktopImage": "https://...",
      "mobileImage": "https://...",
      "heading": "Summer Collection '26",
      "supportingText": "Free nationwide delivery on orders above Rs. 5,000",
      "primaryButtonText": "Shop Now",
      "primaryButtonLink": "/collections/summer-26"
    },
    "announcements": ["Free Delivery Over Rs. 5,000!"],
    "trackingPixels": {
      "metaPixelId": "1234567890",
      "analyticsMeasurementId": "G-XXXXXXXX"
    }
  },
  "product": {
    "id": "uuid",
    "title": "3-Piece Embroidered Lawn Suit",
    "name": "3-Piece Embroidered Lawn Suit",
    "slug": "3-piece-embroidered-lawn-suit",
    "productType": "variable",
    "sku": "EMR-LAWN-01-M-BLK",
    "skuPrefix": "EMR-LAWN-01",
    "articleNumber": "EMR-LAWN-01",
    "brand": "Emerald",
    "category": "Unstitched Lawn",
    "categorySlug": "unstitched-lawn",
    "categories": ["Women", "Unstitched Lawn"],
    "subcategory": "3-Piece",
    "collectionHandles": ["summer-26", "bestsellers"],
    "description": " Breathable cambric trousers with chiffon embroidered dupatta...",
    "seoTitle": "3-Piece Embroidered Lawn Suit | Emerald",
    "seoDescription": "Shop 3-Piece Embroidered Lawn Suit with Cash on Delivery.",
    "isNew": true,
    "isBestseller": true,
    "currencyCode": "PKR",
    "price": 4500,
    "priceMinor": 450000,
    "basePriceMinor": 450000,
    "compareAtPrice": 5500,
    "compareAtMinor": 550000,
    "onSale": true,
    "discountPercent": 18,
    "primaryImage": "https://admin.yourbrand.com/uploads/front.jpg",
    "images": [
      "https://admin.yourbrand.com/uploads/front.jpg",
      "https://admin.yourbrand.com/uploads/detail.jpg"
    ],
    "colorImages": {
      "Black": ["https://admin.yourbrand.com/uploads/black-1.jpg"],
      "Emerald": ["https://admin.yourbrand.com/uploads/emerald-1.jpg"]
    },
    "sizes": ["S", "M", "L", "XL"],
    "colors": ["Black", "Emerald"],
    "colorHexMap": {
      "Black": "#111111",
      "Emerald": "#047857"
    },
    "optionsSchema": [
      { "name": "Size", "values": ["S", "M", "L", "XL"] },
      { "name": "Color", "values": ["Black", "Emerald"] }
    ],
    "weightGrams": 650,
    "dimensions": { "length": 38, "width": 28, "height": 5, "unit": "cm" },
    "tags": ["lawn", "embroidered", "summer"],
    "availableStock": 42,
    "inStock": true,
    "rating": { "average": 4.8, "count": 19 },
    "variants": [
      {
        "id": "variant-uuid-1",
        "sku": "EMR-LAWN-01-M-BLK",
        "barcode": "8964000123456",
        "title": "M / Black",
        "options": { "Size": "M", "Color": "Black" },
        "size": "M",
        "color": "Black",
        "price": 4500,
        "priceMinor": 450000,
        "compareAtPrice": 5500,
        "compareAtMinor": 550000,
        "imageUrl": "https://admin.yourbrand.com/uploads/black-1.jpg",
        "availableStock": 14,
        "inStock": true
      }
    ],
    "metafields": {
      "labels": { "custom.fabric": "Fabric Care", "custom.pieces": "Pieces Included" },
      "product": { "custom.fabric": "Dry clean recommended", "custom.pieces": "Shirt, Trouser & Dupatta" },
      "variants": {}
    },
    "reviews": {
      "summary": {
        "count": 19,
        "average": 4.8,
        "distribution": { "1": 0, "2": 0, "3": 1, "4": 2, "5": 16 }
      },
      "items": [
        {
          "id": "rev-uuid",
          "authorName": "Ayesha K.",
          "rating": 5,
          "title": "Beautiful embroidery!",
          "body": "Exact same colour as shown in pictures and fast delivery.",
          "isVerifiedPurchase": true,
          "merchantReply": "Thank you for shopping with us!"
        }
      ]
    },
    "relatedProducts": []
  }
}
```

---

## 5. Ready-to-Use Next.js Storefront Examples

### Example A: Homepage & Product Grid (`app/page.tsx`)
```tsx
import Link from "next/link";
import { commerce } from "@/lib/commerce";

export default async function StoreHomePage() {
  const { store, collections, products, activePromotions } = await commerce.getBootstrap();

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      {/* Announcement Bar */}
      {store.announcements?.length > 0 && (
        <div style={{ background: store.branding.accentColor, color: "#fff", padding: "8px 16px", textAlign: "center" }}>
          {store.announcements[0]}
        </div>
      )}

      <header style={{ margin: "24px 0" }}>
        <h1>{store.branding.brandName}</h1>
        {store.branding.tagline && <p>{store.branding.tagline}</p>}
      </header>

      {/* Active Automatic Promotions */}
      {activePromotions?.length > 0 && (
        <div style={{ marginBottom: 20, padding: 12, background: "#ecfdf5", borderRadius: 8 }}>
          <strong>Live Offer:</strong> {activePromotions.map((p: any) => p.title).join(" • ")}
        </div>
      )}

      {/* Product Grid */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 20 }}>
        {products.map((product: any) => (
          <Link key={product.id} href={`/products/${product.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden" }}>
              <img
                src={product.primaryImage || product.image}
                alt={product.title}
                style={{ width: "100%", aspectRatio: "4/5", objectFit: "cover" }}
              />
              <div style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: "#6b7280" }}>{product.category}</div>
                <h3 style={{ margin: "4px 0", fontSize: 16 }}>{product.title}</h3>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <strong>{product.currencyCode} {product.price.toLocaleString()}</strong>
                  {product.onSale && product.compareAtPrice && (
                    <span style={{ textDecoration: "line-through", color: "#9ca3af", fontSize: 13 }}>
                      {product.currencyCode} {product.compareAtPrice.toLocaleString()}
                    </span>
                  )}
                </div>
                {!product.inStock && <span style={{ color: "#dc2626", fontSize: 12 }}>Sold Out</span>}
              </div>
            </article>
          </Link>
        ))}
      </section>
    </main>
  );
}
```

### Example B: Product Detail Page with Variants, Swatches & COD Order (`app/products/[slug]/ProductDetailClient.tsx`)
```tsx
"use client";
import { useMemo, useState } from "react";
import { commerce } from "@/lib/commerce";

export default function ProductDetailClient({ product, store }: { product: any; store: any }) {
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || "");
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0] || "");
  const [quantity, setQuantity] = useState(1);
  const [orderResult, setOrderResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Match exact variant from selected size + color
  const activeVariant = useMemo(() => {
    if (!product.variants?.length) return null;
    return (
      product.variants.find((v: any) => {
        const sOk = !selectedSize || v.size.toLowerCase() === selectedSize.toLowerCase();
        const cOk = !selectedColor || v.color.toLowerCase() === selectedColor.toLowerCase();
        return sOk && cOk;
      }) || product.variants[0]
    );
  }, [product.variants, selectedSize, selectedColor]);

  // Switch gallery to color-specific images if configured in Admin
  const gallery = useMemo(() => {
    if (selectedColor && product.colorImages?.[selectedColor]?.length) {
      return product.colorImages[selectedColor];
    }
    return product.images?.length ? product.images : [product.image];
  }, [product, selectedColor]);

  const unitPrice = activeVariant ? activeVariant.price : product.price;
  const inStock = activeVariant ? activeVariant.inStock : product.inStock;

  async function handleCheckout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const fd = new FormData(e.currentTarget);
    const sp = new URLSearchParams(window.location.search);

    try {
      const res = await commerce.checkout({
        items: [
          activeVariant
            ? { variantId: activeVariant.id, quantity }
            : { productId: product.id, size: selectedSize, color: selectedColor, quantity },
        ],
        customerName: String(fd.get("customerName") || ""),
        customerPhone: String(fd.get("customerPhone") || ""),
        customerEmail: String(fd.get("customerEmail") || ""),
        city: String(fd.get("city") || ""),
        addressLine1: String(fd.get("addressLine1") || ""),
        paymentMethod: String(fd.get("paymentMethod") || "cod") as "cod" | "bank_transfer" | "card",
        couponCode: String(fd.get("couponCode") || "") || undefined,
        landingPageUrl: window.location.href,
        utm: {
          source: sp.get("utm_source") || undefined,
          medium: sp.get("utm_medium") || undefined,
          campaign: sp.get("utm_campaign") || undefined,
          fbclid: sp.get("fbclid") || undefined,
        },
      });
      setOrderResult(res.order);
    } catch (err: any) {
      setError(err.message || "Checkout failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (orderResult) {
    return (
      <div style={{ padding: 24, border: "1px solid #86efac", background: "#f0fdf4", borderRadius: 12 }}>
        <h2>Order Confirmed! #{orderResult.orderNumber}</h2>
        <p>Total: {orderResult.currencyCode} {(orderResult.totalMinor / 100).toLocaleString()}</p>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
      <div>
        <img src={gallery[0]} alt={product.title} style={{ width: "100%", borderRadius: 12 }} />
      </div>

      <div>
        <h1>{product.title}</h1>
        <p style={{ fontSize: 22, fontWeight: 700 }}>
          {product.currencyCode} {unitPrice.toLocaleString()}
        </p>
        <p>{product.description}</p>

        {/* Color Swatches */}
        {product.colors?.length > 0 && (
          <div style={{ margin: "14px 0" }}>
            <strong>Color: {selectedColor}</strong>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              {product.colors.map((color: string) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  style={{
                    padding: "6px 12px",
                    border: selectedColor === color ? "2px solid #111" : "1px solid #ccc",
                    borderRadius: 999,
                    background: "#fff",
                    cursor: "pointer",
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: product.colorHexMap?.[color] || "#888",
                      marginRight: 6,
                    }}
                  />
                  {color}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sizes */}
        {product.sizes?.length > 0 && (
          <div style={{ margin: "14px 0" }}>
            <strong>Size: {selectedSize}</strong>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              {product.sizes.map((size: string) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  style={{
                    padding: "6px 14px",
                    border: selectedSize === size ? "2px solid #111" : "1px solid #ccc",
                    borderRadius: 6,
                    background: selectedSize === size ? "#111" : "#fff",
                    color: selectedSize === size ? "#fff" : "#111",
                    cursor: "pointer",
                  }}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Custom Metafields (Fabric, Care, Specs) */}
        {product.metafields?.product && Object.keys(product.metafields.product).length > 0 && (
          <ul style={{ fontSize: 14, color: "#374151" }}>
            {Object.entries(product.metafields.product).map(([key, val]) => (
              <li key={key}>
                <strong>{product.metafields.labels?.[key] || key}:</strong> {String(val)}
              </li>
            ))}
          </ul>
        )}

        {/* Express Checkout Form */}
        <form onSubmit={handleCheckout} style={{ display: "grid", gap: 10, marginTop: 20 }}>
          <input name="customerName" placeholder="Full Name *" required />
          <input name="customerPhone" placeholder="Mobile / WhatsApp Number *" required />
          <input name="customerEmail" type="email" placeholder="Email (optional)" />
          <input name="city" placeholder="City *" required />
          <input name="addressLine1" placeholder="Complete Delivery Address *" required />
          <input name="couponCode" placeholder="Promo Code (optional)" />
          <select name="paymentMethod" defaultValue={store.payment?.enabledMethods?.[0] || "cod"}>
            {store.payment?.enabledMethods?.includes("cod") && <option value="cod">Cash on Delivery (COD)</option>}
            {store.payment?.enabledMethods?.includes("bank_transfer") && <option value="bank_transfer">Bank Transfer</option>}
            {store.payment?.enabledMethods?.includes("card") && <option value="card">Card Payment</option>}
          </select>

          {error && <div style={{ color: "#dc2626", fontSize: 13 }}>{error}</div>}

          <button type="submit" disabled={!inStock || submitting}>
            {!inStock ? "Out of Stock" : submitting ? "Placing Order..." : `Order Now — ${product.currencyCode} ${(unitPrice * quantity).toLocaleString()}`}
          </button>
        </form>
      </div>
    </div>
  );
}
```

---

## 6. No-Code / HTML / WordPress 2-Line Drop-In SDK

If you have a plain HTML landing page, WordPress/Elementor site, Webflow page, or PHP template, paste just **2 lines** using your `cos_sfk_...` key:

```html
<script src="https://admin.yourbrand.com/sdk/commerceos.js" data-key="cos_sfk_YOUR_KEY"></script>

<button data-cos-buy="YOUR-PRODUCT-SKU">Order Now — Cash on Delivery</button>
```

You can also call the global `window.CommerceOS` SDK directly in JavaScript:
```js
const { store, products, collections } = await window.CommerceOS.getBootstrap();
const { product } = await window.CommerceOS.getProduct("3-piece-embroidered-lawn-suit");
const searchRes = await window.CommerceOS.search({ q: "lawn", sizes: "M,L", inStock: 1 });
const preview = await window.CommerceOS.previewCart({ items: [{ variantId: product.variants[0].id, quantity: 1 }], couponCode: "WELCOME10" });
```

---

## 7. Server-to-Server Private API Keys (`cos_live_...`) & Webhooks (Optional)

When you need **private backend-to-backend admin operations** (e.g., syncing ERP inventory, reading all customer orders on a private server, or pushing custom backend webhooks):

1. Go to **Settings → Scoped API Keys** and generate a key (`cos_live_...`) with least-privilege scopes (e.g., `products:read`, `orders:read`, `orders:write`).
2. **Never expose `cos_live_...` in frontend browser code!** Only call from server-side code:
   ```http
   GET /api/v1/orders
   Authorization: Bearer cos_live_xxxxxxxxxxxxxxxxx
   X-Store-Id: <optional-store-uuid>
   ```
3. For outbound order lifecycle webhooks (`onOrderCreated`, `onOrderDelivered`, `onOrderCancelled`), configure your HTTPS endpoint in **Plugins → Automated Webhook Dispatcher** — CommerceOS signs every delivery with `X-CommerceOS-Signature: sha256=<hmac>`.
