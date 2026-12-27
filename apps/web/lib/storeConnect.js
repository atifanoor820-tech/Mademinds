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
  { id: "existing", label: "My existing website", hint: "Your design stays, products become live and missing shop pages are added" },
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
- \`trackOrder()\` → \`{ order { orderNumber, placedAt, orderStatus, fulfillmentStatus, paymentMethod, paymentStatus, courierProvider, courierTrackingNumber, courierNormalizedStatus, destinationCity, deliveredAt, subtotalMinor, discountMinor, shippingMinor, totalMinor, codDueMinor, currencyCode, items[{ title, variantLabel, quantity, unitPriceMinor, lineTotalMinor }], timeline[{ id, status, location, description, occurredAt }] } }\`. The timeline runs from oldest to newest
- \`account.register()\`, \`login()\` and \`resetPassword()\` → \`{ token, expiresAt, account }\`. \`me()\` → \`{ account }\`. \`orders()\` → \`{ orders[] }\`

### Checkout body
- Required: \`items[{ variantId, quantity }]\` (\`sku\` also works here), \`customerName\`, \`customerPhone\`, \`city\`, \`addressLine1\`, \`paymentMethod\`, \`idempotencyKey\`
- Optional: \`customerEmail\`, \`addressLine2\`, \`postalCode\`, \`countryCode\` (2 letters), \`shippingRateId\`, \`couponCode\`, \`giftCardCodes[]\`, \`paymentProvider\`, \`paymentReference\` (bank transfer), \`notes\`, \`landingPageUrl\`, \`utm { source, medium, campaign, content, term, fbclid }\`

### Order tracking page
Every connected website needs a page where customers follow their order on the website itself. Look for one first (\`track\`, \`tracking\`, \`order-status\`, "Track order", "Where is my order"). If it exists, connect it and keep its look. If it doesn't, build it in the website's own design.
1. **Address**: \`/track\`, or \`track.html\` on plain HTML. It has one field for the order number or courier tracking number and a "Track order" button. With \`?order=ORDER_NUMBER\` in the address it fills the field and loads the order at once. If the website already uses \`/track/ORDER_NUMBER\`, keep that.
2. **Data**: only \`trackOrder()\`, called fresh every time. Never sample orders or an invented courier step or delivery date.
3. **Show**: order number, date, progress, items, total, the amount to pay on delivery when \`codDueMinor\` is above 0, courier and tracking number once they exist, and the timeline with the newest entry first.
4. **Progress**: Order placed → Confirmed → Shipped → Out for delivery → Delivered. Read both \`courierNormalizedStatus\` and \`orderStatus\` and use the one that is further along, because the courier often updates first:
   - Placed: \`pending\`, \`awaiting_confirmation\`
   - Confirmed: \`confirmed\`, \`processing\`, \`ready_to_ship\`, \`pending_booking\`, \`booked\`
   - Shipped: \`shipped\`, \`picked_up\`, \`in_transit\`, \`manual_delivery\`
   - Out for delivery: \`out_for_delivery\`
   - Delivered: \`delivered\`
   - A clear message in place of the progress steps: \`cancelled\`, \`delivery_failed\`, \`attempted\`, \`on_hold\`, \`exception\`, \`return_requested\`, \`return_in_transit\`, \`out_for_return\`, \`returned\`, \`rto\`
   - \`unassigned\` means no courier yet: ignore it. For a status that is not listed, show its words without the underscores.
5. **Not found** (404): say that no order has this number and ask the customer to check it. Keep the field filled in. Any other failure: "Please try again", never "not found".
6. **Links**: the thank-you page links to the tracking page with the order number filled in, and the footer has a "Track order" link. Connect a "Track order" link or button that is already there instead of adding a second one.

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

/** Many coded websites are only a landing page. These pages make it a shop, whether or not the merchant asked for them. */
const MISSING_PAGES = `### Missing shop pages
Often the website is only a landing page. Add each of these that isn't there yet. If a page exists, connect it and don't build a second one.
1. **All products**: a grid that uses the website's own product card, with search, sorting and paging when there are many products. Category and collection links open it with only their products.
2. **Product page**: photos, name, price and sale price, size and colour choice, live stock, quantity, "Add to cart", description, reviews if there are any.
3. **Cart**: change quantity, remove an item, coupon code, totals from \`previewCart()\`. Keep only variant ids and quantities in the browser, so the cart is still there after a reload.
4. **Checkout**: name, phone, email, city, address, delivery options from \`shippingRates()\`, payment methods from the store, order summary, "Place order" with \`checkout()\`.
5. **Thank-you page**: the order number and a link to its tracking page.
6. **Order tracking**: a field for the order number, then status and courier timeline from \`trackOrder()\`. Follow "Order tracking page" in the API reference.

How to build and link them:
- They must look like part of the same website: same header, footer, fonts, colours, buttons, spacing and corners. Reuse its components; where one is missing (a form field, for example), derive it from what is there. No new UI library.
- Use the framework's own way to add pages. On plain HTML add files such as \`products.html\`, \`product.html?slug=...\`, \`cart.html\`, \`checkout.html\`, \`thank-you.html\` and \`track.html\`; on WordPress or PHP use its templates.
- Product cards link to their product page. Buttons that already say "Add to cart" or "Buy now" must do that. A product with sizes or colours opens its product page first, so the customer can choose.
- Links and buttons that lead nowhere now ("Shop now", "View all", a category tile, a cart icon) go to the right new page. Their look and text stay.
- Add one cart link with the number of items to the header and one "Track order" link to the footer, in the style of the links next to them, if there are none.
- If the website sells one product with its own order form, that form is the checkout: connect it, and add only the thank-you page and order tracking.
- Customer accounts, wishlist and blog are not part of this. Ask me before you add them.`;

/** For websites that already have a design: connecting the API swaps the data, never the look. */
const DESIGN_RULES = `### Design rules
The design is finished. Connecting the API must only change where the data comes from.
1. Don't change layout, section order, colours, fonts, spacing, animations, class names, stylesheets, navigation or existing routes (links to new shop pages are the only addition). Don't restyle, "improve" or rebuild anything, and don't add a UI or CSS library.
2. **Live data** (from the API): product cards and product pages with their photos, names, prices, sale prices, sizes, colours, stock, ratings and reviews, plus the products listed on a category, collection or search page, cart, delivery, checkout and order tracking.
3. **Stays hard-coded** (leave it exactly as it is): logo, menu, hero and banner text and photos, category and collection sections with their names, photos and order, slogans, about, features, FAQ, brand story, policies, contact details, footer and every other section that isn't store data. The only additions are the "Powered by MadeMinds" line and the links to new shop pages. Don't replace these with \`store\`, \`branding\` or \`pages\` values, even though the API returns them. Exception: a delivery fee, free-delivery limit, discount or payment method written in such a text must match the API. List any that don't and ask me.
   - On the home or landing page only the product cards change. A hero, banner or category photo stays, even when it shows a product. What counts as a product card: one product with its own name, price or buy button.
   - A category tile keeps its link; one that leads nowhere opens the products page with that category. If the page it opens lists products, load the products of the matching category or collection there. If the store has no match, don't change the tile: list it and ask me.
4. Keep each component's markup and classes and change only the values inside. Convert the API's fields to the props the component already takes in one small mapping file, not in the components.
5. Keep the number of items each section shows now: a row of 4 cards shows 4 live products. If fewer come back, show those and don't fill up with samples.
6. Live photos go in the same box, with the same size, ratio and crop as now. Long names must not break a card: cut them off the way the design already does, or with an ellipsis.
7. If the API returns something the design has no place for, leave it out. If the design shows something the API doesn't have, leave it as it is and tell me.
8. Loading, empty and error states keep the section's size and use the existing styles, so nothing jumps. If the API fails, never show the old sample products or prices.
9. If something new is really needed that is not in "Missing shop pages", ask me first. Build every new part from the website's own components and styles.`;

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
7. \`/track\`: order number field, status and courier timeline, as described in "Order tracking page"
8. \`/account\`: sign up, sign in, orders, forgot password, plus \`/account/reset?token=\` and \`/account/verify?token=\`, which the store's emails link to
9. Content pages from \`pages\` in \`getBootstrap()\`

Use the store's own name, logo and accent colour from \`getBootstrap()\`.`,
  existing: `Connect the website in this folder to my store. What is there now must look exactly the same afterwards: same design, routes and framework, with live data in the places that show store data. Shop pages that are missing get added in the same design, so customers can go from a product to a tracked order.

1. Look at every page and section and sort them into "live data" and "stays hard-coded", following the design rules below.
2. Before you change files, take screenshots of every page at phone and desktop width if you can. Then show me a short table: section, what is there now, live or hard-coded, and which API call fills it. Under it, list the shop pages from "Missing shop pages" that the website doesn't have and that you will add. Wait for my OK.
3. In the live sections, replace the sample values with API data inside the existing components. Don't touch the hard-coded sections.
4. Connect the existing cart and order form to \`previewCart()\`, \`shippingRates()\` and \`checkout()\`.
5. Add every missing shop page, following "Missing shop pages" below.
6. Remove only the sample product data that nothing uses any more.
7. Compare every page that was already there with how it looked before, at phone and desktop width. Fix every difference that isn't live data. Check the diff too: stylesheets and hard-coded sections should have no changes, except for the "Powered by MadeMinds" footer line and the links to the new pages.
8. Walk through the whole shop on a phone-size and a desktop screen: product card, product page, add to cart, cart, checkout form, tracking. Stop before the order is placed.

${MISSING_PAGES}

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
6. Thank-you screen with the order number and a tracking link
7. Order tracking page, as described in "Order tracking page". If the project already has one, connect that one
8. Send \`landingPageUrl\` and the \`utm_*\` and \`fbclid\` values from the address with the order, so ad results can be measured`;
}

/** Required on every connected website, whichever task it is. */
const brandLine = (url) => `Every website connected to MadeMinds shows this line in its footer. It is required, also when the design must stay the same:
\`\`\`html
<a href="${url}" target="_blank" rel="noopener">Powered by MadeMinds</a>
\`\`\`
- Put it once in the shared footer, next to or under the copyright line, so it shows on every page. If there is no footer, add it as one small line at the bottom of every page.
- Keep the words "Powered by MadeMinds" and the link exactly as they are, in every language. Use the footer's own font, small text size and text colour, readable on its background and never hidden.
- If the line is already there, don't add it again.
- Name it in the plan you show before you edit, and in your summary. If the user doesn't want it, say that MadeMinds requires it and that they can ask MadeMinds about it.`;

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
  const parts = `"API client" path, ${goalId === "existing" ? '"Missing shop pages", "Design rules", ' : ""}"Responses", "Checkout body", "Order tracking page" and "Rules"`;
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

## Footer line (required)
${brandLine("https://www.mademinds.site")}

## Quality
${goalId === "existing" ? EXISTING_QUALITY : NEW_QUALITY}
- No invented reviews, countdowns or stock numbers.

## Before you finish
1. Load the bootstrap, one product, a cart preview and delivery rates against the live API and check the results on the page.
2. Do not place an order without asking me first: every successful checkout is a real order that reserves stock and messages the customer.
3. Check that "Powered by MadeMinds" shows in the footer of every page and that its link works.
4. Check the tracking page: an order number that doesn't exist shows the "not found" message, and the thank-you page and footer link to it. If I give you an order number from the dashboard, open it with \`?order=\` and compare the status. Otherwise say in the summary that tracking wasn't tested with a real order.
5. Give me a short summary: what you built, how to run it, what you tested, and what is left for me.${
    goalId === "landing"
      ? ""
      : `\n6. Remind me to add the site's address in the MadeMinds dashboard under Online Store → Storefront URL, so account emails link to this website.`
  }
`;
}

/** Shown in the message and in SKILL.md, so the AI knows which of the three tasks the merchant picked. */
const GOAL_LINES = {
  new: "Build a new online store",
  existing: "Connect my existing website, keep its design",
  landing: "Build a one-product page",
};

export const skillUrl = (baseUrl) => `${cleanBase(baseUrl)}/SKILL.md`;

/**
 * The short way to connect: the merchant pastes these few lines and the AI reads the rest from /SKILL.md.
 * For AI tools that cannot open a link, buildConnectPrompt has the same content in one piece.
 */
export function buildConnectMessage({ goalId = "existing", baseUrl, storefrontKey, storeName, product = null, notes = "" } = {}) {
  const extra = String(notes || "").trim().slice(0, 1500);
  return [
    `Read ${skillUrl(baseUrl)} and follow it to connect this website to my MadeMinds store.`,
    "",
    `Store: ${oneLine(storeName) || "my store"}`,
    `Storefront key: ${storefrontKey || KEY_PLACEHOLDER}`,
    `Task: ${GOAL_LINES[goalId] || GOAL_LINES.existing}`,
    ...(goalId === "landing" && product ? [`Product: ${oneLine(product.title)} (${oneLine(productSku(product), 120)})`] : []),
    ...(extra ? [`Notes: ${extra}`] : []),
  ].join("\n");
}

/** Headings inside a task move down one level when it sits under its own heading in SKILL.md. */
const deeper = (text) => text.replace(/^###/gm, "####");

/**
 * The public guide at /SKILL.md. It is the same for every store and holds no key: the merchant's message brings that.
 * It names no address either, because the AI uses the one it read the file from.
 */
export function buildSkillFile() {
  return `---
name: connect-mademinds-store
description: Connect a coded website to a MadeMinds online store, so its products, prices, stock, cart, checkout and order tracking are live. Use when the user gives a MadeMinds storefront key (cos_sfk_...) or asks to connect a website to MadeMinds.
maintainer: MadeMinds
---

# Connect a website to a MadeMinds store

MadeMinds handles products, stock, prices, orders, payments and delivery through an API. You work only on the website that uses it. Do not create a database, an admin panel or a backend. Nothing has to be installed and there is no sign-in: one publishable key connects the website.

Read this whole file before you start. If your tool gave you a summary of it, get the full text, for example with \`curl -sL\`.

Below, API_URL means the address you read this file from, without \`/SKILL.md\` (after any redirect). KEY means the user's storefront key.

## 1. Get the key

The key starts with \`cos_sfk_\` and is usually in the user's message. If it isn't there, look for it in the project's env file, then ask: "Open your MadeMinds dashboard, go to Settings → Connect Your Website and copy the message there."

No MadeMinds store yet? The key comes with one. Send the user to API_URL/start and stop here.

If the user gives you a key that starts with \`cos_live_\`, don't use it or save it. That one is secret. Ask for the storefront key.

## 2. Check the connection

Do this before you change any file:
\`\`\`
curl -s "API_URL/api/v1/public/connect" -H "X-Storefront-Key: KEY"
\`\`\`
- It answers with \`"connected": true\`: tell the user the store's name and how many products it has, then go on.
- No products: go on, but tell the user that the website stays empty until they add products in the dashboard.
- 400, 401 or 404: the key is wrong or was replaced. Ask for a new copy and stop.
- No answer: say so and stop. Don't fill the website with made-up data.

## 3. Choose the task

In the tasks below, "me", "my" and "I" mean the user. Use the task in the user's message. If there is none:
- The folder has a website: **A. Existing website**.
- The folder is empty: **B. New online store**.
- The user wants to sell one product on one page: **C. One-product page**.

### A. Existing website
${deeper(GOAL_TASKS.existing)}

### B. New online store
${GOAL_TASKS.new.replace(/I should use the "My existing website" prompt, which keeps the design\./, "task A is the right one, because it keeps the design.")}

### C. One-product page
${landingTask(null).replace(/^Build a fast.*$/m, "Build a fast, mobile-first landing page that sells the product named in the user's message (`getProduct()` with its SKU). If no product is named, show the list from `getProducts()` and ask which one.")}

## 4. Connect it to the project

Find out what the website is made with and follow that row.

| Website | How to connect |
| --- | --- |
| Next.js | Env variables and the API client below. Load products on the server; cart and checkout run in the browser. |
| React, Vue, Svelte or another Vite project | The same client. Name the variables \`VITE_COMMERCE_API_URL\` and \`VITE_STOREFRONT_KEY\`, and change the first two lines of the client to read them from \`import.meta.env\`. |
| Nuxt, Astro, SvelteKit, Remix, Angular | The same client. Use the framework's own way to give public variables to the browser. |
| Plain HTML, PHP, Laravel or WordPress without a build step | The browser script below. No env file is needed. |

### Env variables
Put these in \`.env.local\` (or this framework's env file) and make sure that file is in \`.gitignore\`:
\`\`\`
NEXT_PUBLIC_COMMERCE_API_URL=API_URL
NEXT_PUBLIC_STOREFRONT_KEY=KEY
\`\`\`
Tell the user to add the same two values where the website is hosted (Vercel, Netlify and so on). Without them the published website has no data.

### API client
Download it to \`lib/commerce.ts\` (or \`src/lib/commerce.ts\`) and read it. Don't write your own and don't invent endpoints:
\`\`\`
curl -sL --create-dirs "API_URL/sdk/commerce.ts" -o lib/commerce.ts
\`\`\`
If the project doesn't use TypeScript, save it as \`commerce.js\` and remove the types.

### Browser script (no build step)
Add it once, before the website's own scripts:
\`\`\`html
<script src="API_URL/sdk/mademinds.js" data-key="KEY"></script>
\`\`\`
\`window.MadeMinds\` then has \`getBootstrap()\`, \`getProduct(slugOrSku)\`, \`search(query)\`, \`getCollections()\`, \`getCollection(handle)\`, \`getPage(handle)\`, \`previewCart(body)\`, \`shippingRates(body)\`, \`checkout(body)\`, \`trackOrder(orderNumber)\` and \`submitReview(body)\`, with the same answers as below. The full product list is \`products\` in \`getBootstrap()\`. \`formatMoney(minor, currency)\` writes a price. Always pass your own \`idempotencyKey\` to \`checkout()\` (rule 3). For a quick order button without a cart, \`<button data-cos-buy="SKU">\` opens a ready-made cash on delivery form; ask the user first, because it has its own look.

## 5. Footer line (required)
${brandLine("API_URL")}

Write the real address in place of API_URL.

## 6. API reference
${API_REFERENCE}

## 7. How to work
- Read the project first, then show the user a short plan before you edit.
- Save API_URL, the name of the file that has the API client, "Missing shop pages" and "Design rules" (for an existing website), "Responses", "Checkout body", "Order tracking page" and "Rules" under a "Store API" heading in your tool's rules file (\`CLAUDE.md\`, \`AGENTS.md\`, \`GEMINI.md\` or \`.cursor/rules/store-api.mdc\`). Keep what is already in that file.
- Work in small steps. Run the project's type check, lint and build after each one, if it has them, and fix what you broke before going on.
- Every API call has a loading, empty and error state in the website's own style.
- Photos have alt text and load lazily below the fold. No unneeded packages.
- Product pages get their title and description from \`seoTitle\` and \`seoDescription\`, plus product structured data.
- No invented reviews, countdowns or stock numbers.

## 8. Before you finish
1. Load the bootstrap, one product, a cart preview and delivery rates against the live API and check the results on the page.
2. Do not place an order without asking the user first: every successful checkout is a real order that reserves stock and messages the customer.
3. Check that "Powered by MadeMinds" shows in the footer of every page and that its link works. The work is not finished without it.
4. Check the tracking page: an order number that doesn't exist shows the "not found" message, and the thank-you page and footer link to it. If the user gives you an order number from the dashboard, open it with \`?order=\` and compare the status. Otherwise say in the summary that tracking wasn't tested with a real order.
5. Give the user a short summary in their language: what is live now, what stayed hard-coded, how to run it, what you tested and what is left for them. Report what really happened, including anything that failed.
6. Remind the user to add the website's address in the MadeMinds dashboard under Online Store → Storefront URL, so account emails link to it.
`;
}
