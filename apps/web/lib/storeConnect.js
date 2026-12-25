/**
 * Everything a merchant pastes into their own website or into an AI coding tool to connect it to their store.
 * Used by Settings → Connect Your Website and by the "Build with AI" docs chapter, so both always say the same.
 *
 * Only the publishable storefront key (cos_sfk_…) ever goes in here, never a secret cos_live_ key.
 * When a public endpoint changes, update API_REFERENCE and buildSdkSource; tests/store-connect.test.mjs guards the basics.
 */

export const KEY_PLACEHOLDER = "cos_sfk_YOUR_STOREFRONT_KEY";

export const AI_TOOLS = [
  {
    id: "claude",
    label: "Claude Code",
    docsUrl: "https://code.claude.com/docs/en/quickstart",
    rulesFile: "CLAUDE.md",
    steps: ["Open a terminal in your website's folder", "Type claude and press Enter", "Paste the prompt"],
  },
  {
    id: "codex",
    label: "Codex",
    docsUrl: "https://developers.openai.com/codex/cli/",
    rulesFile: "AGENTS.md",
    steps: ["Open a terminal in your website's folder", "Type codex and press Enter", "Paste the prompt"],
  },
  {
    id: "gemini",
    label: "Gemini",
    docsUrl: "https://antigravity.google/docs",
    rulesFile: "GEMINI.md",
    steps: [
      "Open a terminal in your website's folder",
      "Type agy (Antigravity) or gemini (Gemini CLI) and press Enter",
      "Paste the prompt",
    ],
  },
  {
    id: "cursor",
    label: "Cursor",
    docsUrl: "https://cursor.com/docs",
    rulesFile: ".cursor/rules/store-api.mdc",
    steps: ["Open your website's folder in Cursor", "Open the Agent chat", "Paste the prompt"],
  },
  {
    id: "other",
    label: "Other AI",
    docsUrl: "",
    rulesFile: "",
    steps: ["Open your AI website builder or chat", "Start a new project or conversation", "Paste the prompt"],
  },
];

export const BUILD_GOALS = [
  { id: "new", label: "New online store", hint: "A complete store, from home page to checkout" },
  { id: "existing", label: "My existing website", hint: "Your design stays the same, only the data becomes live" },
  { id: "landing", label: "One-product page", hint: "A landing page with an order form" },
];

/** Merchant-written text goes inside a prompt: keep it on one line and short. */
const oneLine = (value, max = 80) => String(value ?? "").replace(/[\s`]+/g, " ").trim().slice(0, max);

const cleanBase = (baseUrl) => String(baseUrl || "http://localhost:3000").replace(/\/+$/, "");

export function productSku(product) {
  return product?.variants?.[0]?.sku || product?.skuPrefix || product?.slug || product?.id || "";
}

export function buildEnvFile({ baseUrl, storefrontKey } = {}) {
  return `NEXT_PUBLIC_COMMERCE_API_URL=${cleanBase(baseUrl)}
NEXT_PUBLIC_STOREFRONT_KEY=${storefrontKey || KEY_PLACEHOLDER}`;
}

/** The ready-made API client. Same file in the docs and in every prompt, so an AI never has to guess an endpoint. */
export function buildSdkSource() {
  return `const BASE = (process.env.NEXT_PUBLIC_COMMERCE_API_URL || "").replace(/\\/+$/, "");
const KEY = process.env.NEXT_PUBLIC_STOREFRONT_KEY || "";
const store = \`/api/v1/public/store/\${encodeURIComponent(KEY)}\`;
const connect = "/api/v1/public/connect";

async function call(path: string, options: { body?: unknown; token?: string } = {}) {
  const res = await fetch(BASE + path, {
    method: options.body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Storefront-Key": KEY,
      ...(options.token ? { "X-Customer-Token": options.token } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await res.json().catch(() => ({}));
  // Failed calls answer { success: false, error: "message that is safe to show the shopper" }.
  if (!res.ok) {
    const message = typeof data?.error === "string" ? data.error : "Something went wrong. Please try again.";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return data;
}

/** Amounts ending in "Minor" are hundredths in every currency: 450000 → 4,500. */
export const formatMoney = (minor: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(minor / 100);

export const commerce = {
  getBootstrap: () => call(connect),
  getProducts: () => call(\`\${connect}/products\`),
  getProduct: (slugOrSku: string) => call(\`\${connect}/products/\${encodeURIComponent(slugOrSku)}\`),
  search: (query: Record<string, string>) => call(\`\${store}/search?\${new URLSearchParams(query)}\`),
  getCollections: () => call(\`\${store}/collections\`),
  getCollection: (handle: string, page = 1) => call(\`\${store}/collections/\${encodeURIComponent(handle)}?page=\${page}\`),
  getPage: (handle: string) => call(\`\${store}/pages/\${encodeURIComponent(handle)}\`),
  previewCart: (body: {
    items: { variantId?: string; productId?: string; quantity: number }[];
    couponCode?: string;
    giftCardCodes?: string[];
    city?: string;
    shippingMinor?: number;
  }) => call(\`\${store}/cart/preview\`, { body }),
  shippingRates: (body: { city: string; countryCode?: string; subtotalMinor: number; weightGrams?: number }) =>
    call(\`\${store}/shipping-rates\`, { body }),
  // Pass the signed-in customer's token so the order shows up in their account.
  checkout: (body: Record<string, unknown>, token?: string) => call(\`\${connect}/checkout\`, { body, token }),
  trackOrder: (orderNumber: string) => call(\`\${connect}/track/\${encodeURIComponent(orderNumber)}\`),
  submitReview: (body: { productId: string; rating: number; title?: string; body: string; authorName: string }) =>
    call(\`\${store}/reviews\`, { body }),
  account: {
    register: (body: { email: string; password: string; fullName: string; phone?: string }) =>
      call(\`\${store}/account/register\`, { body }),
    login: (body: { email: string; password: string }) => call(\`\${store}/account/login\`, { body }),
    forgotPassword: (body: { email: string }) => call(\`\${store}/account/forgot-password\`, { body }),
    resetPassword: (body: { token: string; password: string }) => call(\`\${store}/account/reset-password\`, { body }),
    verifyEmail: (body: { token: string }) => call(\`\${store}/account/verify-email\`, { body }),
    me: (token: string) => call(\`\${store}/account/me\`, { token }),
    orders: (token: string) => call(\`\${store}/account/orders\`, { token }),
    logout: (token: string) => call(\`\${store}/account/logout\`, { body: {}, token }),
  },
};`;
}

const API_REFERENCE = `### Responses
- \`getBootstrap()\` → \`{ store, categories, collections, products, pages, activePromotions }\`
  - \`store\`: \`name\`, \`logoUrl\`, \`currencyCode\`, \`countryCode\`, \`supportPhone\`, \`supportEmail\`, \`branding { brandName, tagline, accentColor, faviconUrl }\`, \`shipping { standardShippingMinor, freeShippingThresholdMinor, estimatedDeliveryWindow }\`, \`payment { enabledMethods, online[{ provider, label, testMode }], cod { heading, instructions }, bankTransfer { bankName, bankTitle, accountNumber, iban, instructions } }\`
- \`getProducts()\` → \`{ store, categories, collections, products }\`
- Product: \`id, title, slug, sku, description, price, priceMinor, compareAtPrice, compareAtMinor, currencyCode, onSale, discountPercent, primaryImage, images[], colorImages { color: [urls] }, sizes[], colors[], colorHexMap { color: hex }, categoryId, collectionHandles[], inStock, availableStock, rating { average, count }, seoTitle, seoDescription, variants[]\`
- Variant: \`id, sku, title, options, size, color, price, priceMinor, compareAtPrice, imageUrl, weightGrams, availableStock, inStock\`
- \`getProduct()\` → \`{ store, product }\`; this product also has \`reviews { summary { count, average }, items[] }\`, \`metafields\` and \`relatedProducts[]\`
- \`search()\` and \`getCollection()\` return shorter products: \`id, title, slug, priceMinor, imageUrl\`. Search also returns \`total, page, totalPages, facets\`. Search parameters: \`q, sizes, colors, brands, tags\` (comma separated), \`minPrice, maxPrice\` (whole currency units), \`category, collection\` (ids), \`inStock=1, onSale=1, sort\` (\`newest\`, \`price_asc\`, \`price_desc\`, \`best_selling\`), \`page, pageSize\`
- \`previewCart()\` → \`{ lines[], subtotalMinor, automaticDiscounts[], discountMinor, coupon { code, valid, message }, shippingMinor, totalMinor, giftCards[], giftCardAppliedMinor, amountDueMinor, codAdvanceMinor }\`. Items need \`variantId\` (or \`productId\` when the product has no variants), not a SKU.
- \`shippingRates()\` → \`{ source, deliverable, options[{ id, name, priceMinor, isFree, etaLabel, codAvailable }] }\`. When \`source\` is \`"flat"\` there are no options: use \`shippingMinor\` from \`previewCart()\`.
- \`checkout()\` → \`{ order { orderNumber, status, paymentStatus, totalMinor, codDueMinor, currencyCode }, payment? { payUrl, error? } }\`
- \`trackOrder()\` → \`{ order { orderNumber, placedAt, orderStatus, paymentStatus, courierProvider, courierTrackingNumber, totalMinor, currencyCode, items[], timeline[{ status, location, description, occurredAt }] } }\`
- \`account.register()\`, \`login()\` and \`resetPassword()\` → \`{ token, expiresAt, account }\`. \`me()\` → \`{ account }\`. \`orders()\` → \`{ orders[] }\`

### Checkout body
- Required: \`items[{ variantId, quantity }]\` (\`sku\` also works here), \`customerName\`, \`customerPhone\`, \`city\`, \`addressLine1\`, \`paymentMethod\`, \`idempotencyKey\`
- Optional: \`customerEmail\`, \`addressLine2\`, \`postalCode\`, \`countryCode\` (2 letters), \`shippingRateId\`, \`couponCode\`, \`giftCardCodes[]\`, \`paymentProvider\`, \`paymentReference\` (bank transfer), \`notes\`, \`landingPageUrl\`, \`utm { source, medium, campaign, content, term, fbclid }\`

### Rules
1. Never calculate or hard-code prices, discounts, delivery fees or stock. Show what the API returns; checkout prices the order again on the server.
2. Only offer payment methods listed in \`store.payment.enabledMethods\` (\`cod\`, \`bank_transfer\`, \`online\`). Hide \`cod\` when the chosen delivery option has \`codAvailable: false\`. When \`deliverable\` is false, tell the shopper you don't deliver there.
3. Make one \`idempotencyKey\` when the checkout page opens and reuse it on every retry, so a double click or a lost connection can't create two orders. Make a new one only after an order succeeds.
4. If the checkout response has \`payment.payUrl\`, send the shopper to \`payment.payUrl + "?start=1"\`, whichever method they chose (a cash on delivery order may need a small advance). If it isn't there, open your own thank-you page. If they chose \`online\` and there is no \`payUrl\`, say that the order was saved but payment could not be opened.
5. Never mark an order as paid yourself. Payment is confirmed on the server.
6. Show the \`error\` text of a failed call next to the form. 409 means an item sold out: refresh the cart. 429 means too many tries: ask the shopper to wait.
7. Product data may be cached for up to 60 seconds. Never cache cart, delivery, checkout, tracking or account calls.
8. The storefront key is publishable and safe in the browser. Never ask for or use a key that starts with \`cos_live_\`.
9. \`description\` and page \`bodyHtml\` can contain HTML: sanitize it before rendering.
10. Photos can be \`null\`: show a neutral placeholder. A photo path that starts with \`/\` belongs to the API address, so put \`NEXT_PUBLIC_COMMERCE_API_URL\` in front of it.`;

/** For websites that already have a design: connecting the API swaps the data, never the look. */
const DESIGN_RULES = `### Design rules
The design is finished. Connecting the API must only change where the data comes from.
1. Don't change layout, section order, colours, fonts, spacing, animations, class names, stylesheets, navigation or routes. Don't restyle, "improve" or rebuild anything, and don't add a UI or CSS library.
2. **Live data** (from the API): product names, photos, prices, sale prices, sizes, colours, stock, ratings, reviews, category and collection lists that link to products, cart, delivery, checkout and order tracking.
3. **Stays hard-coded** (leave it exactly as it is): logo, menu, hero and banner text and photos, slogans, about, features, FAQ, brand story, policies, contact details, footer and every other section that isn't store data. Don't replace these with \`store\`, \`branding\` or \`pages\` values, even though the API returns them. Exception: a delivery fee, free-delivery limit, discount or payment method written in such a text must match the API. List any that don't and ask me.
4. Keep each component's markup and classes and change only the values inside. Convert the API's fields to the props the component already takes in one small mapping file, not in the components.
5. Keep the number of items each section shows now: a row of 4 cards shows 4 live products. If fewer come back, show those and don't fill up with samples.
6. Live photos go in the same box, with the same size, ratio and crop as now. Long names must not break a card: cut them off the way the design already does, or with an ellipsis.
7. If the API returns something the design has no place for, leave it out. If the design shows something the API doesn't have, leave it as it is and tell me.
8. Loading, empty and error states keep the section's size and use the existing styles, so nothing jumps. If the API fails, never show the old sample products or prices.
9. If something new is really needed (a cart, a delivery choice, an error text, a tracking page), ask me first and build it from the website's own components and styles.`;

const GOAL_TASKS = {
  new: `Build a complete, production-ready online store in this folder.

If this folder already has a designed website, stop and tell me before you change anything: I should use the "My existing website" prompt, which keeps the design.

Stack: if the folder already has a project, use its stack. If it is empty, use Next.js (App Router), TypeScript and Tailwind CSS.

Pages:
1. Home: hero, collections, featured products
2. Collection and search pages with filters, sorting and paging
3. Product page: gallery that follows the chosen colour, size and colour choice, live stock, reviews, related products
4. Cart: quantities, coupon code, totals from \`previewCart()\`; keep only variant ids and quantities in the browser
5. Checkout: contact, address, delivery options, payment method, order summary
6. Thank-you page with the order number and a tracking link
7. \`/track/[orderNumber]\`: status and courier timeline
8. \`/account\`: sign up, sign in, orders, forgot password, plus \`/account/reset?token=\` and \`/account/verify?token=\`, which the store's emails link to
9. Content pages from \`pages\` in \`getBootstrap()\`

Use the store's own name, logo and accent colour from \`getBootstrap()\`.`,
  existing: `Connect the website in this folder to my store. It must look exactly the same afterwards: same design, routes and framework, with live data in the places that show store data.

1. Look at every page and section and sort them into "live data" and "stays hard-coded", following the design rules below.
2. Before you change files, take screenshots of every page at phone and desktop width if you can. Then show me a short table: section, what is there now, live or hard-coded, and which API call fills it. Wait for my OK.
3. In the live sections, replace the sample values with API data inside the existing components. Don't touch the hard-coded sections.
4. Connect the existing cart and order form to \`previewCart()\`, \`shippingRates()\` and \`checkout()\`. If there is no cart, order form or order tracking page, ask me whether to add one.
5. Remove only the sample product data that nothing uses any more.
6. Compare every page with how it looked before, at phone and desktop width. Fix every difference that isn't live data. Check the diff too: stylesheets and hard-coded sections should have no changes, except for additions I approved.

${DESIGN_RULES}`,
};

function landingTask(product) {
  const sku = productSku(product) || "PRODUCT-SKU";
  return `Build a fast, mobile-first landing page that sells one product: ${oneLine(product?.title) || "my product"} (\`getProduct("${oneLine(sku, 120)}")\`).

If this folder already has a project, add the page to it in the same style and leave its other pages, shared components and global styles as they are. If it is empty, use Next.js (App Router), TypeScript and Tailwind CSS.

1. Above the fold: photos, title, price, sale price if \`onSale\`, and an "Order now" button
2. Benefits and description, taken only from the product data
3. Reviews from \`product.reviews\`; hide the section when there are none
4. Order form: size and colour if the product has them, quantity, name, phone, city, address, delivery option, payment method, live total from \`previewCart()\`
5. Sticky "Order now" button on mobile
6. Thank-you screen with the order number
7. Send \`landingPageUrl\` and the \`utm_*\` and \`fbclid\` values from the address with the order, so ad results can be measured`;
}

const NEW_QUALITY = `- Works from 360px wide screens up, with loading, empty and error states for every API call.
- Accessible: labelled fields, keyboard support, visible focus, alt text on photos.
- Fast: responsive images, lazy loading below the fold, no unneeded packages.
- Real titles and descriptions from \`seoTitle\` and \`seoDescription\`, plus product structured data.`;

/** Only what can be done without changing how the website looks. */
const EXISTING_QUALITY = `- The design rules come first. If anything else in this prompt would change how the website looks, follow the design rules.
- Every API call has a loading, empty and error state in the existing style.
- Live photos have alt text and load lazily below the fold. No unneeded packages.
- Product pages get their title and description from \`seoTitle\` and \`seoDescription\`, plus product structured data. Leave the titles of the other pages as they are.`;

/** How each tool should plan its work and where it keeps the API reference for later sessions. */
function toolInstructions(tool, goalId) {
  const parts = `"API client" path, ${goalId === "existing" ? '"Design rules", ' : ""}"Responses", "Checkout body" and "Rules"`;
  if (!tool.rulesFile) {
    return `- Reply with complete files and their paths, never fragments with "rest of the code here".
- If your platform manages environment variables itself, tell me where to add the two values.`;
  }
  const save =
    tool.id === "cursor"
      ? `Save the ${parts} from this prompt to \`${tool.rulesFile}\`, starting with this frontmatter:
  \`\`\`
  ---
  description: Store API used by this website
  alwaysApply: true
  ---
  \`\`\``
      : `Save the ${parts} from this prompt under a "Store API" heading in \`${tool.rulesFile}\` at the project root. If the file exists, add to it and keep what is there.`;
  return `- Read the project first, then show me a short plan before you edit.
- ${save} Later sessions will then know the API without this prompt.
- Work in small steps and run the project's type check, lint and build after each one. Fix what you broke before going on.`;
}

/**
 * The full prompt for one AI tool. Self-contained: the merchant copies it once and pastes it.
 */
export function buildConnectPrompt({
  toolId = "claude",
  goalId = "new",
  baseUrl,
  storefrontKey,
  storeName,
  currency,
  products = [],
  product = null,
  notes = "",
} = {}) {
  const tool = AI_TOOLS.find((t) => t.id === toolId) || AI_TOOLS[0];
  const task = goalId === "landing" ? landingTask(product || products[0]) : GOAL_TASKS[goalId] || GOAL_TASKS.new;
  const name = oneLine(storeName) || "my store";
  const extra = String(notes || "").trim().slice(0, 1500);
  const samples = products
    .slice(0, 5)
    .map((p) => `- ${oneLine(p.title)} (slug \`${oneLine(p.slug || p.id, 160)}\`)`)
    .join("\n");

  return `# Connect this website to my online store

You are a senior frontend engineer. My store "${name}" runs on MadeMinds, which already handles products, stock, prices, orders, payments and delivery through an API. You build only the website that uses it. Do not create a database, an admin panel or a backend of your own.

## Task
${task}
${extra ? `\n### My notes\n${extra}\n` : ""}
## How to work
${toolInstructions(tool, goalId)}

## Connection
Put these in \`.env.local\` (or this framework's env file) and make sure that file is in \`.gitignore\`:
\`\`\`
${buildEnvFile({ baseUrl, storefrontKey })}
\`\`\`
If the framework uses another prefix, rename both variables and read them its way (Vite: \`VITE_\` and \`import.meta.env\`).
${currency ? `\nStore currency: ${oneLine(currency, 8)}\n` : ""}${samples ? `\nSome live products to test with (load the full list from the API, don't copy this):\n${samples}\n` : ""}
## API client
Create this file as \`lib/commerce.ts\` (or \`src/lib/commerce.ts\`). Use it for every call and don't invent other endpoints. Turn it into plain JavaScript if the project doesn't use TypeScript.
\`\`\`ts
${buildSdkSource()}
\`\`\`

## API reference
${API_REFERENCE}

## Quality
${goalId === "existing" ? EXISTING_QUALITY : NEW_QUALITY}
- No invented reviews, countdowns or stock numbers.

## Before you finish
1. Load the bootstrap, one product, a cart preview and delivery rates against the live API and check the results on the page.
2. Do not place an order without asking me first: every successful checkout is a real order that reserves stock and messages the customer.
3. Give me a short summary: what you built, how to run it, what you tested, and what is left for me.${
    goalId === "landing"
      ? ""
      : `\n4. Remind me to add the site's address in the MadeMinds dashboard under Online Store → Storefront URL, so account emails link to this website.`
  }
`;
}
