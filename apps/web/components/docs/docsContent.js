/**
 * Minimal, razor-sharp enterprise documentation chapters for CommerceOS.
 * Zero fluff — scannable cards, visual steps, compact tables, and live workspace credentials.
 */

export function buildDocsChapters({
  baseUrl = "http://localhost:3000",
  storefrontKey = "cos_sfk_YOUR_STOREFRONT_KEY",
  storeSlug = "your-store-slug",
  storeId = "00000000-0000-0000-0000-000000000000",
  sampleSku = "EMR-LAWN-01",
  storeName = "Your Brand Store",
  currency = "PKR",
} = {}) {
  const safeBase = String(baseUrl || "http://localhost:3000").replace(/\/+$/, "");
  const safeKey = storefrontKey || "cos_sfk_YOUR_STOREFRONT_KEY";
  const safeSlug = storeSlug || "your-store-slug";
  const safeSku = sampleSku || "EMR-LAWN-01";

  return [
    // 1. INTRODUCTION
    {
      id: "introduction",
      group: "Getting Started",
      title: "Introduction",
      eyebrow: "Overview",
      lead: "Multi-tenant Headless E-Commerce & ERP backend with a 1-Key Storefront API.",
      sections: [
        {
          id: "capabilities",
          title: "Core Capabilities",
          cards: [
            {
              title: "1-Key Storefront API",
              desc: "Connect Next.js, React, Vue, or mobile apps with one cos_sfk_... key over CORS.",
            },
            {
              title: "Atomic Stock Locking",
              desc: "PostgreSQL FOR UPDATE locks prevent overselling during flash sales.",
            },
            {
              title: "COD Shield & Couriers",
              desc: "Auto-scores RTO risk and dispatches AWBs via PostEx, TCS, Leopards & Trax.",
            },
            {
              title: "Enterprise Isolation",
              desc: "PostgreSQL 17 FORCE RLS, AES-256-GCM secrets, TOTP 2FA & colon RBAC.",
            },
          ],
        },
        {
          id: "architecture-flow",
          title: "Architecture",
          flow: [
            { title: "Storefront", sub: "Next.js / Mobile / HTML" },
            { title: "X-Storefront-Key", sub: "cos_sfk_... (CORS *)" },
            { title: "Fastify v5 API", sub: "Pricing & Stock Lock" },
            { title: "PostgreSQL 17", sub: "FORCE RLS Storage" },
            { title: "BullMQ Worker", sub: "Couriers & Webhooks" },
          ],
          bullets: [
            { label: "Multi-Store Workspaces", text: "One workspace manages multiple regional stores, currencies, and keys." },
            { label: "Dual Currency Units", text: "Responses include major units (price: 4500) and integer minor units (priceMinor: 450000)." },
            { label: "Server-Authoritative", text: "Checkout computes prices, discounts, and shipping strictly on the server." },
          ],
        },
      ],
    },

    // 2. INSTALLATION
    {
      id: "installation",
      group: "Getting Started",
      title: "Installation",
      eyebrow: "Local & Docker Setup",
      lead: "Boot the Admin Web, Fastify API, PostgreSQL 17 database, and BullMQ worker in 4 commands.",
      sections: [
        {
          id: "prerequisites",
          title: "Prerequisites",
          table: {
            headers: ["Tool", "Version", "Role"],
            rows: [
              ["Node.js", "20+ LTS", "Runs apps/web, apps/api, apps/worker"],
              ["PostgreSQL", "15+ (17 ideal)", "Primary ACID database with RLS"],
              ["Valkey / Redis", "7+ (Optional)", "BullMQ queues & distributed rate limits"],
              ["Docker", "2.20+ (Optional)", "1-command local Postgres + Valkey"],
            ],
          },
        },
        {
          id: "install-commands",
          title: "Setup Commands",
          codeTabs: [
            {
              label: "Bash",
              code: `cp .env.example .env
docker compose -f docker-compose.dev.yml up -d
npm install
npm run build:shared && npm run db:migrate && npm run db:seed

# Start services (in separate terminals)
npm run dev:api     # :4000
npm run dev:worker  # background jobs
npm run dev:web     # :3000`,
            },
            {
              label: "PowerShell",
              code: `Copy-Item .env.example .env
docker compose -f docker-compose.dev.yml up -d
npm.cmd install
npm.cmd run build:shared; npm.cmd run db:migrate; npm.cmd run db:seed

npm.cmd run dev:api
npm.cmd run dev:web`,
            },
            {
              label: "Docker Prod",
              code: `npm run ops:check-env -- --env-file=.env --check-db
docker compose --profile tls up -d --build
npm run ops:smoke -- --base-url=https://admin.yourbrand.com --require-https`,
            },
          ],
        },
        {
          id: "env-reference",
          title: "Required Environment (.env)",
          table: {
            headers: ["Variable", "Purpose"],
            rows: [
              ["DATABASE_URL", "PostgreSQL connection URI (use NOBYPASSRLS role in prod)"],
              ["AUTH_SECRET", "64-char hex secret for session signing"],
              ["ENCRYPTION_MASTER_KEY", "64-char hex key for AES-256-GCM credential encryption"],
              ["APP_BASE_URL", "Canonical public URL (resolves absolute media & feed URLs)"],
              ["API_INTERNAL_URL", "Upstream API URL for Next.js proxy (default http://127.0.0.1:4000)"],
              ["REDIS_URL", "Valkey/Redis URI (falls back to in-memory in local dev)"],
            ],
          },
        },
      ],
    },

    // 3. 1-KEY QUICKSTART
    {
      id: "quickstart",
      group: "Getting Started",
      title: "1-Key Quickstart",
      eyebrow: "2-Minute Connect",
      lead: `Connect any external storefront to "${storeName}" using one publishable key.`,
      sections: [
        {
          id: "three-steps",
          title: "3-Step Connection",
          steps: [
            {
              title: "Copy your key from Admin",
              desc: "Go to Settings → Storefront Hub and copy your cos_sfk_... Storefront Key.",
            },
            {
              title: "Add 2 env variables to your Storefront",
              desc: "Set NEXT_PUBLIC_COMMERCE_API_URL and NEXT_PUBLIC_STOREFRONT_KEY.",
            },
            {
              title: "Fetch /api/v1/public/connect",
              desc: "1 GET request returns store config, branding, categories, collections & all products.",
            },
          ],
          codeTabs: [
            {
              label: ".env.local",
              code: `NEXT_PUBLIC_COMMERCE_API_URL=${safeBase}
NEXT_PUBLIC_STOREFRONT_KEY=${safeKey}`,
            },
            {
              label: "Fetch Storefront",
              code: `const res = await fetch(\`\${process.env.NEXT_PUBLIC_COMMERCE_API_URL}/api/v1/public/connect\`, {
  headers: { "X-Storefront-Key": process.env.NEXT_PUBLIC_STOREFRONT_KEY! },
  next: { revalidate: 30 },
});
const { store, categories, collections, products, activePromotions } = await res.json();`,
            },
            {
              label: "cURL",
              code: `curl "${safeBase}/api/v1/public/connect" \\
  -H "X-Storefront-Key: ${safeKey}"`,
            },
          ],
        },
      ],
    },

    // 3b. FULL STORE GUIDE
    {
      id: "full-store",
      group: "Getting Started",
      title: "Connect a Full Store",
      eyebrow: "Page-by-page checklist",
      lead: "Building your own frontend (Next.js, React, Vue, mobile)? Wire these pages to the API and your store runs fully on MadeMinds — products, stock, orders, payments, customers and couriers.",
      sections: [
        {
          id: "full-store-pages",
          title: "What each page calls",
          table: {
            headers: ["Page", "API", "Notes"],
            rows: [
              ["Home / layout", "GET /public/connect", "Store name, logo, branding, categories, collections, products, promos, payment methods — cache ~30s"],
              ["Collection / search", "GET /public/store/:key/search · /collections", "Filters: q, sizes, colors, price, inStock, onSale, sort"],
              ["Product page", "GET /public/connect/products/:slugOrSku", "Variants, stock, colour images, reviews, related products"],
              ["Cart", "POST /public/store/:key/cart/preview", "Server-side totals, automatic discounts, coupon & gift cards — never trust prices from the browser"],
              ["Checkout · address", "POST /public/store/:key/shipping-rates", "Delivery options for the city; send the chosen id as shippingRateId"],
              ["Checkout · place order", "POST /public/connect/checkout", "Send an idempotencyKey so double-clicks don't create two orders"],
              ["Payment", "payment.payUrl + ?start=1", "Only for paymentMethod \"online\" — hosted, verified, merchant notified"],
              ["Thank-you / tracking", "GET /public/connect/track/:orderRef", "Status timeline + courier tracking"],
              ["Login / My account", "/public/store/:key/account/*", "Register, login, orders, addresses, profile — token in X-Customer-Token"],
              ["Returns", "POST /public/returns/lookup · /request", "Self-service return / exchange"],
            ],
          },
        },
        {
          id: "full-store-steps",
          title: "Go-live checklist",
          steps: [
            { title: "Copy the Storefront Key", desc: "Settings → Storefront Hub. It's publishable — safe in browser code." },
            { title: "Set 2 env variables", desc: "NEXT_PUBLIC_COMMERCE_API_URL and NEXT_PUBLIC_STOREFRONT_KEY, then paste the SDK file from the Storefront SDK chapter." },
            { title: "Configure the store in the dashboard", desc: "Products & stock, Shipping Zones & Rates, Online Payments (gateway keys), email templates, couriers." },
            { title: "Build the pages in the table above", desc: "Every price, stock level and discount comes from the API, so the dashboard stays the single source of truth." },
            { title: "Test an order end-to-end", desc: "Place a COD order and an online order in the gateway's test mode, then check Orders and the payment alert in the dashboard." },
            { title: "Point your domain", desc: "Host the frontend anywhere (Vercel, Netlify, your server). Using the MadeMinds hosted storefront instead? Add your domain in Settings → Branding and verify DNS." },
          ],
          callout: {
            tone: "tip",
            text: "Everything the merchant changes in the dashboard (prices, stock, zones, payment gateways) shows up in your frontend on the next request — no redeploy.",
          },
        },
        {
          id: "full-store-code",
          title: "Minimal Next.js wiring",
          codeTabs: [
            {
              label: "app/page.tsx",
              code: `import { commerce } from "@/lib/commerce";

export default async function Home() {
  const { store, products } = await commerce.getBootstrap();
  return (
    <main>
      <h1>{store.branding.brandName}</h1>
      {products.map((p) => (
        <a key={p.id} href={\`/products/\${p.slug}\`}>{p.title} — {p.price} {store.currencyCode}</a>
      ))}
    </main>
  );
}`,
            },
            {
              label: "checkout action",
              code: `const { options } = await commerce.shippingRates({ city, countryCode: "PK", subtotalMinor });
const res = await commerce.checkout(
  {
    items: cart.map((l) => ({ sku: l.sku, quantity: l.qty })),
    customerName, customerPhone, customerEmail,
    city, addressLine1,
    shippingRateId: options[0]?.id,
    paymentMethod, // "cod" | "bank_transfer" | "online"
    idempotencyKey: crypto.randomUUID(),
  },
  localStorage.getItem("customer-token") || undefined,
);
if (res.payment?.payUrl) location.href = res.payment.payUrl + "?start=1";
else location.href = res.order.trackingUrl;`,
            },
          ],
        },
      ],
    },

    // 4. STOREFRONT SDK
    {
      id: "sdk-setup",
      group: "Getting Started",
      title: "Storefront SDK",
      eyebrow: "Drop-In Clients",
      lead: "Zero-dependency TypeScript SDK for React/Next.js and 2-line script tag for HTML/WordPress.",
      sections: [
        {
          id: "ts-sdk",
          title: "TypeScript Client (src/lib/commerce.ts)",
          codeTabs: [
            {
              label: "src/lib/commerce.ts",
              code: `const BASE = (process.env.NEXT_PUBLIC_COMMERCE_API_URL || "${safeBase}").replace(/\\/+$/, "");
const KEY = process.env.NEXT_PUBLIC_STOREFRONT_KEY || "${safeKey}";

async function sfFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(\`\${BASE}\${path}\`, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Storefront-Key": KEY, ...(init.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || data?.message || \`API Error (\${res.status})\`);
  return data;
}

const k = () => encodeURIComponent(KEY);

export const commerce = {
  getBootstrap: () => sfFetch("/api/v1/public/connect"),
  getProducts: () => sfFetch("/api/v1/public/connect/products"),
  getProduct: (slugOrSku: string) => sfFetch(\`/api/v1/public/connect/products/\${encodeURIComponent(slugOrSku)}\`),
  search: (q: Record<string, string | number>) =>
    sfFetch(\`/api/v1/public/store/\${k()}/search?\${new URLSearchParams(q as any)}\`),
  getCollections: () => sfFetch(\`/api/v1/public/store/\${k()}/collections\`),
  previewCart: (body: { items: any[]; couponCode?: string; giftCardCodes?: string[] }) =>
    sfFetch(\`/api/v1/public/store/\${k()}/cart/preview\`, { method: "POST", body: JSON.stringify(body) }),
  shippingRates: (body: { city: string; countryCode?: string; subtotalMinor: number; weightGrams?: number }) =>
    sfFetch(\`/api/v1/public/store/\${k()}/shipping-rates\`, { method: "POST", body: JSON.stringify(body) }),
  // Pass the signed-in customer's token so the order lands in their account.
  checkout: (body: Record<string, unknown>, customerToken?: string) =>
    sfFetch("/api/v1/public/connect/checkout", {
      method: "POST",
      body: JSON.stringify(body),
      headers: customerToken ? { "X-Customer-Token": customerToken } : {},
    }),
  trackOrder: (ref: string) => sfFetch(\`/api/v1/public/connect/track/\${encodeURIComponent(ref)}\`),
  account: {
    register: (b: { email: string; password: string; fullName: string; phone?: string }) =>
      sfFetch(\`/api/v1/public/store/\${k()}/account/register\`, { method: "POST", body: JSON.stringify(b) }),
    login: (b: { email: string; password: string }) =>
      sfFetch(\`/api/v1/public/store/\${k()}/account/login\`, { method: "POST", body: JSON.stringify(b) }),
    me: (token: string) => sfFetch(\`/api/v1/public/store/\${k()}/account/me\`, { headers: { "X-Customer-Token": token } }),
    orders: (token: string) =>
      sfFetch(\`/api/v1/public/store/\${k()}/account/orders\`, { headers: { "X-Customer-Token": token } }),
    logout: (token: string) =>
      sfFetch(\`/api/v1/public/store/\${k()}/account/logout\`, { method: "POST", headers: { "X-Customer-Token": token } }),
  },
};`,
            },
            {
              label: "2-Line HTML Widget",
              code: `<script src="${safeBase}/sdk/commerceos.js" data-key="${safeKey}"></script>

<button data-cos-buy="${safeSku}">Order Now — Cash on Delivery</button>`,
            },
          ],
        },
      ],
    },

    // 5. AUTHENTICATION & KEYS
    {
      id: "authentication",
      group: "Authentication",
      title: "Keys & Security",
      eyebrow: "Access Control",
      lead: "Separate publishable storefront keys from private server-to-server ERP credentials.",
      sections: [
        {
          id: "key-matrix",
          title: "Key Types",
          table: {
            headers: ["Key", "Prefix", "Environment", "Header"],
            rows: [
              ["Publishable Storefront Key", "cos_sfk_...", "Browser / SSR / Mobile", "X-Storefront-Key"],
              ["Scoped Server API Key", "cos_live_...", "Backend Servers Only", "Authorization: Bearer"],
              ["Admin Session", "Cookie", "Admin Dashboard", "HttpOnly + CSRF"],
            ],
          },
          callout: {
            tone: "tip",
            text: "Public routes (/api/v1/public/*) allow Origin: * CORS and accept X-Storefront-Key, Authorization: Bearer, or ?key=.",
          },
        },
      ],
    },

    // 6. PRODUCTS, SEARCH & COLLECTIONS
    {
      id: "products-api",
      group: "Storefront APIs",
      title: "Products & Search",
      eyebrow: "Catalog & Discovery",
      lead: "Fetch full product details, size/color variants, hex swatches, metafields, and reviews.",
      sections: [
        {
          id: "product-endpoints",
          title: "Endpoints",
          bullets: [
            { label: "GET /api/v1/public/connect", text: "1-call bootstrap: store, branding, hero, shipping, payment, categories, collections & products." },
            { label: "GET /api/v1/public/connect/products", text: "All active products with variants, stock, sizes, colors & ratings." },
            { label: "GET /api/v1/public/connect/products/:skuOrSlug", text: "Full PDP payload + metafields + approved reviews + 4 relatedProducts." },
            { label: `GET /api/v1/public/store/${safeKey}/search`, text: "Faceted search (q, sizes, colors, minPrice, maxPrice, inStock, onSale, sort)." },
            { label: `GET /api/v1/public/store/${safeKey}/collections`, text: "Manual & smart collections with sorted product lists." },
          ],
        },
        {
          id: "product-schema",
          title: "Product Payload Fields",
          table: {
            headers: ["Field", "Type", "Description"],
            rows: [
              ["id, title, slug, sku", "string", "Identifiers and display title"],
              ["price, compareAtPrice", "number", `Major units (e.g. 4500 ${currency}) ready for display`],
              ["priceMinor, basePriceMinor", "number", "Minor units in paisa/cents (e.g. 450000)"],
              ["onSale, discountPercent", "boolean, number", "Active sale flag and % discount"],
              ["primaryImage, images[]", "string, string[]", "Resolved absolute gallery URLs"],
              ["sizes[], colors[], colorHexMap", "array, map", "Option lists + hex codes for swatches"],
              ["colorImages", "Record<string, string[]>", "Color-specific photo galleries"],
              ["variants[]", "array", "id, sku, size, color, price, availableStock, inStock"],
              ["metafields, reviews, relatedProducts", "object, array", "Included on single-product PDP endpoint"],
            ],
          },
        },
      ],
    },

    // 7. CART, CHECKOUT & TRACKING
    {
      id: "checkout-orders",
      group: "Storefront APIs",
      title: "Cart, Checkout & Tracking",
      eyebrow: "Transactions & RMA",
      lead: "Server-side cart pricing, atomic stock-locked checkout, live tracking, and self-service returns.",
      sections: [
        {
          id: "checkout-endpoints",
          title: "Transactional Endpoints",
          bullets: [
            { label: `POST /api/v1/public/store/${safeKey}/cart/preview`, text: "Computes subtotal, automatic promos, coupon, shipping & gift cards (no stock lock)." },
            { label: "POST /api/v1/public/connect/validate-coupon", text: "Validates { code, subtotalMinor }." },
            { label: "POST /api/v1/public/connect/checkout", text: "Places a COD / Bank Transfer / Online order, reserves stock & triggers COD Shield. Online orders return a payment.payUrl." },
            { label: "GET /api/v1/public/connect/track/:orderRef", text: "Live order status, courier AWB & scan timeline (PII masked)." },
            { label: "POST /api/v1/public/returns/lookup & /request", text: "Customer self-service RMA return/exchange portal." },
          ],
          codeTabs: [
            {
              label: "Checkout Payload",
              code: `await commerce.checkout({
  items: [{ sku: "${safeSku}", size: "M", color: "Black", quantity: 1 }],
  customerName: "Ayesha Khan",
  customerPhone: "+923001234567",
  city: "Lahore",
  addressLine1: "House 14, Street 6, Gulberg III",
  paymentMethod: "cod", // "cod" | "bank_transfer" | "online"
  shippingRateId: "rate_id_from_shipping_rates", // optional, defaults to the cheapest
  couponCode: "WELCOME10",
  idempotencyKey: crypto.randomUUID(),
  utm: { source: "meta", campaign: "launch", fbclid: "..." },
});`,
            },
          ],
        },
      ],
    },

    // 7b. SHIPPING RATES
    {
      id: "shipping-rates",
      group: "Storefront APIs",
      title: "Shipping Rates",
      eyebrow: "Zones & Delivery Fees",
      lead: "Show the right delivery fee for the shopper's city before they pay — set up once in Settings → Shipping Zones & Rates.",
      sections: [
        {
          id: "rates-endpoint",
          title: "Quote rates for an address",
          endpoint: { method: "POST", path: `/api/v1/public/store/${safeKey}/shipping-rates` },
          paragraphs: [
            "The most specific zone wins: city → country → rest of world. With no zones the store's flat fee is used (source: \"flat\"). If deliverable is false, hide checkout for that address.",
          ],
          codeTabs: [
            {
              label: "Request",
              code: `const quote = await commerce.shippingRates({
  city: "Karachi",
  countryCode: "PK",
  subtotalMinor: 450000, // cart subtotal in minor units
  weightGrams: 800,
});
// quote.options → [{ id, name, priceMinor, isFree, etaLabel, codAvailable }]
// send the chosen option's id as shippingRateId at checkout`,
            },
            {
              label: "Response",
              code: `{
  "success": true,
  "currencyCode": "${currency}",
  "source": "zones",
  "deliverable": true,
  "zone": { "id": "…", "name": "Karachi" },
  "options": [
    { "id": "…", "name": "Same city", "priceMinor": 15000, "isFree": false, "etaLabel": "1–2 days", "codAvailable": true }
  ]
}`,
            },
          ],
          callout: {
            tone: "info",
            text: "If a rate has codAvailable: false, checkout with paymentMethod \"cod\" is rejected — offer online payment instead.",
          },
        },
      ],
    },

    // 7c. CUSTOMER ACCOUNTS
    {
      id: "customer-accounts",
      group: "Storefront APIs",
      title: "Customer Accounts",
      eyebrow: "Login, Orders & Addresses",
      lead: "Shoppers sign up per store, see their orders, and save addresses. Sessions are a token you send in X-Customer-Token.",
      sections: [
        {
          id: "account-endpoints",
          title: "Endpoints",
          bullets: [
            { label: `POST /public/store/${safeKey}/account/register`, text: "{ email, password, fullName, phone? } → { token, expiresAt, account }." },
            { label: "POST …/account/login", text: "{ email, password } → { token, expiresAt, account }. Rate limited." },
            { label: "GET …/account/me", text: "Profile + saved addresses." },
            { label: "GET …/account/orders", text: "The shopper's orders with items, status and tracking number." },
            { label: "POST …/account/profile · /password · /addresses", text: "Update profile, change password (signs out other devices), save up to 10 addresses." },
            { label: "POST …/account/logout", text: "Revokes the current token." },
          ],
          codeTabs: [
            {
              label: "Login + orders",
              code: `const { token } = await commerce.account.login({ email, password });
localStorage.setItem("customer-token", token); // valid 30 days

const { orders } = await commerce.account.orders(token);

// Link new orders to the account:
await commerce.checkout(payload, token);`,
            },
          ],
          callout: {
            tone: "tip",
            text: "All account routes take the same store key as the rest of the API (cos_sfk_… key, store slug or verified domain).",
          },
        },
      ],
    },

    // 7d. ONLINE PAYMENTS
    {
      id: "online-payments",
      group: "Storefront APIs",
      title: "Online Payments",
      eyebrow: "Stripe · JazzCash · Easypaisa · Safepay · PayFast",
      lead: "The store owner connects their own gateway in Settings → Online Payments. Your frontend only redirects — no card data ever touches your code.",
      sections: [
        {
          id: "payment-flow",
          title: "How it works",
          steps: [
            { title: "Check what is enabled", desc: "Bootstrap returns store.payment.enabledMethods (\"online\" when a gateway is live) and store.payment.online[] with each gateway's label." },
            { title: "Place the order with paymentMethod \"online\"", desc: "Optionally pick paymentProvider (stripe, jazzcash, easypaisa, safepay, payfast). The order is created unpaid." },
            { title: "Send the shopper to payment.payUrl + \"?start=1\"", desc: "Our hosted page forwards them to the gateway and back. They land on a result page with a Try again button." },
            { title: "We verify and notify", desc: "The order turns paid only after a signed gateway response or a server-side lookup. The merchant gets a live dashboard alert + email." },
          ],
          codeTabs: [
            {
              label: "Checkout → pay",
              code: `const res = await commerce.checkout({
  ...payload,
  paymentMethod: "online",
  paymentProvider: "jazzcash", // optional
});

if (res.payment?.payUrl) {
  window.location.href = res.payment.payUrl + "?start=1";
} else {
  router.push(res.order.trackingUrl); // COD / bank transfer
}`,
            },
            {
              label: "Payment status",
              code: `GET ${safeBase}/api/v1/public/payments/:paymentId
→ { payment: { status: "pending" | "paid" | "failed", amountMinor, providerLabel, testMode },
    order: { orderNumber, paymentStatus, trackingUrl } }`,
            },
          ],
          callout: {
            tone: "warning",
            text: "Never mark an order paid from your frontend. A gateway \"success\" redirect alone is not proof — the platform confirms it server-side.",
          },
        },
      ],
    },

    // 8. SERVER API & WEBHOOKS
    {
      id: "webhooks-events",
      group: "Server & Reference",
      title: "Server API & Webhooks",
      eyebrow: "ERP & Events",
      lead: "Automate back-office ERP syncs with cos_live_... keys and HMAC-signed webhooks.",
      sections: [
        {
          id: "server-and-webhooks",
          title: "Private Server Endpoints & Webhook Verification",
          callout: {
            tone: "warning",
            text: "Never expose cos_live_... keys in browser JS. Use them strictly on backend servers.",
          },
          codeTabs: [
            {
              label: "Server API (cURL)",
              code: `curl "${safeBase}/api/v1/orders?page=1&limit=50" \\
  -H "Authorization: Bearer cos_live_YOUR_SECRET_KEY" \\
  -H "X-Store-Id: ${storeId}"`,
            },
            {
              label: "Webhook HMAC (Next.js)",
              code: `import { createHmac, timingSafeEqual } from "node:crypto";

export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-commerceos-signature") || "";
  const expected = "sha256=" + createHmac("sha256", process.env.COMMERCEOS_WEBHOOK_SECRET!).update(raw).digest("hex");

  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }
  const event = JSON.parse(raw); // onOrderCreated | onOrderDelivered | onOrderCancelled
  return Response.json({ ok: true });
}`,
            },
          ],
          table: {
            headers: ["HTTP Status", "Meaning", "Action"],
            rows: [
              ["200 / 201", "Success", "Process JSON response"],
              ["400", "Validation Error", "Show error.message to user"],
              ["401 / 403", "Auth Error", "Check cos_sfk_ / cos_live_ key & scopes"],
              ["409", "Out of Stock", "Refresh inventory and notify shopper"],
              ["429", "Rate Limited", "Back off and retry"],
            ],
          },
        },
      ],
    },
  ];
}
