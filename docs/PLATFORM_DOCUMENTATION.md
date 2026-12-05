# CommerceOS — Official Platform & Developer Documentation

Welcome to the official technical documentation for **CommerceOS** — an independent, multi-tenant, multi-store, multi-currency **Headless E-Commerce & ERP Platform**.

> **Interactive Web Documentation:** When running the web app (`npm run dev:web`), open **`http://localhost:3000/docs`** (or click **Documentation** in the Admin Sidebar) for an interactive Stripe/Vercel-style documentation portal with instant search, multi-language code tabs, live API testing, and auto-injected workspace keys.

---

## Table of Contents

1. [Introduction & Architecture](#1-introduction--architecture)
2. [System Requirements & Installation](#2-system-requirements--installation)
3. [Environment Configuration (`.env`)](#3-environment-configuration-env)
4. [Authentication, Keys & Security Model](#4-authentication-keys--security-model)
5. [1-Key Headless Storefront Quickstart](#5-1-key-headless-storefront-quickstart)
6. [Storefront Core APIs (Bootstrap, Products, Search, Collections)](#6-storefront-core-apis)
7. [Cart Preview, Discounts, Gift Cards & Checkout](#7-cart-preview-discounts-gift-cards--checkout)
8. [Reviews, Metafields, CMS Pages, Blog & SEO](#8-reviews-metafields-cms-pages-blog--seo)
9. [Order Tracking & Self-Service Returns (RMA)](#9-order-tracking--self-service-returns-rma)
10. [Server-to-Server Admin API (`cos_live_...`)](#10-server-to-server-admin-api-cos_live_)
11. [Webhooks & HMAC Signature Verification](#11-webhooks--hmac-signature-verification)
12. [Error Codes, Rate Limits & Production Go-Live Checklist](#12-error-codes-rate-limits--production-go-live-checklist)

---

## 1. Introduction & Architecture

CommerceOS combines a full-featured **Retail & D2C Operations ERP** with a high-speed **Headless Storefront API** inside a single TypeScript monorepo:

| Workspace | Stack | Responsibility |
| :--- | :--- | :--- |
| **`apps/web`** | Next.js 15 / React 19 | Multi-workspace Admin Dashboard, Interactive `/docs` Portal, Customer `/track`, `/returns`, `/pay/[token]` portals, Universal `/sdk/commerceos.js`, and same-origin `/api/v1/*` proxy |
| **`apps/api`** | NestJS 11 + Fastify 5 + Drizzle ORM | High-throughput REST API, PostgreSQL 17 `FORCE ROW LEVEL SECURITY`, AES-256-GCM credential encryption, Jev COD Risk Shield, SSE real-time streams |
| **`apps/worker`** | BullMQ + Valkey/Redis | Scheduled PostEx/courier tracking sweeps, outbound signed webhooks (SSRF-protected), transactional emails, commerce sync |
| **`packages/shared`** | TypeScript | Canonical RBAC permissions, minor-unit money math, order state machine, courier & commerce adapter contracts |

### Key Design Principles
- **Strict Tenant Isolation:** All 60+ tenant tables enforce PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` scoped per transaction via `DatabaseService.withTenant(workspaceId, ..., storeId)`.
- **Dual Money Representation:** Every API returns **major units** (`price: 4500`) for immediate UI display alongside **integer minor units** (`priceMinor: 450000`) for exact floating-point-free calculations.
- **Server-Authoritative Checkout:** Storefront checkouts submit only `variantId`/`sku`/`slug` + `quantity`. Prices, promotions, coupons, gift cards, and shipping are always computed server-side inside an ACID transaction with `SELECT ... FOR UPDATE` inventory locks.

---

## 2. System Requirements & Installation

### Prerequisites
- **Node.js** `>= 20.0.0` (LTS) & `npm`
- **PostgreSQL** `15+` (`17` recommended)
- **Valkey / Redis** `7+` *(optional in local dev — API falls back gracefully to in-memory rate limits & EventEmitter SSE)*
- **Docker Compose** *(optional, for 1-command local Postgres + Valkey)*

### Local Setup (macOS / Linux / Windows)

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Start PostgreSQL 17 & Valkey locally via Docker (optional if using Neon / Cloud Redis)
docker compose -f docker-compose.dev.yml up -d

# 3. Install dependencies across all monorepo workspaces
npm install

# 4. Build shared package, run SQL migrations & seed demo workspace
npm run build:shared
npm run db:migrate:status
npm run db:migrate
npm run db:seed

# 5. Start API (:4000), Worker, and Web Dashboard (:3000)
npm run dev:api
npm run dev:worker
npm run dev:web
```

- **Admin Dashboard & Landing Page:** `http://localhost:3000`
- **Interactive Developer Documentation:** `http://localhost:3000/docs`
- **Direct Fastify API Health Check:** `http://localhost:4000/api/v1/health`

---

## 3. Environment Configuration (`.env`)

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`postgresql://user:pass@host:5432/commerceos`) |
| `AUTH_SECRET` | Yes | 64-char random hex secret (`openssl rand -hex 32`) for session signing |
| `ENCRYPTION_MASTER_KEY` | Yes | 64-char random hex key (`openssl rand -hex 32`) for AES-256-GCM envelope encryption |
| `API_PORT` | No | Fastify API port (default `4000`) |
| `API_INTERNAL_URL` | Yes | Internal URL used by Next.js `/api/v1/*` proxy (default `http://127.0.0.1:4000`) |
| `APP_BASE_URL` | Yes | Public canonical origin (e.g. `https://admin.yourbrand.com`) — used to resolve absolute image & feed URLs |
| `CORS_ALLOWED_ORIGINS` | Yes | Comma-separated origins for cookie-authenticated admin routes (`/api/v1/public/*` automatically allows `*`) |
| `REDIS_URL` | Recommended | Valkey/Redis connection string (`redis://127.0.0.1:6379`) |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL` | Optional | Cloudflare R2 object storage for product media uploads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | Transactional order & password-reset emails |

---

## 4. Authentication, Keys & Security Model

| Credential | Prefix | Safe in Browser? | Header | Purpose |
| :--- | :---: | :---: | :--- | :--- |
| **Publishable Storefront Key** | `cos_sfk_...` | **Yes** (`Origin: *` CORS) | `X-Storefront-Key: cos_sfk_...` | Connects external storefronts to catalog, search, collections, cart preview, checkout & tracking |
| **Scoped Server API Key** | `cos_live_...` | **No (Backend Only)** | `Authorization: Bearer cos_live_...` | Least-privilege server-to-server ERP access (`/api/v1/orders`, `/api/v1/catalog`, `/api/v1/inventory`) |
| **Session Cookie** | `commerce_os_session` | Browser (`HttpOnly`) | Cookie + CSRF Origin check | Admin Dashboard interactive user sessions with TOTP 2FA |

---

## 5. 1-Key Headless Storefront Quickstart

1. Open **Admin → Settings → Storefront Hub** and copy your **Publishable Storefront Key (`cos_sfk_...`)**.
2. Add two variables to your storefront `.env.local`:
   ```env
   NEXT_PUBLIC_COMMERCE_API_URL=http://localhost:3000
   NEXT_PUBLIC_STOREFRONT_KEY=cos_sfk_YOUR_KEY_HERE
   ```
3. Fetch your entire storefront state in a single call:
   ```ts
   const res = await fetch(`${process.env.NEXT_PUBLIC_COMMERCE_API_URL}/api/v1/public/connect`, {
     headers: { "X-Storefront-Key": process.env.NEXT_PUBLIC_STOREFRONT_KEY! },
   });
   const { store, categories, collections, products, pages, activePromotions } = await res.json();
   ```

*(For the complete copy-paste `src/lib/commerce.ts` SDK client and React component examples, see [`STOREFRONT_CONNECTION_GUIDE.md`](./STOREFRONT_CONNECTION_GUIDE.md).)*

---

## 6. Storefront Core APIs

- **`GET /api/v1/public/connect`** *(or `GET /api/v1/public/store/:key/bootstrap`)*
  Returns `store` (branding, logoUrl, hero, announcements, shipping, payment COD & bank transfer details, checkoutConfig, social, SEO, trackingPixels), `categories`, `collections`, `products`, `pages`, `activePromotions`, and `endpoints`.
- **`GET /api/v1/public/connect/products`** *(or `GET /api/v1/public/store/:key/catalog`)*
  Returns all active products with `price`, `compareAtPrice`, `onSale`, `discountPercent`, `primaryImage`, `images[]`, `colorImages`, `sizes[]`, `colors[]`, `colorHexMap`, `variants[]`, `availableStock`, `inStock`, and `rating`.
- **`GET /api/v1/public/connect/products/:skuOrSlug`**
  Resolves by product `slug`, `skuPrefix`, variant `sku`, or `UUID`. Includes all product fields plus `metafields` (`{ labels, product, variants }`), `reviews` (`{ summary, items }`), and `relatedProducts` (up to 4 items).
- **`GET /api/v1/public/store/:key/search`**
  Query params: `q`, `category`, `collection`, `sizes`, `colors`, `brands`, `tags`, `minPrice`, `maxPrice` (major units), `inStock=1`, `onSale=1`, `sort` (`relevance` | `newest` | `best_selling` | `price_asc` | `price_desc` | `rating`), `page`, `pageSize`. Returns `products[]` + `facets` counts.
- **`GET /api/v1/public/store/:key/collections`** & **`/collections/:handle`**
  Lists manual and smart rule-based collections and their ordered products.

---

## 7. Cart Preview, Discounts, Gift Cards & Checkout

- **`POST /api/v1/public/store/:key/cart/preview`** — Computes exact `subtotalMinor`, `automaticDiscounts`, `coupon`, `shippingMinor`, `giftCardAppliedMinor`, and `amountDueMinor` without locking stock.
- **`POST /api/v1/public/connect/validate-coupon`** — Validates `{ code, subtotalMinor }`.
- **`POST /api/v1/public/store/:key/gift-cards/balance`** — Checks remaining balance on `{ code }`.
- **`POST /api/v1/public/connect/checkout`** — Places an order atomically (`paymentMethod`: `"cod"` | `"bank_transfer"` | `"card"`), locks warehouse stock, runs Jev COD Risk Shield, sends confirmation email/WhatsApp, and records `utm` campaign attribution.

---

## 8. Reviews, Metafields, CMS Pages, Blog & SEO

- **Reviews:** `GET /api/v1/public/store/:key/products/:productId/reviews`, `GET .../reviews/summary`, `POST .../reviews` (auto-marks `isVerifiedPurchase: true` when `orderNumber` or `phone` matches a real order), `POST .../reviews/:id/helpful`.
- **Metafields:** `GET /api/v1/public/store/:key/metafields/product/:productId`.
- **CMS & Blog:** `GET /api/v1/public/store/:key/pages/:handle`, `GET .../blog`, `GET .../blog/:handle`.
- **SEO & Feeds:** `GET .../seo`, `GET .../sitemap.xml`, `GET .../robots.txt`, `GET .../redirect?path=...`, and scheduled ad feeds `/feeds/google.xml`, `/feeds/meta.csv`, `/feeds/tiktok.csv`.

---

## 9. Order Tracking & Self-Service Returns (RMA)

- **Track Order:** `GET /api/v1/public/connect/track/:orderRef` — Returns masked customer info, order & payment status, courier provider, AWB number, and scan event timeline.
- **Returns Lookup & Submit:** `POST /api/v1/public/returns/lookup` (`{ orderNumber, contact }`) and `POST /api/v1/public/returns/request`.

---

## 10. Server-to-Server Admin API (`cos_live_...`)

Generate a key in **Admin → Settings → Scoped API Keys** and call private endpoints from your backend server:

```bash
curl -X GET "https://admin.yourbrand.com/api/v1/orders?page=1&limit=25" \
  -H "Authorization: Bearer cos_live_YOUR_SECRET_KEY" \
  -H "X-Store-Id: YOUR_STORE_UUID"
```

---

## 11. Webhooks & HMAC Signature Verification

Outbound webhooks configured in **Admin → Apps & Plugins** include `X-CommerceOS-Event`, `X-CommerceOS-Delivery-Id`, and `X-CommerceOS-Signature: sha256=<hex_hmac>`. Verify signatures using `crypto.timingSafeEqual` against the raw request body before processing events.

---

## 12. Error Codes, Rate Limits & Production Go-Live Checklist

- **`400 Bad Request`**: Invalid input schema, expired coupon, or inactive variant.
- **`401 Unauthorized` / `403 Forbidden`**: Missing/invalid `cos_live_...` key or insufficient RBAC scope.
- **`404 Not Found`**: Invalid/rotated `cos_sfk_...` key, paused store, or draft product.
- **`409 Conflict`**: Insufficient available stock during atomic checkout lock.
- **`429 Too Many Requests`**: Per-IP rate limit hit on public preview/balance endpoints.

### Pre-Launch Production Commands
```bash
npm run db:provision-role -- --dry-run
npm run db:migrate:check
npm run ops:check-env -- --env-file=.env --check-db
npm run build
npm test
```
