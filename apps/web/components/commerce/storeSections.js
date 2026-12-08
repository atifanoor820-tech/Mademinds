/*
 * Components a merchant can add to the home page, in any theme: what the store editor shows for each.
 * Rendered by themes/mm-components.js (the first six have their own look in the default design: StorefrontViews).
 */
const TEXT = { key: "heading", label: "Heading" };
const EYEBROW = { key: "eyebrow", label: "Small text above heading" };
const BODY = { key: "body", label: "Text", kind: "long" };
const BUTTON = [
  { key: "ctaLabel", label: "Button text" },
  { key: "ctaHref", label: "Button link", kind: "link" },
];
const IMAGE = { key: "imageUrl", label: "Image", kind: "image" };
const PHOTO = { key: "image", label: "Photo", kind: "image" };
const choice = (key, label, options) => ({ key, label, kind: "choice", options: options.map(([id, name]) => ({ id, label: name })) });
const TONE = choice("tone", "Background", [["", "Page colour"], ["soft", "Soft"], ["accent", "Accent colour"], ["dark", "Text colour"]]);
const TITLE_TEXT = [
  { key: "title", label: "Title" },
  { key: "text", label: "Text", kind: "long" },
];

export const SECTION_GROUPS = ["Products", "Photos & video", "Text", "Trust", "Offers & contact"];

export const SECTION_TYPES = [
  {
    type: "featured_products",
    group: "Products",
    label: "Product grid",
    desc: "Your live products with prices",
    fields: [EYEBROW, TEXT, { key: "subtitle", label: "Text", kind: "long" }, { key: "limit", label: "Products to show", kind: "number" }],
    create: () => ({ eyebrow: "", heading: "Featured products", subtitle: "", limit: 8 }),
  },
  {
    type: "product_row",
    group: "Products",
    label: "Product slider",
    desc: "New, on sale or one collection, in a row",
    fields: [EYEBROW, TEXT, { key: "source", label: "Products", kind: "products" }, { key: "limit", label: "Products to show", kind: "number" }, ...BUTTON, TONE],
    create: () => ({ heading: "New in", source: "newest", limit: 8, ctaLabel: "", ctaHref: "products" }),
  },
  {
    type: "image_cards",
    group: "Products",
    label: "Category cards",
    desc: "Photo cards that link to collections or pages",
    fields: [EYEBROW, TEXT, BODY, TONE],
    items: { label: "Card", fields: [PHOTO, { key: "title", label: "Name" }, { key: "text", label: "Small text" }, { key: "href", label: "Link", kind: "link" }] },
    create: () => ({ heading: "Shop by category", items: [1, 2, 3].map((n) => ({ image: "", title: `Category ${n}`, text: "", href: "products" })) }),
  },
  {
    type: "slideshow",
    group: "Photos & video",
    label: "Slideshow",
    desc: "Large photos with text, one after another",
    fields: [{ key: "autoplay", label: "Change slides by itself", kind: "toggle" }],
    items: { label: "Slide", fields: [PHOTO, TEXT, { key: "text", label: "Text", kind: "long" }, ...BUTTON] },
    create: () => ({ autoplay: true, items: [{ image: "", heading: "", text: "", ctaLabel: "Shop now", ctaHref: "products" }] }),
  },
  {
    type: "split_feature",
    group: "Photos & video",
    label: "Image with text",
    desc: "Photo beside a short story and button",
    fields: [IMAGE, choice("imagePosition", "Image side", [["left", "Left"], ["right", "Right"]]), EYEBROW, TEXT, BODY, ...BUTTON],
    create: () => ({ eyebrow: "", heading: "Tell your story", body: "Share what makes your products special.", imageUrl: "", imagePosition: "left", ctaLabel: "Shop now", ctaHref: "#catalog" }),
  },
  {
    type: "promo_banner",
    group: "Photos & video",
    label: "Wide banner",
    desc: "Full-width photo for a launch or offer",
    fields: [IMAGE, EYEBROW, TEXT, BODY, ...BUTTON],
    create: () => ({ eyebrow: "", heading: "New collection", body: "", imageUrl: "", ctaLabel: "Shop now", ctaHref: "#catalog" }),
  },
  {
    type: "gallery",
    group: "Photos & video",
    label: "Photo gallery",
    desc: "Lookbook or Instagram-style grid",
    fields: [EYEBROW, TEXT, BODY, ...BUTTON, TONE],
    items: { label: "Photo", fields: [PHOTO, { key: "text", label: "What it shows" }, { key: "href", label: "Link", kind: "link" }] },
    create: () => ({ heading: "Gallery", items: [{ image: "", text: "", href: "" }] }),
  },
  {
    type: "video",
    group: "Photos & video",
    label: "Video",
    desc: "YouTube, Vimeo or your own file",
    fields: [{ key: "videoUrl", label: "Video link", dir: "ltr", hint: "YouTube, Vimeo or a link ending in .mp4" }, { ...IMAGE, label: "Cover photo (only for .mp4)" }, EYEBROW, TEXT, BODY, TONE],
    create: () => ({ heading: "", body: "", videoUrl: "" }),
  },
  {
    type: "before_after",
    group: "Photos & video",
    label: "Before and after",
    desc: "Two photos with a slider between them",
    fields: [TEXT, BODY, { key: "beforeImage", label: "Before photo", kind: "image" }, { key: "afterImage", label: "After photo", kind: "image" }, { key: "beforeLabel", label: "Before label" }, { key: "afterLabel", label: "After label" }, TONE],
    create: () => ({ heading: "See the difference", body: "", beforeImage: "", afterImage: "", beforeLabel: "Before", afterLabel: "After" }),
  },
  {
    type: "rich_text",
    group: "Text",
    label: "Text",
    desc: "Centred heading and paragraph",
    fields: [EYEBROW, TEXT, BODY, ...BUTTON],
    create: () => ({ eyebrow: "", heading: "About us", body: "Write a few lines about your brand.", ctaLabel: "", ctaHref: "" }),
  },
  {
    type: "faq_preview",
    group: "Text",
    label: "Questions (FAQ)",
    desc: "Answers that open on click",
    fields: [TEXT, { key: "subtitle", label: "Text", kind: "long" }],
    items: { label: "Question", fields: [{ key: "q", label: "Question" }, { key: "a", label: "Answer", kind: "long" }] },
    create: () => ({ heading: "Common questions", subtitle: "", items: [{ q: "How can I contact you?", a: "" }] }),
  },
  {
    type: "steps",
    group: "Text",
    label: "Steps",
    desc: "How to order, how it is made",
    fields: [EYEBROW, TEXT, BODY, TONE],
    items: { label: "Step", fields: TITLE_TEXT },
    create: () => ({ heading: "How to order", items: ["Choose your product", "Enter your address", "Receive your order"].map((title) => ({ title, text: "" })) }),
  },
  {
    type: "size_table",
    group: "Text",
    label: "Size chart",
    desc: "Table for sizes or details",
    fields: [TEXT, BODY, { key: "rows", label: "Table", kind: "long", rows: 6, dir: "auto", hint: "One row per line, with | between the columns. The first line is the header." }, TONE],
    create: () => ({ heading: "Size chart", body: "", rows: "Size | Chest | Length\nS | \nM | \nL | " }),
  },
  {
    type: "marquee",
    group: "Text",
    label: "Running text",
    desc: "Words that move across the page",
    fields: [{ key: "text", label: "Texts", kind: "long", hint: "One per line" }, TONE],
    create: () => ({ text: "New collection\nShop now", tone: "accent" }),
  },
  {
    type: "testimonials",
    group: "Trust",
    label: "Customer reviews",
    desc: "Your approved reviews, or ones you type in",
    fields: [EYEBROW, TEXT, choice("source", "Reviews", [["store", "Approved reviews from my store"], ["own", "I will type them in"]]), TONE],
    items: {
      label: "Review",
      when: (s) => s.source === "own",
      fields: [{ key: "text", label: "What they said", kind: "long" }, { key: "name", label: "Customer name" }, { key: "note", label: "Small text (city, product)" }, choice("stars", "Stars", [["", "No stars"], ["5", "5"], ["4", "4"], ["3", "3"], ["2", "2"], ["1", "1"]])],
    },
    create: () => ({ heading: "What customers say", source: "store", items: [] }),
  },
  {
    type: "pillars",
    group: "Trust",
    label: "Highlights",
    desc: "Three reasons to shop with you",
    fields: [TEXT],
    items: { label: "Highlight", fields: TITLE_TEXT },
    create: () => ({ heading: "Why shop with us", items: [1, 2, 3].map((n) => ({ title: `Reason ${n}`, text: "" })) }),
  },
  {
    type: "stats",
    group: "Trust",
    label: "Numbers",
    desc: "Big figures about your shop",
    fields: [EYEBROW, TEXT, BODY, TONE],
    items: { label: "Number", fields: [{ key: "title", label: "Number" }, { key: "text", label: "What it stands for" }] },
    create: () => ({ heading: "", items: [{ title: "", text: "" }] }),
  },
  {
    type: "logos",
    group: "Trust",
    label: "Logos",
    desc: "Brands, payment or delivery partners",
    fields: [TEXT, TONE],
    items: { label: "Logo", fields: [{ ...PHOTO, label: "Logo" }, { key: "text", label: "Name" }, { key: "href", label: "Link", kind: "link" }] },
    create: () => ({ heading: "", items: [{ image: "", text: "", href: "" }] }),
  },
  {
    type: "countdown",
    group: "Offers & contact",
    label: "Countdown",
    desc: "Clock until a sale or launch",
    fields: [EYEBROW, TEXT, BODY, { key: "endsAt", label: "Ends on", kind: "datetime" }, ...BUTTON, { key: "endedText", label: "Text after it ends", hint: "Leave empty to hide the section." }, TONE],
    create: () => ({ heading: "", body: "", endsAt: "", ctaLabel: "Shop now", ctaHref: "products", endedText: "", tone: "accent" }),
  },
  {
    type: "newsletter",
    group: "Offers & contact",
    label: "Email sign-up",
    desc: "Collects emails under Customers → Subscribers",
    fields: [EYEBROW, TEXT, BODY, { key: "placeholder", label: "Text in the box" }, { key: "buttonText", label: "Button text" }, { key: "thanksText", label: "Message after signing up" }, TONE],
    create: () => ({ heading: "Stay in touch", body: "Be the first to hear about new products.", placeholder: "Your email", buttonText: "Subscribe", thanksText: "Thank you! You are on the list.", tone: "soft" }),
  },
  {
    type: "contact",
    group: "Offers & contact",
    label: "Contact & WhatsApp",
    desc: "Number, address, hours and chat button",
    fields: [
      TEXT,
      BODY,
      { key: "whatsapp", label: "WhatsApp number", dir: "ltr", hint: "With country code, for example +92 300 1234567" },
      { key: "message", label: "Message already typed in WhatsApp" },
      { key: "floating", label: "WhatsApp button in the corner", kind: "toggle" },
      { key: "phone", label: "Phone", dir: "ltr" },
      { key: "email", label: "Email", dir: "ltr" },
      { key: "address", label: "Address", kind: "long" },
      { key: "hours", label: "Opening hours" },
      TONE,
    ],
    create: () => ({ heading: "Contact us", body: "", whatsapp: "", message: "", floating: true, phone: "", email: "", address: "", hours: "" }),
  },
];
export const SECTION_BY_TYPE = Object.fromEntries(SECTION_TYPES.map((t) => [t.type, t]));

export const newSectionId = () => `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
export const createSection = (type) => ({ id: newSectionId(), type, visible: true, ...SECTION_BY_TYPE[type].create() });

/** Drag and drop: which of the stacked boxes ({ id, top, bottom }) a drop at height y goes before (null = the end). */
export function dropTarget(boxes, y) {
  const i = boxes.findIndex((b) => y < (b.top + b.bottom) / 2);
  if (i === 0) return { before: boxes[0].id, y: boxes[0].top };
  if (i === -1) return { before: null, y: boxes[boxes.length - 1].bottom };
  return { before: boxes[i].id, y: (boxes[i - 1].bottom + boxes[i].top) / 2 };
}

/** The list with `section` placed before the section `before` (null = last). The same list when nothing moves. */
export function placeSection(list, section, before) {
  if (before === section.id) return list;
  const rest = list.filter((s) => s.id !== section.id);
  const at = before === null ? -1 : rest.findIndex((s) => s.id === before);
  const next = at === -1 ? [...rest, section] : [...rest.slice(0, at), section, ...rest.slice(at)];
  return next.length === list.length && next.every((s, i) => s === list[i]) ? list : next;
}
