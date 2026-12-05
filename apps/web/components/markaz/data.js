export const heroStores = [
  { name: "Noor & Thread", cat: "Fashion", city: "Lahore", code: "PK", price: "Rs 4,500", item: "Linen kurta", photo: "kurtaMan", rating: "4.9", reviews: 318, tone: "sage" },
  { name: "Volt Supply", cat: "Electronics", city: "Austin", code: "US", price: "$129", item: "Studio headphones", photo: "headphones", rating: "4.8", reviews: 1204, tone: "olive" },
  { name: "Oud House", cat: "Fragrance", city: "Dubai", code: "AE", price: "AED 260", item: "Amber oud oil, 12ml", photo: "oud", rating: "5.0", reviews: 96, tone: "cream" },
  { name: "Clay & Kiln", cat: "Handicrafts", city: "Manchester", code: "GB", price: "£38", item: "Hand-thrown vase", photo: "vase", rating: "4.9", reviews: 87, tone: "dark" },
  { name: "Rihla Outdoor", cat: "Footwear", city: "Riyadh", code: "SA", price: "SAR 349", item: "Desert trail boot", photo: "boots", rating: "4.7", reviews: 241, tone: "cream" },
  { name: "Pixel Pantry", cat: "Digital goods", city: "Toronto", code: "CA", price: "CA$24", item: "Brand identity kit", photo: "cards", rating: "4.9", reviews: 512, tone: "olive" },
  { name: "Saltbush Studio", cat: "Home", city: "Melbourne", code: "AU", price: "A$72", item: "Soy candle trio", photo: "candles", rating: "4.8", reviews: 163, tone: "sage" },
];

export const steps = [
  {
    title: "Pick your store type",
    body: "Fashion, electronics, handmade or digital. Start from a layout built for how that category actually sells.",
    icon: "layout",
  },
  {
    title: "Pay $50. Once.",
    body: "One payment unlocks everything: hosting, checkout, domain support and every future update.",
    icon: "card",
  },
  {
    title: "Add products & payouts",
    body: "Upload your catalogue, set shipping zones and connect the payout method used in your country.",
    icon: "box",
  },
  {
    title: "Go live, sell anywhere",
    body: "Publish to your own domain. Customers in seven markets pay in their own currency.",
    icon: "globe",
  },
];

export const competitors = [
  { name: "Markaz", note: "$50 one-time", monthly: 0, once: 50, us: true },
  { name: "Typical store builder", note: "$39 / month", monthly: 39, once: 0 },
  { name: "Advanced builder plan", note: "$105 / month", monthly: 105, once: 0 },
  { name: "Marketplace seller plan", note: "$39.99 / month + fees", monthly: 39.99, once: 0 },
];

export const features = [
  { icon: "store", title: "Category-smart storefronts", body: "Size guides for fashion, spec tables for electronics, maker stories for crafts, instant files for digital." },
  { icon: "card", title: "Local + global checkout", body: "Cards, wallets and cash-on-delivery where buyers expect it. 38 currencies, converted at checkout." },
  { icon: "languages", title: "Arabic & Urdu, right-to-left", body: "Full RTL layouts that mirror properly — not a translated afterthought bolted on top." },
  { icon: "truck", title: "Shipping that knows borders", body: "Zones, rates and duties per country, with label printing for the couriers you already use." },
  { icon: "download", title: "Digital delivery", body: "Sell files, licences and courses. Secure links are sent the second payment clears." },
  { icon: "receipt", title: "Tax handled per market", body: "VAT, GST and sales tax rules for all seven countries, applied automatically on every order." },
  { icon: "lock", title: "Your domain, secured", body: "Connect your own domain with free SSL, or start on a yourname.markaz.store address." },
  { icon: "chart", title: "Numbers that matter", body: "Orders, margins and repeat buyers in one view. Export anytime — your data stays yours." },
];

export const countries = [
  { code: "US", name: "United States", lat: 39, lon: -98, stores: 3940, hubs: "New York · Austin · LA", currency: "USD" },
  { code: "PK", name: "Pakistan", lat: 30, lon: 70, stores: 2030, hubs: "Lahore · Karachi · Islamabad", currency: "PKR" },
  { code: "GB", name: "United Kingdom", lat: 53, lon: -1.5, stores: 1860, hubs: "London · Manchester · Leeds", currency: "GBP" },
  { code: "SA", name: "Saudi Arabia", lat: 24, lon: 45, stores: 1310, hubs: "Riyadh · Jeddah · Dammam", currency: "SAR" },
  { code: "CA", name: "Canada", lat: 52, lon: -96, stores: 1240, hubs: "Toronto · Vancouver · Calgary", currency: "CAD" },
  { code: "AE", name: "United Arab Emirates", lat: 24.5, lon: 54.5, stores: 1120, hubs: "Dubai · Abu Dhabi · Sharjah", currency: "AED" },
  { code: "AU", name: "Australia", lat: -27, lon: 134, stores: 980, hubs: "Sydney · Melbourne · Perth", currency: "AUD" },
];

export const testimonials = [
  {
    quote: "I was paying more for my old store subscription than for fabric. Markaz cost me one month of that — and my kurtas now ship to Toronto and Dubai.",
    name: "Ayesha Raza",
    store: "Noor & Thread",
    place: "Lahore, PK",
    stat: "3.2× orders in 6 months",
  },
  {
    quote: "The spec tables and comparison blocks are built for electronics. Customers stopped emailing me questions because the store answers them first.",
    name: "Marcus Bell",
    store: "Volt Supply",
    place: "Austin, US",
    stat: "41% fewer support emails",
  },
  {
    quote: "Proper Arabic storefront, mirrored correctly, mada and cards at checkout. My customers in Jeddah finally trust buying online from me.",
    name: "Faisal Al-Harbi",
    store: "Rihla Outdoor",
    place: "Riyadh, SA",
    stat: "68% of sales in Arabic",
  },
  {
    quote: "I sell pottery, not software. Setting up took an afternoon, and VAT for UK and EU buyers just… works. Fifty quid well spent.",
    name: "Hannah Okafor",
    store: "Clay & Kiln",
    place: "Manchester, GB",
    stat: "Live in 4 hours",
  },
  {
    quote: "Files are delivered the instant payment clears. I woke up to sales from Sydney I didn't have to touch.",
    name: "Daniel Tremblay",
    store: "Pixel Pantry",
    place: "Toronto, CA",
    stat: "1,900 downloads sold",
  },
];

export const faqs = [
  {
    q: "Is it really $50 with nothing monthly after?",
    a: "Yes. The $50 covers your store, hosting, checkout, SSL and all platform updates. There is no subscription. You only pay standard payment-processor fees on sales, which go to the processor — not to us.",
  },
  {
    q: "What kinds of stores can I run?",
    a: "Physical products (fashion, electronics, home, beauty, handicrafts), digital goods (files, templates, courses, licences) or a mix of both. Each category gets layouts and product fields designed for it.",
  },
  {
    q: "Which countries can I sell from and to?",
    a: "You can operate a store from the USA, UK, UAE, Saudi Arabia, Canada, Australia or Pakistan, and sell to buyers worldwide. Local payment methods, taxes and currencies are configured for each of the seven markets.",
  },
  {
    q: "How do I get paid?",
    a: "Connect the payout method that works in your country — card processors, bank transfer and supported local wallets. Money goes straight from the processor to you; Markaz never holds your funds.",
  },
  {
    q: "Can I use my own domain?",
    a: "Yes. Connect any domain you own and we'll issue SSL automatically. Until then, your store runs on a free yourname.markaz.store address.",
  },
  {
    q: "Is there a product or order limit?",
    a: "No caps on products, orders or bandwidth for normal store use. Large catalogues can be imported by CSV in one go.",
  },
  {
    q: "What if it's not right for me?",
    a: "If you change your mind within 14 days of paying, we'll refund the full $50. No forms, no questions.",
  },
];
