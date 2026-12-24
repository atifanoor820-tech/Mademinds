/* Email campaigns: what a merchant can put in one, who can get it, and the starting points. The API checks the same shapes. */
export const BLOCKS = [
  { type: "heading", label: "Heading", make: () => ({ type: "heading", text: "", align: "left" }) },
  { type: "text", label: "Text", make: () => ({ type: "text", text: "", align: "left" }) },
  { type: "image", label: "Picture", make: () => ({ type: "image", url: "", alt: "", href: "" }) },
  { type: "products", label: "Products", make: () => ({ type: "products", productIds: [] }) },
  { type: "button", label: "Button", make: () => ({ type: "button", label: "Shop now", href: "products" }) },
  { type: "coupon", label: "Discount code", make: () => ({ type: "coupon", code: "", text: "" }) },
  { type: "divider", label: "Line", make: () => ({ type: "divider" }) },
];
export const BLOCK_LABEL = Object.fromEntries(BLOCKS.map((b) => [b.type, b.label]));

export const AUDIENCES = [
  { id: "subscribers", label: "Everyone who subscribed", hint: "Sign-up form, checkout box and customers who agreed." },
  { id: "customers", label: "Customers who ordered", hint: "At least one order." },
  { id: "repeat", label: "Repeat customers", hint: "Two orders or more." },
  { id: "vip", label: "Best customers", hint: "Five orders or more." },
  { id: "lapsed", label: "Have not ordered for 60 days", hint: "They bought before, but not in the last 60 days." },
  { id: "wishlist", label: "Have a wishlist", hint: "Signed-in shoppers with saved products." },
];
export const AUDIENCE_LABEL = Object.fromEntries(AUDIENCES.map((a) => [a.id, a.label]));

const block = (type, values = {}) => ({ ...BLOCKS.find((b) => b.type === type).make(), ...values });

/** Texts promise nothing the shop has not set up: codes and products are left for the merchant to fill in. */
export const CAMPAIGN_TEMPLATES = [
  {
    id: "new",
    name: "New products",
    desc: "Show what just came in",
    audience: "subscribers",
    subject: "New at {{store_name}}",
    preheader: "Have a look before your size is gone.",
    blocks: () => [block("image"), block("heading", { text: "Just in", align: "center" }), block("text", { text: "Hi {{customer_name}},\n\nOur new pieces are here. These are the ones we like most.", align: "center" }), block("products"), block("button", { label: "See everything new" })],
  },
  {
    id: "sale",
    name: "Sale",
    desc: "A discount with a code",
    audience: "subscribers",
    subject: "Our sale has started",
    preheader: "Your code is inside.",
    blocks: () => [block("heading", { text: "The sale is on", align: "center" }), block("text", { text: "Hi {{customer_name}},\n\nUse this code at checkout. ", align: "center" }), block("coupon", { text: "Your code" }), block("products"), block("button", { label: "Shop the sale" })],
  },
  {
    id: "winback",
    name: "We miss you",
    desc: "For customers who have not ordered lately",
    audience: "lapsed",
    subject: "{{customer_name}}, it has been a while",
    preheader: "See what is new since your last order.",
    blocks: () => [block("heading", { text: "It has been a while" }), block("text", { text: "Hi {{customer_name}},\n\nThank you for shopping with us before. A lot is new since your last visit, and we would love to have you back." }), block("products"), block("button", { label: "See what is new" })],
  },
  {
    id: "festival",
    name: "Eid or festival",
    desc: "Greeting and a gift idea",
    audience: "subscribers",
    subject: "Eid Mubarak from {{store_name}}",
    preheader: "Warm wishes, and a few ideas for gifts.",
    blocks: () => [block("image"), block("heading", { text: "Eid Mubarak", align: "center" }), block("text", { text: "Dear {{customer_name}},\n\nWe wish you and your family a joyful Eid. If you are still looking for a gift, here are a few ideas.", align: "center" }), block("products"), block("button", { label: "Find a gift" })],
  },
  { id: "blank", name: "Blank", desc: "Start with an empty email", audience: "subscribers", subject: "", preheader: "", blocks: () => [block("heading"), block("text")] },
];
