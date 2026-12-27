/*
 * /developers/existing-website: how a frontend that is already built gets connected, one step at a time.
 * The same steps for three kinds of website. The code is what a reader copies, so run it after every change
 * (tests/store-connect.test.mjs checks the calls and field names it uses).
 */
const KEY = "cos_sfk_YOUR_STOREFRONT_KEY";
const API = "https://www.mademinds.site";

const CLIENT = `curl -sL --create-dirs "${API}/sdk/commerce.ts" -o`;

const REACT_CART = {
  before: `<button>Add to cart</button>
<p>Total: Rs 4,500</p>`,
  after: `import { useEffect, useState } from "react";
import { commerce, formatMoney } from "./lib/commerce";

// Keep only ids and quantities. Prices always come from the API.
export const toCartItem = (product) => {
  const variant = product.variants.find((v) => v.inStock);
  return variant
    ? { variantId: variant.id, quantity: 1 }
    : { productId: product.id, quantity: 1 };
};

export function CartTotal({ items, currency }) {
  const [cart, setCart] = useState(null);
  useEffect(() => {
    if (items.length) commerce.previewCart({ items }).then(setCart);
  }, [items]);
  return cart ? <p>Total: {formatMoney(cart.totalMinor, currency)}</p> : null;
}`,
};

const REACT_ORDER = {
  before: `<form onSubmit={() => alert("Thank you!")}>
  <input name="name" />
  <input name="phone" />
  <input name="city" />
  <input name="address" />
  <button>Place order</button>
</form>`,
  after: `import { useState } from "react";
import { commerce } from "./lib/commerce";

export function OrderForm({ items }) {
  // One id per checkout, so a double click can't create two orders.
  const [orderId] = useState(() => crypto.randomUUID());
  const [message, setMessage] = useState("");

  async function placeOrder(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const { order, payment } = await commerce.checkout({
        items,
        customerName: form.get("name"),
        customerPhone: form.get("phone"),
        city: form.get("city"),
        addressLine1: form.get("address"),
        paymentMethod: "cod",
        idempotencyKey: orderId,
      });
      if (payment?.payUrl) window.location.href = payment.payUrl + "?start=1";
      else setMessage("Thank you! Your order number is " + order.orderNumber);
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <form onSubmit={placeOrder}>
      <input name="name" required />
      <input name="phone" required />
      <input name="city" required />
      <input name="address" required />
      <button>Place order</button>
      <p role="status">{message}</p>
    </form>
  );
}`,
};

const client = (code) => `"use client";\n\n${code.replace("./lib/commerce", "@/lib/commerce")}`;

export const STACKS = [
  {
    id: "html",
    label: "HTML, PHP or WordPress",
    code: {
      key: {
        after: `<!-- Once, before your own scripts -->
<script src="${API}/sdk/mademinds.js" data-key="${KEY}"></script>`,
      },
      products: {
        before: `<div id="products">
  <div class="card">
    <img src="img/suit.jpg" alt="Lawn suit">
    <h3>Lawn suit</h3>
    <p class="price">Rs 4,500</p>
  </div>
</div>`,
        after: `<div id="products"></div>

<!-- Your own card, with the sample values taken out -->
<template id="card">
  <div class="card">
    <img alt="">
    <h3></h3>
    <p class="price"></p>
  </div>
</template>

<script>
  MadeMinds.getBootstrap().then(({ products }) => {
    for (const product of products) {
      const card = document.getElementById("card").content.cloneNode(true);
      if (product.primaryImage) card.querySelector("img").src = product.primaryImage;
      card.querySelector("img").alt = product.title;
      card.querySelector("h3").textContent = product.title;
      card.querySelector(".price").textContent =
        MadeMinds.formatMoney(product.priceMinor, product.currencyCode);
      document.getElementById("products").append(card);
    }
  });
</script>`,
      },
      cart: {
        before: `<button>Add to cart</button>
<p id="total">Total: Rs 4,500</p>`,
        after: `<p id="total"></p>

<script>
  // Keep only ids and quantities. Prices always come from the API.
  const items = [];

  // Call this from your "Add to cart" button.
  async function addToCart(product) {
    const variant = product.variants.find((v) => v.inStock);
    items.push(variant
      ? { variantId: variant.id, quantity: 1 }
      : { productId: product.id, quantity: 1 });

    const cart = await MadeMinds.previewCart({ items });
    document.getElementById("total").textContent =
      "Total: " + MadeMinds.formatMoney(cart.totalMinor, product.currencyCode);
  }
</script>`,
      },
      order: {
        before: `<form action="thank-you.html">
  <input name="name">
  <input name="phone">
  <input name="city">
  <input name="address">
  <button>Place order</button>
</form>`,
        after: `<form id="order">
  <input name="name" required>
  <input name="phone" required>
  <input name="city" required>
  <input name="address" required>
  <button>Place order</button>
  <p id="message" role="status"></p>
</form>

<script>
  // One id per checkout, so a double click can't create two orders.
  const orderId = crypto.randomUUID();

  document.getElementById("order").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const message = document.getElementById("message");
    try {
      const { order, payment } = await MadeMinds.checkout({
        items,
        customerName: form.get("name"),
        customerPhone: form.get("phone"),
        city: form.get("city"),
        addressLine1: form.get("address"),
        paymentMethod: "cod",
        idempotencyKey: orderId,
      });
      if (payment?.payUrl) location.href = payment.payUrl + "?start=1";
      else message.textContent = "Thank you! Your order number is " + order.orderNumber;
    } catch (error) {
      message.textContent = error.message;
    }
  });
</script>`,
      },
    },
  },
  {
    id: "react",
    label: "React (Vite)",
    code: {
      key: {
        after: `# 1. In .env.local
VITE_COMMERCE_API_URL=${API}
VITE_STOREFRONT_KEY=${KEY}

# 2. In the terminal: download the ready-made client
${CLIENT} src/lib/commerce.ts

# 3. In src/lib/commerce.ts: change the first two lines to
const BASE = import.meta.env.VITE_COMMERCE_API_URL;
const KEY = import.meta.env.VITE_STOREFRONT_KEY;`,
      },
      products: {
        before: `const products = [
  { name: "Lawn suit", price: "Rs 4,500", image: "/suit.jpg" },
];

export default function Products() {
  return products.map((p) => <ProductCard key={p.name} {...p} />);
}`,
        after: `import { useEffect, useState } from "react";
import { commerce, formatMoney } from "./lib/commerce";
import ProductCard from "./ProductCard"; // your own card, not changed

// The API's names on the right become your card's names.
const toCard = (product) => ({
  name: product.title,
  price: formatMoney(product.priceMinor, product.currencyCode),
  image: product.primaryImage,
});

export default function Products() {
  const [products, setProducts] = useState([]);
  useEffect(() => {
    commerce.getProducts().then((data) => setProducts(data.products));
  }, []);
  return products.map((p) => <ProductCard key={p.id} {...toCard(p)} />);
}`,
      },
      cart: REACT_CART,
      order: REACT_ORDER,
    },
  },
  {
    id: "next",
    label: "Next.js",
    code: {
      key: {
        after: `# 1. In .env.local
NEXT_PUBLIC_COMMERCE_API_URL=${API}
NEXT_PUBLIC_STOREFRONT_KEY=${KEY}

# 2. In the terminal: download the ready-made client
${CLIENT} lib/commerce.ts`,
      },
      products: {
        before: `const products = [
  { name: "Lawn suit", price: "Rs 4,500", image: "/suit.jpg" },
];

export default function Products() {
  return products.map((p) => <ProductCard key={p.name} {...p} />);
}`,
        after: `import { commerce, formatMoney } from "@/lib/commerce";
import ProductCard from "./ProductCard"; // your own card, not changed

export const dynamic = "force-dynamic"; // always the newest price and stock

// The API's names on the right become your card's names.
const toCard = (product) => ({
  name: product.title,
  price: formatMoney(product.priceMinor, product.currencyCode),
  image: product.primaryImage,
});

export default async function Products() {
  const { products } = await commerce.getProducts();
  return products.map((p) => <ProductCard key={p.id} {...toCard(p)} />);
}`,
      },
      cart: { before: REACT_CART.before, after: client(REACT_CART.after) },
      order: { before: REACT_ORDER.before, after: client(REACT_ORDER.after) },
    },
  },
];

export const EXISTING = {
  badge: "You already have a website",
  title: ["Keep your design.", "Make it a working store."],
  sub: "Your website shows sample products today. After connecting, the same pages show your real products and take real orders. Here is exactly what changes.",

  sections: [
    { id: "idea", label: "The idea" },
    { id: "agent", label: "Let your agent do it" },
    { id: "steps", label: "Do it by hand" },
    { id: "test", label: "Test it" },
    { id: "live", label: "Go live" },
  ],

  idea: {
    title: "The idea in one picture",
    text: "Your product card stays exactly as it is. Only the values inside it come from MadeMinds instead of your code.",
    before: "Before: typed in your code",
    after: "After: from your dashboard",
    sample: { name: "Sample product", price: "Rs 1,000", live: "Lawn suit", livePrice: "Rs 4,500", old: "Rs 5,200" },
    head: ["On your website", "Field in the API"],
    fields: [
      ["Product name", "title"],
      ["Photo", "primaryImage"],
      ["Price", "priceMinor"],
      ["Old price, when onSale is true", "compareAtMinor"],
      ["Sizes and colours", "sizes, colors"],
      ["Sold out", "inStock"],
    ],
    note: "Prices are in hundredths: 450000 means Rs 4,500. The formatMoney helper writes them for you.",
  },

  agent: {
    title: "The easy way: let your agent do it",
    text: "Open your website's folder in Claude Code, Codex, Gemini or Cursor and paste this message with your key. It does the steps below for you, shows you a plan first and leaves your design alone. If your website has no products page, product page, cart, checkout or order tracking yet, it adds them in your own design. It also adds a small “Powered by MadeMinds” line to your footer.",
    message: `Read ${API}/SKILL.md and follow it to connect this website to my MadeMinds store.\n\nStorefront key: ${KEY}\nTask: Connect my existing website, keep its design`,
    note: "In your dashboard, Settings → Connect Your Website has this message with your own key already in it.",
  },

  steps: {
    title: "By hand: four small changes",
    text: "Choose what your website is made with. Every step shows the code you have now and what it becomes. The samples are plain JavaScript, so add your own types in a TypeScript project.",
    before: "What you have now",
    after: "What it becomes",
    items: [
      { id: "key", name: "Add your key", text: "This tells the website which store it belongs to. The key is safe to use in a website." },
      { id: "products", name: "Show live products", text: "Take the sample products out and load the real ones into the same card." },
      { id: "cart", name: "Get the cart total", text: "Send the items in the cart to the API. It answers with the total, including offers and delivery." },
      { id: "order", name: "Send the order", text: "Your order form stays. When the customer presses the button, the order goes to your dashboard." },
    ],
  },

  test: {
    title: "Test it",
    items: [
      "Your real products and prices show up on the website.",
      "Change a price in the dashboard and reload the website. The new price is there, at the latest after a minute.",
      "Add a product to the cart and check the total.",
      "Place one test order. It is a real order, so it appears in Orders in the dashboard. Cancel it there afterwards.",
    ],
  },

  live: {
    title: "Go live",
    items: [
      "Add the line “Powered by MadeMinds” to your footer, with a link to www.mademinds.site. Every connected website shows it.",
      "Upload the website to your own hosting, as you always do.",
      "For React and Next.js, add the two values from step 1 to your hosting's environment variables too.",
      "In the dashboard, write your website's address under Online Store → Storefront URL, so emails to customers link to it.",
    ],
    stuck: "Stuck somewhere?",
    help: "Ask us on WhatsApp",
    all: "All API calls and rules",
  },
};
