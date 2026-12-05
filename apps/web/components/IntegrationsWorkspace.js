"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  Play,
  Plug,
  RefreshCw,
  Shield,
  Trash2,
} from "lucide-react";
import { apiFetch, extractApiError } from "../lib/apiClient";
import { useTenant } from "../lib/tenantContext";

const FRAMEWORK_TABS = [
  { id: "ai_prompt", label: "AI Prompt (Antigravity / No-Code)" },
  { id: "html", label: "HTML / 2-Line Widget" },
  { id: "rest_api", label: "REST API Reference" },
  { id: "nextjs", label: "Next.js" },
  { id: "react", label: "React" },
  { id: "angular", label: "Angular" },
  { id: "php", label: "PHP / Laravel" },
];

const AMBIGUOUS_SLUGS = new Set(["", "primary-store", "default", "store"]);

function buildFrameworkSnippet({
  framework,
  baseUrl,
  storeSlug,
  storefrontAccessKey,
  storeId,
  workspaceName,
  sku,
  productTitle,
  productsList = [],
  revealedKey,
}) {
  const safeBase = baseUrl || "http://localhost:3000";
  const safeStore = storeSlug || storeId || "your-store-key";
  const safeSfk = storefrontAccessKey || safeStore;
  const safeSku = sku || "YOUR-PRODUCT-SKU";
  const safeTitle = productTitle || "Featured Product";
  const secretKeyPlaceholder = revealedKey || "cos_live_YOUR_SCOPED_API_KEY";

  if (framework === "ai_prompt") {
    const productLines = productsList.length
      ? productsList
          .slice(0, 5)
          .map((p) => {
            const pSku = p.variants?.[0]?.sku || p.skuPrefix || p.slug || p.id;
            const cur = p.currencyCode || "USD";
            const divisor = cur === "JPY" || cur === "KRW" ? 1 : 100;
            const priceMajor = (Number(p.variants?.[0]?.priceMinor || p.basePriceMinor || 0) / divisor).toLocaleString();
            return `  - ${p.title} | SKU: ${pSku} | Price: ${cur} ${priceMajor} | Stock: ${p.availableStock ?? 0}`;
          })
          .join("\n")
      : `  - ${safeTitle} | SKU: ${safeSku}`;

    return `Connect this Storefront / Website${workspaceName ? ` for "${workspaceName}"` : ""} to my CommerceOS Admin backend using 1-Key Storefront Connection (CORS enabled on /api/v1/public/*):

.env Configuration (Storefront App):
NEXT_PUBLIC_COMMERCE_API_URL=${safeBase}
NEXT_PUBLIC_STOREFRONT_KEY=${safeSfk}

Active Catalog Products:
${productLines}

1-Key Storefront Endpoints (Send header "X-Storefront-Key: ${safeSfk}" on every request):
1. Full Storefront Bootstrap (1 call -> store branding, hero, shipping, payment config, categories, collections, pages, active promos & all products):
   - GET ${safeBase}/api/v1/public/connect
   - Header: X-Storefront-Key: ${safeSfk}

2. Products & Full Product Detail Page:
   - All products: GET ${safeBase}/api/v1/public/connect/products
   - Single product (includes variants, stock, sizes, colors, colorHexMap, colorImages, SEO, metafields, approved reviews & relatedProducts):
     GET ${safeBase}/api/v1/public/connect/products/${safeSku}
   - Search & Faceted Filters: GET ${safeBase}/api/v1/public/store/${safeSfk}/search?q=&sizes=&colors=&minPrice=&maxPrice=&sort=
   - Collections: GET ${safeBase}/api/v1/public/store/${safeSfk}/collections & /collections/{handle}
   - Note: Each product includes both major units (price, compareAtPrice) and minor units (priceMinor, basePriceMinor).

3. Live Cart Preview & Coupon Validation:
   - Cart Preview (auto-discounts + coupon + shipping + gift cards):
     POST ${safeBase}/api/v1/public/store/${safeSfk}/cart/preview
     Body: { "items": [{ "variantId": "...", "productId": "...", "quantity": 1 }], "couponCode": "SAVE10", "giftCardCodes": [] }
   - Validate Coupon: POST ${safeBase}/api/v1/public/connect/validate-coupon with { "code": "SAVE10", "subtotalMinor": 250000 }

4. Submit Order Checkout (COD / Bank Transfer / Card):
   - POST ${safeBase}/api/v1/public/connect/checkout
   - Header: X-Storefront-Key: ${safeSfk}
   - JSON body:
     {
       "items": [{ "sku": "${safeSku}", "size": "M", "color": "Black", "quantity": 1 }],
       "customerName": "...",
       "customerPhone": "...",
       "customerEmail": "...",
       "city": "...",
       "addressLine1": "...",
       "paymentMethod": "cod",
       "couponCode": "...",
       "sourceChannel": "storefront",
       "landingPageUrl": window.location.href,
       "idempotencyKey": "unique-uuid-per-attempt",
       "utm": { "source": "<utm_source>", "medium": "<utm_medium>", "campaign": "<utm_campaign>", "content": "<utm_content>", "fbclid": "<fbclid>" }
     }
   - Show returned order.orderNumber and order.trackingUrl on confirmation.

5. Order Tracking & Self-Service Returns:
   - Track Order: GET ${safeBase}/api/v1/public/connect/track/{orderNumber} (Header: X-Storefront-Key: ${safeSfk})
   - Returns Lookup: POST ${safeBase}/api/v1/public/returns/lookup with { "orderNumber": "...", "contact": "..." }`;
  }

  if (framework === "rest_api") {
    return `# COMMERCEOS 1-KEY STOREFRONT API REFERENCE (${workspaceName || safeStore})
# API Base URL: ${safeBase}
# Publishable Storefront Key: ${safeSfk}
# Unique Store Slug: ${safeStore}
# Store UUID: ${storeId || "n/a"}

# ------------------------------------------------------------------
# 1. 1-KEY STOREFRONT GATEWAY (Origin: * CORS, Safe for Browser & SSR)
#    Send Header: X-Storefront-Key: ${safeSfk}
# ------------------------------------------------------------------

# A) Bootstrap entire storefront in 1 call (store, branding, hero, categories, collections, products, pages, promos)
GET ${safeBase}/api/v1/public/connect
X-Storefront-Key: ${safeSfk}

# B) Fetch all active products (variants, sizes, colors, colorHexMap, colorImages, stock, ratings)
GET ${safeBase}/api/v1/public/connect/products
X-Storefront-Key: ${safeSfk}

# C) Fetch single product by SKU, slug, or UUID (includes reviews, metafields & relatedProducts)
GET ${safeBase}/api/v1/public/connect/products/${safeSku}
X-Storefront-Key: ${safeSfk}

# D) Search & filter products + collections + cart preview
GET  ${safeBase}/api/v1/public/store/${safeSfk}/search?q=&sizes=S,M&colors=Black&sort=newest
GET  ${safeBase}/api/v1/public/store/${safeSfk}/collections
POST ${safeBase}/api/v1/public/store/${safeSfk}/cart/preview

# E) Create order (server-side pricing, stock reservation, Jev COD Risk Shield, WhatsApp/Email automation)
POST ${safeBase}/api/v1/public/connect/checkout
X-Storefront-Key: ${safeSfk}
Content-Type: application/json
{
  "items": [{ "sku": "${safeSku}", "size": "M", "color": "Black", "quantity": 1 }],
  "customerName": "Ayesha Khan",
  "customerPhone": "+923001234567",
  "customerEmail": "ayesha@example.com",
  "city": "Lahore",
  "addressLine1": "House 12, Street 4, Gulberg III",
  "paymentMethod": "cod",
  "couponCode": "",
  "sourceChannel": "storefront",
  "landingPageUrl": "https://yourbrand.com/checkout",
  "idempotencyKey": "req-unique-id-123",
  "utm": { "source": "meta", "medium": "cpc", "campaign": "launch", "fbclid": "" }
}

# F) Track customer shipment & timeline
GET ${safeBase}/api/v1/public/connect/track/ORD-1001
X-Storefront-Key: ${safeSfk}

# ------------------------------------------------------------------
# 2. PRIVATE SERVER-TO-SERVER ENDPOINTS (Backend Only — Never Expose Secret Key in Browser!)
# ------------------------------------------------------------------
# Header: Authorization: Bearer ${secretKeyPlaceholder}${storeId ? `\n# Header: X-Store-Id: ${storeId}` : ""}

GET  ${safeBase}/api/v1/catalog
GET  ${safeBase}/api/v1/orders
GET  ${safeBase}/api/v1/orders/{orderId}
POST ${safeBase}/api/v1/orders`;
  }

  if (framework === "html") {
    return `<!-- 1. Paste before </body> on ANY HTML, WordPress, Webflow, or PHP page -->
<script src="${safeBase}/sdk/commerceos.js" data-key="${safeSfk}"></script>

<!-- 2. Any element with data-cos-buy opens the Express COD Checkout Modal -->
<button
  data-cos-buy="${safeSku}"
  style="padding:12px 22px;background:#008060;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;"
>
  Order ${safeTitle} — Cash on Delivery
</button>

<!-- Optional: Full Storefront JS SDK (bootstrap, catalog, single product, search, checkout, tracking) -->
<script>
  // window.CommerceOS.getBootstrap().then(({ store, products, collections }) => console.log(store, products));
  // window.CommerceOS.getProduct("${safeSku}").then(({ product }) => console.log(product));
  // window.CommerceOS.trackOrder("ORD-1001").then(console.log);
</script>`;
  }

  if (framework === "nextjs") {
    return `// app/landing/page.jsx (Next.js App Router — zero extra packages needed)
"use client";
import { useEffect, useState } from "react";

const COMMERCE_BASE = "${safeBase}";
const STORE_SLUG = "${safeStore}";

export default function LandingPage() {
  const [product, setProduct] = useState(null);
  const [orderRef, setOrderRef] = useState("");

  useEffect(() => {
    fetch(\`\${COMMERCE_BASE}/api/v1/public/store/\${STORE_SLUG}/product/${safeSku}\`)
      .then((r) => r.json())
      .then((d) => setProduct(d.product));
  }, []);

  async function handleOrder(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch(\`\${COMMERCE_BASE}/api/v1/public/store/\${STORE_SLUG}/checkout\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ sku: "${safeSku}", quantity: 1 }],
        customerName: fd.get("name"),
        customerPhone: fd.get("phone"),
        city: fd.get("city"),
        addressLine1: fd.get("address"),
        paymentMethod: "cod",
        sourceChannel: "nextjs",
      }),
    });
    const data = await res.json();
    if (res.ok) setOrderRef(data.order.orderNumber);
  }

  if (orderRef) return <h2>Order Confirmed! #{orderRef}</h2>;

  return (
    <form onSubmit={handleOrder}>
      <h1>{product?.title || "${safeTitle}"}</h1>
      <input name="name" placeholder="Full Name" required />
      <input name="phone" placeholder="Mobile / WhatsApp" required />
      <input name="city" placeholder="City" required />
      <input name="address" placeholder="House, Street & Landmark" required />
      <button type="submit">Confirm Cash on Delivery Order</button>
    </form>
  );
}`;
  }

  if (framework === "react") {
    return `// src/lib/commerceos.js (Works in Vite, Create React App, Remix, Expo Web)
const BASE_URL = "${safeBase}";
const STORE_SLUG = "${safeStore}";

export async function fetchStoreProducts() {
  const res = await fetch(\`\${BASE_URL}/api/v1/public/store/\${STORE_SLUG}/catalog\`);
  if (!res.ok) throw new Error("Failed to fetch store catalog");
  return res.json(); // { store, categories, products }
}

export async function placeLandingPageOrder({ name, phone, city, address, sku = "${safeSku}", qty = 1, size, color }) {
  const res = await fetch(\`\${BASE_URL}/api/v1/public/store/\${STORE_SLUG}/checkout\`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ sku, quantity: qty, size, color }],
      customerName: name,
      customerPhone: phone,
      city,
      addressLine1: address,
      paymentMethod: "cod",
      sourceChannel: "react",
      landingPageUrl: window.location.href,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || data?.message || "Checkout failed");
  return data.order; // { id, orderNumber, totalMinor, currencyCode }
}`;
  }

  if (framework === "angular") {
    return `// src/app/services/commerceos.service.ts (Angular 16 / 17 / 18 / 19)
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CodCheckoutInput {
  customerName: string;
  customerPhone: string;
  city: string;
  addressLine1: string;
  items: Array<{ sku?: string; slug?: string; quantity: number; size?: string; color?: string }>;
}

@Injectable({ providedIn: 'root' })
export class CommerceOsService {
  private http = inject(HttpClient);
  private readonly baseUrl = '${safeBase}/api/v1/public/store/${safeStore}';

  getCatalog(): Observable<any> {
    return this.http.get(\`\${this.baseUrl}/catalog\`);
  }

  getProduct(skuOrSlug = '${safeSku}'): Observable<any> {
    return this.http.get(\`\${this.baseUrl}/product/\${encodeURIComponent(skuOrSlug)}\`);
  }

  placeCodOrder(payload: CodCheckoutInput): Observable<any> {
    return this.http.post(\`\${this.baseUrl}/checkout\`, {
      ...payload,
      paymentMethod: 'cod',
      sourceChannel: 'angular',
    });
  }
}`;
  }

  return `<?php
/**
 * CommerceOS PHP / Laravel / WordPress Connector
 * Supports BOTH Public Storefront Checkout AND Server-to-Server Scoped Key API.
 */
define('COMMERCEOS_BASE', '${safeBase}');
define('COMMERCEOS_STORE', '${safeStore}');
define('COMMERCEOS_API_KEY', '${secretKeyPlaceholder}'); // Optional for server-only /api/v1/orders

// 1. Fetch store catalog & variants
function commerceos_get_catalog(): array {
    $ch = curl_init(COMMERCEOS_BASE . '/api/v1/public/store/' . urlencode(COMMERCEOS_STORE) . '/catalog');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12]);
    $raw = curl_exec($ch);
    curl_close($ch);
    return json_decode($raw ?: '{}', true) ?? [];
}

// 2. Submit COD order from any PHP landing page form (auto-reserves stock + runs Jev COD Risk Shield)
function commerceos_place_cod_order(array $customer, string $sku = '${safeSku}', int $qty = 1): array {
    $payload = json_encode([
        'items' => [['sku' => $sku, 'quantity' => $qty]],
        'customerName' => $customer['name'],
        'customerPhone' => $customer['phone'],
        'city' => $customer['city'],
        'addressLine1' => $customer['address'],
        'paymentMethod' => 'cod',
        'sourceChannel' => 'php',
    ]);

    $ch = curl_init(COMMERCEOS_BASE . '/api/v1/public/store/' . urlencode(COMMERCEOS_STORE) . '/checkout');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
    ]);
    $raw = curl_exec($ch);
    curl_close($ch);
    return json_decode($raw ?: '{}', true) ?? [];
}
?>`;
}

export default function IntegrationsWorkspace() {
  const tenant = useTenant();
  const [integrations, setIntegrations] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [storeProducts, setStoreProducts] = useState([]);
  const [storeInfo, setStoreInfo] = useState(null);
  const [resolvedStoreSlug, setResolvedStoreSlug] = useState("");
  const [selectedProductKey, setSelectedProductKey] = useState("");
  const [frameworkTab, setFrameworkTab] = useState("ai_prompt");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedField, setCopiedField] = useState("");
  const [connTest, setConnTest] = useState({ running: false, status: "idle", message: "" });

  const [platforms, setPlatforms] = useState([]);
  const [platform, setPlatform] = useState("shopify");
  const [externalDomain, setExternalDomain] = useState("");
  const [credentialValues, setCredentialValues] = useState({});
  const [copiedWebhookId, setCopiedWebhookId] = useState("");
  const [keyName, setKeyName] = useState("");
  const [revealedKey, setRevealedKey] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [statusTone, setStatusTone] = useState("info");
  const [busy, setBusy] = useState(false);

  const activeStoreSlug = useMemo(() => {
    const cleanActiveSlug =
      tenant?.activeStore?.slug && !AMBIGUOUS_SLUGS.has(tenant.activeStore.slug.toLowerCase())
        ? tenant.activeStore.slug
        : "";
    return (
      resolvedStoreSlug ||
      storeInfo?.publicSlug ||
      cleanActiveSlug ||
      tenant?.activeWorkspace?.slug ||
      storeInfo?.storeId ||
      tenant?.activeStore?.id ||
      ""
    );
  }, [
    resolvedStoreSlug,
    storeInfo?.publicSlug,
    storeInfo?.storeId,
    tenant?.activeStore?.slug,
    tenant?.activeStore?.id,
    tenant?.activeWorkspace?.slug,
  ]);

  const activeStoreId = storeInfo?.storeId || tenant?.activeStore?.id || "";
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const loadAll = useCallback(async () => {
    try {
      setResolvedStoreSlug("");
      setStoreProducts([]);
      setConnTest({ running: false, status: "idle", message: "" });

      const [platformsRes, intRes, keysRes, infoRes] = await Promise.all([
        apiFetch("/api/v1/integrations/platforms"),
        apiFetch("/api/v1/integrations"),
        apiFetch("/api/v1/api-keys"),
        apiFetch("/api/v1/storefront/info", { cache: "no-store" }),
      ]);

      if (platformsRes.ok) {
        const d = await platformsRes.json().catch(() => ({}));
        setPlatforms(Array.isArray(d.platforms) ? d.platforms : []);
      }
      if (intRes.ok) {
        const d = await intRes.json().catch(() => ({}));
        setIntegrations(d.integrations || []);
      }
      if (keysRes.ok) {
        const d = await keysRes.json().catch(() => ({}));
        setApiKeys(d.apiKeys || []);
      }

      let authoritativeSlug = "";
      if (infoRes.ok) {
        const infoData = await infoRes.json().catch(() => ({}));
        if (infoData?.storefront) {
          setStoreInfo(infoData.storefront);
          authoritativeSlug = infoData.storefront.publicSlug || infoData.storefront.storeId || "";
        }
      }

      if (!authoritativeSlug) {
        const cleanStoreSlug =
          tenant?.activeStore?.slug && !AMBIGUOUS_SLUGS.has(tenant.activeStore.slug.toLowerCase())
            ? tenant.activeStore.slug
            : "";
        authoritativeSlug = cleanStoreSlug || tenant?.activeWorkspace?.slug || tenant?.activeStore?.id || "";
      }

      if (authoritativeSlug && !AMBIGUOUS_SLUGS.has(authoritativeSlug.toLowerCase())) {
        const pubRes = await fetch(`/api/v1/public/store/${encodeURIComponent(authoritativeSlug)}/catalog`, {
          cache: "no-store",
        }).catch(() => null);
        if (pubRes && pubRes.ok) {
          const d = await pubRes.json().catch(() => ({}));
          if (d.store?.publicSlug || d.store?.slug) {
            setResolvedStoreSlug(d.store.publicSlug || d.store.slug);
          }
          const prods = Array.isArray(d.products) ? d.products : [];
          setStoreProducts(prods);
          if (prods.length > 0) {
            setSelectedProductKey((prev) => {
              const stillExists =
                prev &&
                prods.some((p) => {
                  const pSku = p.variants?.[0]?.sku || p.skuPrefix || p.slug || p.id;
                  return pSku === prev || p.slug === prev || p.id === prev;
                });
              if (stillExists) return prev;
              const first = prods[0];
              return first.variants?.[0]?.sku || first.skuPrefix || first.slug || first.id;
            });
          } else {
            setSelectedProductKey("");
          }
        }
      }
    } catch {}
  }, [tenant?.activeStore?.slug, tenant?.activeStore?.id, tenant?.activeWorkspace?.slug]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedProductObj = useMemo(() => {
    if (!storeProducts.length) return null;
    return (
      storeProducts.find((p) => {
        const pSku = p.variants?.[0]?.sku || p.skuPrefix || p.slug || p.id;
        return pSku === selectedProductKey || p.slug === selectedProductKey || p.id === selectedProductKey;
      }) || storeProducts[0]
    );
  }, [storeProducts, selectedProductKey]);

  const snippetText = useMemo(() => {
    const skuVal =
      selectedProductObj?.variants?.[0]?.sku ||
      selectedProductObj?.skuPrefix ||
      selectedProductObj?.slug ||
      selectedProductKey ||
      "SKU-001";
    return buildFrameworkSnippet({
      framework: frameworkTab,
      baseUrl,
      storeSlug: activeStoreSlug,
      storefrontAccessKey: storeInfo?.storefrontAccessKey || activeStoreSlug,
      storeId: activeStoreId,
      workspaceName: storeInfo?.storeName || tenant?.activeWorkspace?.name || "",
      sku: skuVal,
      productSlug: selectedProductObj?.slug || "",
      productTitle: selectedProductObj?.title || "Featured Product",
      productsList: storeProducts,
      revealedKey,
    });
  }, [
    frameworkTab,
    baseUrl,
    activeStoreSlug,
    storeInfo?.storefrontAccessKey,
    activeStoreId,
    storeInfo?.storeName,
    tenant?.activeWorkspace?.name,
    selectedProductObj,
    selectedProductKey,
    storeProducts,
    revealedKey,
  ]);

  async function handleCopyField(labelKey, value) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(labelKey);
      setTimeout(() => setCopiedField(""), 1800);
    } catch {}
  }

  async function handleTestConnection() {
    if (!activeStoreSlug) {
      setConnTest({
        running: false,
        status: "error",
        message: "No store key resolved yet. Select or create an active store first.",
      });
      return;
    }
    setConnTest({ running: true, status: "running", message: "" });
    const started = performance.now();
    try {
      const catRes = await fetch(
        `${baseUrl}/api/v1/public/store/${encodeURIComponent(activeStoreSlug)}/catalog`,
        { cache: "no-store" },
      );
      const catData = await catRes.json().catch(() => ({}));
      const elapsedMs = Math.max(1, Math.round(performance.now() - started));
      if (!catRes.ok) {
        throw new Error(extractApiError(catData, `HTTP ${catRes.status}`));
      }
      const prods = Array.isArray(catData.products) ? catData.products : [];
      let skuNote = "Add 1 active product to enable checkout";
      if (selectedProductKey) {
        const prodRes = await fetch(
          `${baseUrl}/api/v1/public/store/${encodeURIComponent(activeStoreSlug)}/product/${encodeURIComponent(selectedProductKey)}`,
          { cache: "no-store" },
        );
        skuNote = prodRes.ok ? `SKU "${selectedProductKey}" verified` : `SKU lookup returned HTTP ${prodRes.status}`;
      } else if (prods.length > 0) {
        skuNote = `${prods.length} active product${prods.length === 1 ? "" : "s"} live`;
      }
      setConnTest({
        running: false,
        status: "ok",
        message: `Connected (${elapsedMs}ms) · Store "${catData.store?.name || activeStoreSlug}" · ${prods.length} product${prods.length === 1 ? "" : "s"} · ${skuNote}`,
      });
    } catch (err) {
      setConnTest({
        running: false,
        status: "error",
        message: err?.message || "Connection test failed.",
      });
    }
  }

  async function handleCopySnippet() {
    try {
      await navigator.clipboard.writeText(snippetText);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  }

  async function handleLivePreviewWidget() {
    const targetSku =
      selectedProductObj?.variants?.[0]?.sku ||
      selectedProductObj?.slug ||
      selectedProductObj?.id ||
      selectedProductKey;
    if (!targetSku) {
      setStatusTone("error");
      setStatusMessage("Add at least one active product in Products first to preview the landing-page buy modal.");
      return;
    }

    try {
      if (typeof window !== "undefined" && !window.CommerceOS) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "/sdk/commerceos.js";
          s.setAttribute("data-store", activeStoreSlug);
          s.onload = resolve;
          s.onerror = () => reject(new Error("Failed to load /sdk/commerceos.js"));
          document.body.appendChild(s);
        });
      }
      window.CommerceOS.init({ baseUrl, store: activeStoreSlug });
      await window.CommerceOS.openCheckoutModal({ sku: targetSku, store: activeStoreSlug });
    } catch (err) {
      setStatusTone("error");
      setStatusMessage(err?.message || "Unable to open SDK checkout preview.");
    }
  }

  async function handleConnect(e) {
    e.preventDefault();
    setBusy(true);
    setStatusMessage("");
    setStatusTone("info");
    try {
      const credentials = {};
      for (const field of activePlatform?.setup?.credentialFields || []) {
        const value = String(credentialValues[field.key] || "").trim();
        if (value) credentials[field.key] = value;
      }

      const res = await apiFetch("/api/v1/integrations/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: tenant?.activeStore?.id,
          platform,
          externalDomain,
          credentials,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Failed to connect channel."));
      const label = activePlatform?.displayName || platform;
      setStatusTone(data.verified ? "success" : "error");
      setStatusMessage(
        data.verified
          ? `${label} connected${data.shopName ? ` — ${data.shopName}` : ""}. Add the webhook URL below to start receiving events.`
          : `${label} saved, but verification failed: ${data.error || "check the credentials and try again."}`,
      );
      setCredentialValues({});
      await loadAll();
    } catch (err) {
      setStatusTone("error");
      setStatusMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSync(id) {
    setBusy(true);
    setStatusMessage("");
    try {
      const res = await apiFetch(`/api/v1/integrations/${id}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entities: ["products", "orders", "customers"] }),
      });
      const data = await res.json().catch(() => ({}));
      setStatusTone(res.ok ? "success" : "error");
      setStatusMessage(res.ok ? `Sync job #${data.jobId} queued in worker.` : extractApiError(data, "Sync request failed."));
    } catch (err) {
      setStatusTone("error");
      setStatusMessage(err?.message || "Sync request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateApiKey(e) {
    e.preventDefault();
    if (!keyName.trim()) return;
    setBusy(true);
    setStatusMessage("");
    try {
      const res = await apiFetch("/api/v1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName.trim(), storeId: tenant?.activeStore?.id || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusTone("error");
        setStatusMessage(extractApiError(data, "Unable to create API key."));
        return;
      }
      if (data.apiKey?.secretKeyOnce) {
        setRevealedKey(data.apiKey.secretKeyOnce);
        setKeyName("");
        setStatusTone("success");
        setStatusMessage("Scoped API key generated. Copy it below — it is shown once.");
        await loadAll();
      }
    } catch (err) {
      setStatusTone("error");
      setStatusMessage(err?.message || "Unable to create API key.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect(intg) {
    const label = platformLabel(intg.platform);
    if (typeof window !== "undefined" && !window.confirm(`Disconnect ${label}? Stored credentials will be deleted.`)) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/v1/integrations/${intg.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to disconnect."));
      setStatusTone("success");
      setStatusMessage(`${label} disconnected.`);
      await loadAll();
    } catch (err) {
      setStatusTone("error");
      setStatusMessage(err?.message || "Unable to disconnect.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyWebhook(intg) {
    const url = `${baseUrl}${intg.webhookPath || `/api/v1/webhooks/commerce/${intg.platform}/${intg.storeId}`}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWebhookId(intg.id);
      setTimeout(() => setCopiedWebhookId(""), 2000);
    } catch {
      setStatusTone("info");
      setStatusMessage(`Webhook URL: ${url}`);
    }
  }

  async function handleRevokeKey(id) {
    try {
      const res = await apiFetch(`/api/v1/api-keys/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setStatusTone("error");
        setStatusMessage(extractApiError(data, "Unable to revoke API key."));
        return;
      }
      await loadAll();
    } catch (err) {
      setStatusTone("error");
      setStatusMessage(err?.message || "Unable to revoke API key.");
    }
  }

  const activePlatform = platforms.find((p) => p.platform === platform) || null;

  function platformLabel(id) {
    return platforms.find((p) => p.platform === id)?.displayName || String(id || "native").replaceAll("_", " ");
  }

  function selectPlatform(id) {
    setPlatform(id);
    setCredentialValues({});
    const existing = integrations.find((i) => i.platform === id);
    setExternalDomain(existing?.externalDomain || "");
  }

  const cardStyle = {
    background: "#ffffff",
    border: "1px solid #e3e3e3",
    borderRadius: "12px",
    padding: "20px",
    marginBottom: "16px",
    boxShadow: "0 1px 2px rgba(17, 20, 28, 0.03)",
  };

  return (
    <div>
      {statusMessage && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "10px",
            background: statusTone === "error" ? "#fef2f2" : "#ecf6f3",
            border: statusTone === "error" ? "1px solid #fecaca" : "1px solid #bfe5d9",
            color: statusTone === "error" ? "#b91c1c" : "#006e52",
            marginBottom: "16px",
            fontSize: "13px",
            fontWeight: 550,
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* 1. CONNECT ANY CUSTOM LANDING PAGE STUDIO */}
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
          <div>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: "8px", fontSize: "15.5px", color: "#11141c" }}>
              <Code2 size={17} color="#008060" /> Connect Custom Landing Page &amp; Website
            </h3>
            <p style={{ fontSize: "12.5px", color: "#5b6478", margin: "4px 0 0", lineHeight: 1.5 }}>
              Every business workspace has its own isolated <b>Unique Store Key</b>. Connect any custom website or landing page (Antigravity, HTML, Next.js, React, Angular, PHP, or no-code builders) via REST APIs or the 2-line widget.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <a
              href="/docs?chapter=quickstart"
              target="_blank"
              rel="noreferrer"
              className="shopifyBtnSecondary"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap", textDecoration: "none" }}
            >
              <ExternalLink size={13} />
              <span>Full Docs</span>
            </a>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={connTest.running}
              className="shopifyBtnSecondary"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}
            >
              <Activity size={13} />
              <span>{connTest.running ? "Testing..." : "Test Connection"}</span>
            </button>
            <button
              type="button"
              onClick={handleLivePreviewWidget}
              className="shopifyBtnPrimary"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}
              title="Test the live drop-in landing page COD checkout modal right now"
            >
              <Play size={13} />
              <span>Preview Buy Modal</span>
            </button>
          </div>
        </div>

        {/* 4-Step Instructions Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          {[
            {
              step: "1. Add product & SKU",
              detail:
                storeProducts.length > 0
                  ? `${storeProducts.length} active product${storeProducts.length === 1 ? "" : "s"} ready`
                  : "Add at least 1 active product with stock > 0 in Products.",
            },
            {
              step: "2. Copy Store Key",
              detail: "Use your business's unique Store Key & Base URL below.",
            },
            {
              step: "3. Pick Integration Mode",
              detail: "Paste AI Prompt, 2-Line Widget, or wire the REST APIs.",
            },
            {
              step: "4. Verify Orders",
              detail: "Test checkout — orders reserve stock & trigger Jev COD Shield.",
            },
          ].map((item) => (
            <div
              key={item.step}
              style={{
                background: "#f7f7f7",
                border: "1px solid #e3e3e3",
                borderRadius: "8px",
                padding: "10px 12px",
              }}
            >
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#11141c" }}>{item.step}</div>
              <div style={{ fontSize: "11.5px", color: "#5b6478", marginTop: "3px", lineHeight: 1.4 }}>{item.detail}</div>
            </div>
          ))}
        </div>

        {connTest.status !== "idle" && connTest.message && (
          <div
            style={{
              marginBottom: "12px",
              padding: "9px 12px",
              borderRadius: "8px",
              fontSize: "12.5px",
              fontWeight: 600,
              background: connTest.status === "ok" ? "#ecfdf5" : "#fef2f2",
              border: connTest.status === "ok" ? "1px solid #d1fae5" : "1px solid #fecaca",
              color: connTest.status === "ok" ? "#047857" : "#b91c1c",
            }}
          >
            {connTest.message}
          </div>
        )}

        {/* Base URL, Unique Store Key, Store UUID & Target Product */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <div style={{ background: "#f7f7f7", border: "1px solid #e3e3e3", borderRadius: "8px", padding: "8px 11px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 650, color: "#6b7488", textTransform: "uppercase" }}>API Base URL</div>
            <div style={{ fontSize: "12.5px", fontWeight: 650, color: "#11141c", marginTop: "3px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
              <code style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{baseUrl}</code>
              <button type="button" className="shopifyRowBtn" style={{ height: "24px", padding: "0 7px" }} onClick={() => handleCopyField("base", baseUrl)}>
                {copiedField === "base" ? <Check size={11} color="#047857" /> : <Copy size={11} />}
              </button>
            </div>
          </div>

          <div style={{ background: "#f7f7f7", border: "1px solid #e3e3e3", borderRadius: "8px", padding: "8px 11px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 650, color: "#6b7488", textTransform: "uppercase" }}>1-Key Storefront Token</div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#11141c", marginTop: "3px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
              <code style={{ overflow: "hidden", textOverflow: "ellipsis", color: "#008060" }}>
                {storeInfo?.storefrontAccessKey ? `${storeInfo.storefrontAccessKey.slice(0, 18)}...` : activeStoreSlug || "—"}
              </code>
              <button
                type="button"
                className="shopifyRowBtn"
                style={{ height: "24px", padding: "0 7px" }}
                onClick={() => handleCopyField("sfk", storeInfo?.storefrontAccessKey || activeStoreSlug)}
                title="Copy Publishable Storefront Key (cos_sfk_...)"
              >
                {copiedField === "sfk" ? <Check size={11} color="#047857" /> : <Copy size={11} />}
              </button>
            </div>
          </div>

          <div style={{ background: "#f7f7f7", border: "1px solid #e3e3e3", borderRadius: "8px", padding: "8px 11px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 650, color: "#6b7488", textTransform: "uppercase" }}>Unique Store Slug</div>
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#11141c", marginTop: "3px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
              <code style={{ overflow: "hidden", textOverflow: "ellipsis", color: "#008060" }}>{activeStoreSlug || "—"}</code>
              <button type="button" className="shopifyRowBtn" style={{ height: "24px", padding: "0 7px" }} onClick={() => handleCopyField("slug", activeStoreSlug)}>
                {copiedField === "slug" ? <Check size={11} color="#047857" /> : <Copy size={11} />}
              </button>
            </div>
          </div>

          <div style={{ background: "#f7f7f7", border: "1px solid #e3e3e3", borderRadius: "8px", padding: "8px 11px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 650, color: "#6b7488", textTransform: "uppercase" }}>Store UUID</div>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "#11141c", marginTop: "3px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
              <code style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{activeStoreId ? `${activeStoreId.slice(0, 14)}...` : "—"}</code>
              {activeStoreId && (
                <button type="button" className="shopifyRowBtn" style={{ height: "24px", padding: "0 7px" }} onClick={() => handleCopyField("uuid", activeStoreId)}>
                  {copiedField === "uuid" ? <Check size={11} color="#047857" /> : <Copy size={11} />}
                </button>
              )}
            </div>
          </div>

          <label style={{ background: "#f7f7f7", border: "1px solid #e3e3e3", borderRadius: "8px", padding: "8px 11px", display: "grid", gap: "3px" }}>
            <span style={{ fontSize: "10.5px", fontWeight: 650, color: "#6b7488", textTransform: "uppercase" }}>Target Product / SKU</span>
            <select
              value={selectedProductKey}
              onChange={(e) => setSelectedProductKey(e.target.value)}
              style={{ border: "none", background: "transparent", fontSize: "12.5px", fontWeight: 650, color: "#11141c", padding: 0, outline: "none", cursor: "pointer" }}
            >
              {storeProducts.length === 0 ? (
                <option value="SKU-001">Sample SKU (SKU-001)</option>
              ) : (
                storeProducts.map((p) => {
                  const pSku = p.variants?.[0]?.sku || p.skuPrefix || p.slug || p.id;
                  return (
                    <option key={p.id} value={pSku}>
                      {p.title} ({pSku})
                    </option>
                  );
                })
              )}
            </select>
          </label>
        </div>

        {/* Framework Switcher Tabs */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
          <div className="wsSubTabBar" style={{ borderBottom: "none", paddingBottom: 0 }}>
            {FRAMEWORK_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`wsSubTab ${frameworkTab === t.id ? "isActive" : ""}`}
                onClick={() => setFrameworkTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="shopifyRowBtn"
            onClick={handleCopySnippet}
            style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            {copiedCode ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
            <span>{copiedCode ? "Copied!" : "Copy Code"}</span>
          </button>
        </div>

        {/* Code Block */}
        <pre
          style={{
            margin: 0,
            padding: "14px",
            borderRadius: "10px",
            background: "#11141c",
            color: "#e3e3e3",
            fontSize: "12px",
            lineHeight: 1.55,
            overflowX: "auto",
            maxHeight: "320px",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          }}
        >
          <code>{snippetText}</code>
        </pre>

        <div style={{ marginTop: "10px", fontSize: "11.5px", color: "#6b7488", display: "flex", gap: "14px", flexWrap: "wrap" }}>
          <span>• Catalog API: <code>GET /api/v1/public/store/{activeStoreSlug}/catalog</code></span>
          <span>• Single Product: <code>GET /api/v1/public/store/{activeStoreSlug}/product/:skuOrSlug</code></span>
          <span>• Checkout API: <code>POST /api/v1/public/store/{activeStoreSlug}/checkout</code></span>
        </div>
      </div>

      {/* 2. CONNECT A PLATFORM */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, marginBottom: "6px", display: "flex", alignItems: "center", gap: "8px", fontSize: "15.5px", color: "#11141c" }}>
          <Plug size={16} color="#008060" /> Connect a sales channel
        </h3>
        <p style={{ fontSize: "13px", color: "#5b6478", marginTop: 0, marginBottom: "14px", lineHeight: 1.5 }}>
          Pick your platform, follow the steps, and paste the credentials. Everything is verified before saving and encrypted at rest.
        </p>

        {platforms.length === 0 ? (
          <p style={{ fontSize: "13px", color: "#848ea3", margin: 0 }}>Loading available platforms…</p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Platform" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", marginBottom: "16px" }}>
              {platforms.map((p) => {
                const selected = p.platform === platform;
                const connected = integrations.some((i) => i.platform === p.platform && i.status === "connected");
                return (
                  <button
                    key={p.platform}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => selectPlatform(p.platform)}
                    style={{
                      textAlign: "left",
                      padding: "12px",
                      borderRadius: "10px",
                      cursor: "pointer",
                      background: selected ? "#ecf6f3" : "#ffffff",
                      border: selected ? "1.5px solid #008060" : "1px solid #e3e3e3",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                      <strong style={{ fontSize: "13.5px", color: "#11141c" }}>{p.displayName}</strong>
                      {connected && <CheckCircle2 size={14} color="#16a34a" aria-label="Connected" />}
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#5b6478", marginTop: "4px", lineHeight: 1.4 }}>{p.setup?.tagline}</div>
                  </button>
                );
              })}
            </div>

            {activePlatform && (
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "18px" }}>
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "#2d3444", marginBottom: "8px" }}>Setup steps</div>
                  <ol style={{ margin: 0, paddingLeft: "18px", fontSize: "12.5px", color: "#3a4254", lineHeight: 1.6 }}>
                    {(activePlatform.setup?.steps || []).map((step, i) => (
                      <li key={i} style={{ marginBottom: "4px" }}>{step}</li>
                    ))}
                  </ol>
                  {activePlatform.setup?.webhookTopics?.length > 0 && (
                    <div style={{ marginTop: "10px", fontSize: "11.5px", color: "#5b6478", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 6px" }}>
                      <span>Webhook topics:</span>
                      {activePlatform.setup.webhookTopics.map((t) => (
                        <code key={t} style={{ padding: "1px 6px", borderRadius: "4px", background: "#f3f5fa", border: "1px solid #e3e3e3" }}>{t}</code>
                      ))}
                    </div>
                  )}
                  {activePlatform.setup?.docsUrl && (
                    <a
                      href={activePlatform.setup.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: "inline-flex", alignItems: "center", gap: "4px", marginTop: "10px", fontSize: "12px", color: "#008060" }}
                    >
                      {activePlatform.displayName} documentation <ExternalLink size={12} />
                    </a>
                  )}
                </div>

                <form onSubmit={handleConnect} style={{ display: "grid", gap: "10px", alignContent: "start" }}>
                  {activePlatform.setup?.domain && (
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#2d3444", display: "flex", flexDirection: "column", gap: "5px" }}>
                      {activePlatform.setup.domain.label}
                      <input
                        value={externalDomain}
                        onChange={(e) => setExternalDomain(e.target.value)}
                        placeholder={activePlatform.setup.domain.placeholder}
                        required={activePlatform.setup.domain.required}
                        className="shopifyInput"
                        style={{ padding: "8px 10px" }}
                      />
                      {activePlatform.setup.domain.help && (
                        <span style={{ fontWeight: 400, fontSize: "11.5px", color: "#848ea3" }}>{activePlatform.setup.domain.help}</span>
                      )}
                    </label>
                  )}

                  {(activePlatform.setup?.credentialFields || []).map((field) => {
                    const saved = integrations
                      .find((i) => i.platform === platform)
                      ?.credentialKeys?.find((c) => c.key === field.key);
                    return (
                      <label key={field.key} style={{ fontSize: "12px", fontWeight: 600, color: "#2d3444", display: "flex", flexDirection: "column", gap: "5px" }}>
                        <span>
                          {field.label}
                          {!field.required && <span style={{ fontWeight: 400, color: "#848ea3" }}> (optional)</span>}
                        </span>
                        <input
                          type={field.type === "secret" ? "password" : "text"}
                          autoComplete="off"
                          value={credentialValues[field.key] || ""}
                          onChange={(e) => setCredentialValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                          placeholder={saved ? `Saved (${saved.masked}) — leave blank to keep` : field.placeholder}
                          required={field.required && !saved}
                          className="shopifyInput"
                          style={{ padding: "8px 10px" }}
                        />
                        {field.help && <span style={{ fontWeight: 400, fontSize: "11.5px", color: "#848ea3" }}>{field.help}</span>}
                      </label>
                    );
                  })}

                  <button type="submit" disabled={busy} className="shopifyBtnPrimary" style={{ justifySelf: "start" }}>
                    {busy ? "Verifying…" : activePlatform.setup?.credentialFields?.length ? "Verify & connect" : "Connect"}
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. CONNECTED CHANNELS */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, marginBottom: "10px", fontSize: "15.5px", color: "#11141c" }}>
          Connected channels ({integrations.length})
        </h3>
        {integrations.length === 0 ? (
          <p style={{ fontSize: "13px", color: "#5b6478", margin: 0 }}>
            No external channel connected yet. Connect any custom frontend using the Public REST APIs &amp; SDK above.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {integrations.map((intg) => {
              const ok = intg.status === "connected";
              const supportsWebhooks = platforms.find((p) => p.platform === intg.platform)?.capabilities?.webhooks;
              const supportsPull = platforms.find((p) => p.platform === intg.platform)?.capabilities?.catalogPull;
              return (
                <div
                  key={intg.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    padding: "12px",
                    borderRadius: "10px",
                    background: "#f3f5fa",
                    border: "1px solid #e3e3e3",
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong style={{ color: "#11141c" }}>{platformLabel(intg.platform)}</strong>
                      <span style={{ fontSize: "12px", color: "#5b6478" }}>{intg.externalDomain || "Direct"}</span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: "999px",
                          color: ok ? "#166534" : "#991b1b",
                          background: ok ? "#dcfce7" : "#fee2e2",
                        }}
                      >
                        {ok ? "Connected" : "Needs attention"}
                      </span>
                    </div>
                    {!ok && intg.lastError && (
                      <div style={{ fontSize: "11.5px", color: "#991b1b", marginTop: "4px" }}>{intg.lastError}</div>
                    )}
                    {supportsWebhooks && (
                      <div style={{ fontSize: "11.5px", color: "#5b6478", marginTop: "4px", wordBreak: "break-all" }}>
                        Webhook URL: <code>{baseUrl}{intg.webhookPath || `/api/v1/webhooks/commerce/${intg.platform}/${intg.storeId}`}</code>
                      </div>
                    )}
                    {intg.lastSyncedAt && (
                      <div style={{ fontSize: "11px", color: "#848ea3", marginTop: "2px" }}>
                        Last synced {new Date(intg.lastSyncedAt).toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {supportsWebhooks && (
                      <button
                        type="button"
                        onClick={() => handleCopyWebhook(intg)}
                        className="shopifyRowBtn"
                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", whiteSpace: "nowrap" }}
                      >
                        {copiedWebhookId === intg.id ? <Check size={13} /> : <Copy size={13} />}
                        {copiedWebhookId === intg.id ? "Copied" : "Copy webhook URL"}
                      </button>
                    )}
                    {supportsPull && (
                      <button
                        type="button"
                        onClick={() => handleSync(intg.id)}
                        disabled={busy || !ok}
                        className="shopifyRowBtn"
                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", whiteSpace: "nowrap" }}
                      >
                        <RefreshCw size={13} /> Sync now
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDisconnect(intg)}
                      disabled={busy}
                      className="shopifyRowBtn"
                      title={`Disconnect ${platformLabel(intg.platform)}`}
                      style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#dc2626" }}
                    >
                      <Trash2 size={13} /> Disconnect
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. SCOPED SERVER-TO-SERVER API KEYS */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, marginBottom: "6px", display: "flex", alignItems: "center", gap: "8px", fontSize: "15.5px", color: "#11141c" }}>
          <KeyRound size={16} color="#008060" /> Server-to-Server Scoped API Keys (PHP / Node / Python Backends)
        </h3>
        <p style={{ fontSize: "13px", color: "#5b6478", marginTop: 0, marginBottom: "14px", lineHeight: 1.5 }}>
          Generate store-scoped secret Bearer keys (<code>Authorization: Bearer cos_live_...</code>) for backend servers to read private inventory or push admin orders. Never expose <code>cos_live_</code> keys in browser JS.
        </p>

        {revealedKey && (
          <div style={{ padding: "12px", borderRadius: "8px", background: "#fffbeb", border: "1px solid #fde68a", marginBottom: "12px", fontSize: "12px", color: "#92400e" }}>
            <strong>Copy this key now — it will never be shown again:</strong>
            <div style={{ marginTop: "6px", fontFamily: "monospace", wordBreak: "break-all", color: "#11141c", fontWeight: 600 }}>{revealedKey}</div>
          </div>
        )}

        <form onSubmit={handleCreateApiKey} style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
          <input
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="e.g. Laravel / Next.js Backend Key"
            className="shopifyInput"
            style={{ flex: 1, padding: "8px 10px" }}
          />
          <button type="submit" disabled={busy} className="shopifyBtnPrimary">
            Generate Key
          </button>
        </form>

        {apiKeys.length === 0 ? (
          <p style={{ fontSize: "12.5px", color: "#848ea3", margin: 0 }}>No active API keys issued yet.</p>
        ) : (
          apiKeys.map((k) => (
            <div
              key={k.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "9px 12px",
                borderBottom: "1px solid #e3e3e3",
                fontSize: "13px",
              }}
            >
              <div>
                <strong style={{ color: "#11141c" }}>{k.name}</strong> · <code>{k.keyPrefix}...</code>
                <span style={{ marginLeft: "8px", fontSize: "11px", color: "#5b6478" }}>
                  <Shield size={11} style={{ verticalAlign: "middle" }} /> {(k.scopes || []).join(", ")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRevokeKey(k.id)}
                style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer", padding: "4px" }}
                title="Revoke API Key"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
