import { valuesFromSettings } from "./storeDraft.js";

/*
 * Themes made by MadeMinds for the marketplace. Each is a "package": the part of a store's settings that shapes its look,
 * the same form the API gives for themes shared by merchants (apps/api/src/modules/marketing/theme-package.ts).
 * No claims about the shop in the texts: every store that uses one must be able to publish it as it is.
 */
export const MARKET_CATEGORIES = [
  { id: "fashion", label: "Fashion" },
  { id: "beauty", label: "Beauty" },
  { id: "home", label: "Home" },
  { id: "food", label: "Food" },
  { id: "electronics", label: "Electronics" },
  { id: "kids", label: "Kids" },
  { id: "other", label: "Other" },
];
export const MARKET_CATEGORY = Object.fromEntries(MARKET_CATEGORIES.map((c) => [c.id, c.label]));

const section = (type, values = {}) => ({ type, visible: true, ...values });
const cards = (...titles) => titles.map((title) => ({ image: "", title, text: "", href: "products" }));
const steps = (...titles) => titles.map((title) => ({ title, text: "" }));
const faq = (heading = "Common questions") =>
  section("faq_preview", { heading, subtitle: "", items: [{ q: "How do I order?", a: "Choose your product, add it to the cart and fill in your address at checkout." }, { q: "Where is my order?", a: "Open the Track order page and enter your order number." }] });

export const MARKET_THEMES = [
  {
    id: "noor",
    name: "Noor",
    category: "fashion",
    description: "Ivory and deep green with elegant lettering, for lawn, ready-to-wear and formal wear.",
    values: {
      storeTheme: { id: "bustaniya", colors: { background: "#fbf7ef", text: "#1f3a2d", accent: "#8a5a22" } },
      storeDesign: { headingFont: "cormorant", bodyFont: "manrope", buttonShape: "square" },
      homepageSections: [
        section("product_row", { heading: "New this week", source: "newest", limit: 8, ctaLabel: "See all", ctaHref: "products" }),
        section("split_feature", { eyebrow: "Our story", heading: "Made to be worn often", body: "Write two or three lines about your fabrics and how your pieces are made.", imageUrl: "", imagePosition: "right", ctaLabel: "Shop the collection", ctaHref: "products" }),
        section("testimonials", { heading: "What customers say", source: "store", items: [], tone: "soft" }),
      ],
    },
  },
  {
    id: "lane",
    name: "Lane",
    category: "fashion",
    description: "Black, white and one strong red. Bold headings for streetwear and sneakers.",
    values: {
      storeTheme: { id: "nikey", colors: { background: "#ffffff", text: "#111111", accent: "#c8201f" } },
      storeDesign: { headingFont: "bebas", bodyFont: "inter", buttonShape: "square" },
      homepageSections: [section("marquee", { text: "New drop\nShop now", tone: "dark" }), section("product_row", { heading: "Latest drop", source: "newest", limit: 8, ctaLabel: "Shop all", ctaHref: "products" })],
    },
  },
  {
    id: "glow",
    name: "Glow",
    category: "beauty",
    description: "Soft and calm, with room for before-and-after photos and a simple routine in steps.",
    values: {
      storeTheme: null,
      accentColor: "#9c4a5b",
      storeDesign: { headingFont: "playfair", bodyFont: "dm-sans", buttonShape: "pill" },
      heroHeading: "Care that feels simple",
      heroSupportingText: "Find the products that fit your skin and your day.",
      heroPrimaryButtonText: "Shop now",
      heroPrimaryButtonLink: "products",
      heroTextAlignment: "center",
      homepageSections: [
        section("featured_products", { eyebrow: "", heading: "Favourites", subtitle: "", limit: 4 }),
        section("steps", { heading: "Your routine", body: "", items: steps("Cleanse", "Treat", "Moisturise"), tone: "soft" }),
        section("before_after", { heading: "See the difference", body: "", beforeImage: "", afterImage: "", beforeLabel: "Before", afterLabel: "After" }),
        section("testimonials", { heading: "What customers say", source: "store", items: [] }),
        faq(),
      ],
    },
  },
  {
    id: "ghar",
    name: "Ghar",
    category: "home",
    description: "Warm and quiet, with category cards first. For furniture, bedding and decor.",
    values: {
      storeTheme: null,
      accentColor: "#5b6b4a",
      storeDesign: { headingFont: "manrope", bodyFont: "manrope", buttonShape: "rounded" },
      heroHeading: "Make every room yours",
      heroSupportingText: "Pieces for living rooms, bedrooms and kitchens.",
      heroPrimaryButtonText: "Browse products",
      heroPrimaryButtonLink: "products",
      homepageSections: [
        section("image_cards", { heading: "Shop by room", items: cards("Living room", "Bedroom", "Kitchen") }),
        section("featured_products", { heading: "Picked for you", subtitle: "", limit: 8 }),
        section("split_feature", { heading: "Good to know", body: "Write about sizes, materials or how you deliver large items.", imageUrl: "", imagePosition: "left", ctaLabel: "", ctaHref: "" }),
        section("gallery", { heading: "In real homes", items: [{ image: "", text: "", href: "" }] }),
      ],
    },
  },
  {
    id: "taza",
    name: "Taza",
    category: "food",
    description: "Cream and leaf green for dry fruit, honey, spices and other pantry goods.",
    values: {
      storeTheme: { id: "meva", colors: { background: "#f6f3e8", text: "#1f2a1c", accent: "#3f6b35" } },
      storeDesign: { headingFont: "playfair", bodyFont: "dm-sans", buttonShape: "rounded" },
      homepageSections: [section("steps", { heading: "How to order", body: "", items: steps("Choose your weight", "Enter your address", "Receive your parcel") }), faq()],
    },
  },
  {
    id: "volt",
    name: "Volt",
    category: "electronics",
    description: "Clear and technical, with sale items, a table for details and questions up front.",
    values: {
      storeTheme: null,
      accentColor: "#1f5fbf",
      storeDesign: { headingFont: "inter", bodyFont: "inter", buttonShape: "rounded" },
      heroHeading: "Tech that does the job",
      heroSupportingText: "Compare, choose and order in a few minutes.",
      heroPrimaryButtonText: "See products",
      heroPrimaryButtonLink: "products",
      homepageSections: [
        section("product_row", { heading: "On sale", source: "sale", limit: 8, ctaLabel: "", ctaHref: "" }),
        section("featured_products", { heading: "All-round picks", subtitle: "", limit: 8 }),
        section("size_table", { heading: "Compare", body: "", rows: "Model | Battery | Weight\n | | \n | | " }),
        faq("Before you buy"),
      ],
    },
  },
  {
    id: "nanha",
    name: "Nanha",
    category: "kids",
    description: "Friendly, round and colourful. For children's clothes and toys.",
    values: {
      storeTheme: null,
      accentColor: "#c2491d",
      storeDesign: { headingFont: "poppins", bodyFont: "poppins", buttonShape: "pill" },
      heroHeading: "Little things, big smiles",
      heroSupportingText: "Clothes and toys for every age.",
      heroPrimaryButtonText: "Start shopping",
      heroPrimaryButtonLink: "products",
      heroTextAlignment: "center",
      homepageSections: [
        section("image_cards", { heading: "Shop by age", items: cards("0 to 2 years", "3 to 6 years", "7 years and up") }),
        section("product_row", { heading: "New in", source: "newest", limit: 8, ctaLabel: "See all", ctaHref: "products", tone: "soft" }),
        section("testimonials", { heading: "What parents say", source: "store", items: [] }),
      ],
    },
  },
];

/** What the card in the marketplace shows. Same shape as themeLook() in the API. */
export const packageLook = (v) => ({
  storeTheme: v.storeTheme,
  colors: v.storeTheme?.colors || {},
  accentColor: v.accentColor || "",
  storeDesign: v.storeDesign || {},
  heroEnabled: v.heroEnabled !== false,
  heroHeading: v.heroHeading || "",
  heroImage: "",
  sections: v.homepageSections.map((s) => s.type),
});

/** A package as an unpublished theme of this store. The shop's own menus, announcement, and page notes stay. */
export function packageValues(settings = {}, pack = {}) {
  const pages = { ...(settings.storePages || {}) };
  for (const [id, fields] of Object.entries(pack.storePages || {})) pages[id] = { ...pages[id], ...fields };
  const { branding: _branding, ...look } = pack;
  return valuesFromSettings({
    ...look,
    storeMenu: settings.storeMenu,
    announcementEnabled: settings.announcementEnabled,
    announcements: settings.announcements,
    storePages: pages,
    themeContent: { ...(settings.themeContent || {}), ...(pack.themeContent || {}) },
  });
}
