/*
 * The text of /developers, in English like the rest of the developer docs.
 * Only write what the API does today: the routes are in apps/api, the full reference in components/docs/docsContent.js.
 */
const KEY = "cos_sfk_YOUR_STOREFRONT_KEY";
const API = "https://www.mademinds.site";

export const DEVELOPERS = {
  badge: "For developers",
  title: ["Your website, your code.", "MadeMinds runs the store behind it."],
  sub: "Connect any coded website to products, stock, checkout, payments and delivery with one key. Do it yourself, or let your AI agent do it.",
  docs: "Read the API docs",

  sections: [
    { id: "what", label: "What it is" },
    { id: "how", label: "How it works" },
    { id: "connect", label: "Three ways to connect" },
    { id: "existing", label: "Existing websites" },
    { id: "api", label: "What the API gives you" },
    { id: "checkout", label: "Checkout rules" },
    { id: "keys", label: "Keys and security" },
    { id: "errors", label: "Errors" },
    { id: "questions", label: "Questions" },
  ],

  what: {
    title: "What it is",
    text: [
      "MadeMinds is the part of an online store that customers don't see: products, prices, stock, orders, payments, couriers and customer accounts, with a dashboard to run it all.",
      "Usually we build the website too. If you already have one, or want to write your own, you keep it and connect it through our API. You don't need a database, an admin panel or a server of your own.",
    ],
    flow: [
      { name: "Your website", text: "Next.js, React, Vue, PHP, WordPress or plain HTML" },
      { name: "Storefront key", text: "One public key that says which store it is" },
      { name: "MadeMinds API", text: "Prices, stock, discounts and checkout" },
      { name: "Your dashboard", text: "Orders, couriers, customers and reports" },
    ],
  },

  how: {
    title: "How it works",
    steps: [
      { name: "Get your key", text: "In the dashboard, open Settings → Connect Your Website. Your storefront key and a ready message for your AI agent are there." },
      { name: "Connect the website", text: "Your agent or your developer adds the key and replaces sample products with live ones." },
      { name: "Customers order", text: "The website sends the order to the API. The server checks the price and stock again and reserves the items." },
      { name: "You run it from the dashboard", text: "Change a price or a photo in the dashboard and the website shows it. Orders, delivery and payments are in the same place." },
    ],
  },

  connect: {
    title: "Three ways to connect",
    text: "All three use the same key and the same API, so you can start with one and change later.",
    ways: [
      {
        id: "agent",
        label: "With an AI agent",
        text: "Best for a website that is already coded. Open its folder in Claude Code, Codex, Gemini or Cursor and paste one message. The agent reads our guide, checks your key, shows you a plan and waits for your OK before it changes files.",
        code: `Read ${API}/SKILL.md and follow it to connect this website to my MadeMinds store.\n\nStorefront key: ${KEY}`,
        link: ["/SKILL.md", "Read the guide the agent reads"],
      },
      {
        id: "api",
        label: "With the API",
        text: "Best when you write the code yourself. One request returns the store, its categories, collections and products. Download our small TypeScript client for the rest, or call the API from any language.",
        code: `curl "${API}/api/v1/public/connect" \\\n  -H "X-Storefront-Key: ${KEY}"\n\n# The ready-made TypeScript client\ncurl -sL --create-dirs "${API}/sdk/commerce.ts" -o lib/commerce.ts`,
        link: ["/sdk/commerce.ts", "Open the TypeScript client"],
      },
      {
        id: "button",
        label: "With an order button",
        text: "Best for a simple page. Paste two lines of HTML. The button opens a small cash on delivery order form for one product.",
        code: `<script src="${API}/sdk/mademinds.js" data-key="${KEY}"></script>\n<button data-cos-buy="YOUR-PRODUCT-SKU">Order now</button>`,
        link: ["/docs?chapter=quickstart#docs", "See the quickstart"],
      },
    ],
  },

  existing: {
    title: "What changes on an existing website",
    text: "Connecting changes where the data comes from, not how the website looks. If you only have a landing page, the missing shop pages are added in the same design: products, product page, cart, checkout, thank-you page and order tracking. These are the rules in the guide your agent follows.",
    guide: "See the steps with code",
    live: {
      name: "Becomes live",
      items: ["Product names, photos and descriptions", "Prices, sale prices and discounts", "Sizes, colours and stock", "Products on category and search pages", "Cart, delivery fee and checkout", "Order tracking and reviews"],
    },
    same: {
      name: "Stays as you wrote it",
      items: ["Layout, colours, fonts and animations", "Logo, menu and footer (we add one small “Powered by MadeMinds” line)", "Hero, banners and slogans, with their photos", "Category sections, with their names and photos", "About, FAQ and policies", "Your routes and your framework", "Your hosting"],
    },
  },

  api: {
    title: "What the API gives you",
    text: "The main calls a storefront needs. Every address starts with /api/v1/public, and KEY is your storefront key.",
    head: ["What for", "Call"],
    rows: [
      ["Store, categories, collections and products in one request", "GET", "/connect"],
      ["One product with reviews and related products", "GET", "/connect/products/:slugOrSku"],
      ["Search with filters and sorting", "GET", "/store/KEY/search"],
      ["Cart total with coupons, offers and gift cards", "POST", "/store/KEY/cart/preview"],
      ["Delivery options for a city", "POST", "/store/KEY/shipping-rates"],
      ["Place an order", "POST", "/connect/checkout"],
      ["Order status and courier timeline", "GET", "/connect/track/:orderNumber"],
      ["Customer sign-up", "POST", "/store/KEY/account/register"],
      ["Customer sign-in", "POST", "/store/KEY/account/login"],
      ["A customer's own orders", "GET", "/store/KEY/account/orders"],
    ],
    link: "See every endpoint and field",
  },

  checkout: {
    title: "Checkout rules",
    items: [
      { name: "The server decides the price.", text: "Show the totals the API returns. Checkout calculates the order again, so a changed price in the browser has no effect." },
      { name: "Use one order id per checkout.", text: "Send the same idempotencyKey on every retry. A double click or a lost connection then can't create two orders." },
      { name: "Offer only what is switched on.", text: "The API lists the payment methods the store accepts: cash on delivery, bank transfer or online payment." },
      { name: "Online payment happens on our page.", text: "Send the customer to the payment address in the answer. Card details never touch your website, and only the server marks an order as paid." },
      { name: "A test order is a real order.", text: "It reserves stock and messages the customer. Cancel it in Orders when you are done." },
    ],
  },

  keys: {
    title: "Keys and security",
    cards: [
      { key: "cos_sfk_…", name: "Storefront key", tag: "Safe in the browser", text: "Reads the public catalogue and places orders. It can't open the dashboard or list your customers. Use this one for websites." },
      { key: "cos_live_…", name: "Server key", tag: "Keep it secret", text: "For your own servers, for example to sync orders with accounting software. Never put it in a website or give it to an AI agent." },
    ],
    note: "If a storefront key ends up on a website that shouldn't have it, make a new one in the dashboard. The old one stops working.",
  },

  errors: {
    title: "Errors",
    text: "A failed call answers with success: false and an error text you can show the customer.",
    head: ["Status", "What it means", "What to do"],
    rows: [
      ["400", "Something in the request is missing or wrong", "Show the error text next to the form"],
      ["401, 403, 404", "The key is wrong, or the item doesn't exist", "Copy the key again, then check the product or order number"],
      ["409", "An item sold out", "Refresh the cart and tell the customer"],
      ["429", "Too many requests", "Wait a little, then try again"],
    ],
  },

  questions: {
    title: "Questions",
    items: [
      { q: "Do I need to move my website to MadeMinds?", a: "No. It stays where it is hosted now. It only needs the address of the API and your storefront key." },
      { q: "Which frameworks work?", a: "Any website that can load data from an address: Next.js, React, Vue, Svelte, Astro, Laravel, PHP, WordPress or plain HTML. Mobile apps can use the same API." },
      { q: "Can the AI agent break my design?", a: "The guide tells it to leave the design alone, show you a plan first and compare every page before and after. Still, keep your project in Git, so you can look at the changes and undo them." },
      { q: "Does the agent get my password or customer data?", a: "No. It only needs the storefront key, which is public anyway. Don't give it your dashboard password or a cos_live_ key." },
      { q: "I don't have a store yet. Can I still start?", a: "Get a store first, because the key comes with it. Book a demo call and we set it up with you." },
    ],
  },

  final: { title: "Connect your website today", text: "Give your agent one message, or talk to us and we help you connect it.", start: "Get a demo call" },
};
