import { countryName } from "./countries.js";

/*
 * Refund, shipping, privacy and terms pages written from a short form. Every fact comes from the form or from what the
 * store really uses, so a page never promises something the merchant did not choose.
 */
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const p = (...lines) => lines.filter(Boolean).map((l) => `<p>${l}</p>`).join("\n");
const ul = (items) => `<ul>\n${items.filter(Boolean).map((i) => `  <li>${i}</li>`).join("\n")}\n</ul>`;
const h = (text) => `<h2>${text}</h2>`;
const days = (v) => `${Number(v)} ${Number(v) === 1 ? "day" : "days"}`;
const andList = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

const PIXELS = { metaPixelId: "Meta (Facebook and Instagram)", tiktokPixelId: "TikTok", googleAdsId: "Google Ads", analyticsMeasurementId: "Google Analytics" };
const PAYMENTS = { cod: "cash on delivery", bank_transfer: "bank transfer", online: "online payment" };

/** Starting values from the store as shoppers see it (public store API). What is not known stays empty for the merchant to fill in. */
export function policyDefaults(store = {}) {
  return {
    name: String(store.branding?.brandName || store.name || ""),
    email: String(store.supportEmail || ""),
    phone: String(store.supportPhone || ""),
    address: "",
    country: store.countryCode ? countryName(store.countryCode) : "",
    acceptsReturns: true,
    returnDays: "7",
    returnCost: "customer", // customer | store
    refundTo: "original", // original | credit | exchange
    refundDays: "7",
    saleItems: true,
    dispatchDays: "2",
    deliveryTime: String(store.shipping?.estimatedDeliveryWindow || "3–5 business days"),
    trackers: Object.keys(PIXELS).filter((k) => store.trackingPixels?.[k]).map((k) => PIXELS[k]),
  };
}

function contact(f) {
  const ways = [f.email && `email <a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`, f.phone && `call or message ${esc(f.phone)}`].filter(Boolean);
  return `${h("Contact us")}\n${p(ways.length ? `Questions? You can ${ways.join(" or ")}.` : "Questions? Write to us through the contact details in our store.", f.address && `${esc(f.name)}, ${esc(f.address)}`)}`;
}

function refund(f) {
  const name = esc(f.name);
  if (!f.acceptsReturns) {
    return [
      p(`${name} does not take back items because you changed your mind. If something is wrong with your order, we will put it right.`),
      h("Damaged, faulty or wrong items"),
      p(`Tell us within ${days(f.returnDays)} after delivery and send photos of the item and the parcel. We will replace the item or give your money back, and we pay for the delivery.`, "Rights you have by law stay as they are."),
      contact(f),
    ].join("\n");
  }
  const back = {
    original: `We send your money back within ${days(f.refundDays)} after the item reaches us, the same way you paid. Orders paid in cash are refunded by bank transfer or another way we agree on with you.`,
    credit: `You get store credit for the price of the item within ${days(f.refundDays)} after it reaches us.`,
    exchange: `You can exchange the item for another size, colour or product. We send the new item within ${days(f.refundDays)} after yours reaches us.`,
  }[f.refundTo];
  return [
    p(`You can send items back within ${days(f.returnDays)} after delivery.`),
    h("What we take back"),
    ul(["Unused items, in the condition you received them", "With labels and in the original packaging", "With your order number", !f.saleItems && "Sale items cannot be returned, unless they are damaged or faulty"]),
    h("How to return an item"),
    ul(["Start your return on our <a href=\"/returns\">returns page</a> with your order number, or contact us.", "Wait for our answer before you send the item.", f.returnCost === "store" ? "We pay for the return delivery." : "You pay for the return delivery, unless the item is damaged, faulty or not what you ordered."]),
    h(f.refundTo === "original" ? "Refunds" : f.refundTo === "credit" ? "Store credit" : "Exchanges"),
    p(back),
    h("Damaged, faulty or wrong items"),
    p(`Contact us with photos as soon as you can. We will replace the item or give your money back, and we pay for the delivery.`, "Rights you have by law stay as they are."),
    contact(f),
  ].join("\n");
}

const shipping = (f) =>
  [
    h("When we send your order"),
    p(`We usually hand your order to the courier within ${days(f.dispatchDays)}, not counting weekends and public holidays.`),
    h("Delivery time"),
    p(`Delivery usually takes ${esc(f.deliveryTime)} after that. Remote areas can take longer.`),
    h("Delivery cost"),
    p("The price depends on your address and your order. You see it at checkout before you place the order."),
    h("Track your order"),
    p('When your parcel is on its way, you can follow it on our <a href="/track">tracking page</a> with your order number.'),
    h("If something goes wrong"),
    p("Please check your address and phone number before you order. If the courier cannot reach you, we will contact you. If your parcel is late, lost or damaged, tell us and we will sort it out with the courier."),
    contact(f),
  ].join("\n");

function privacy(f, { payments = [] } = {}) {
  const trackers = f.trackers.map(esc);
  return [
    p(`This page explains what ${esc(f.name)}${f.country ? ` (${esc(f.country)})` : ""} does with your personal data.`),
    h("What we collect"),
    ul([
      "Your name, phone number, email and delivery address, when you order or contact us",
      "What you ordered and how you chose to pay",
      "Your account details, saved addresses and wishlist, if you make an account",
      "Your contact details and cart, if you start the checkout but do not finish it",
      "Which pages of our store are visited, on what kind of device",
      "Reviews, photos and questions you send us",
    ]),
    h("What we use it for"),
    ul([
      "To deliver your order, tell you about it and handle returns",
      "To answer your questions",
      "To remind you of a cart you left. Each reminder has a link to stop them",
      "To send you offers, only if you agreed. Every email has a link to unsubscribe",
      "To improve our store and prevent fraud",
    ]),
    h("Who gets it"),
    ul([
      "Couriers, to deliver your parcel",
      payments.includes("online") && "The payment provider, when you pay online. We do not see or keep your card number",
      "The companies that run our store software, hosting and messages for us",
      trackers.length > 0 && `${andList(trackers)}, to measure visits and show our ads to the right people`,
      "Authorities, when the law requires it",
    ]),
    p("We do not sell your data."),
    h("Cookies and browser storage"),
    p(`Our store saves things in your browser so it works: your cart, your language and whether you are signed in.${trackers.length ? ` ${andList(trackers)} may also set cookies.` : ""}`),
    h("How long we keep it"),
    p("We keep orders for as long as tax and accounting rules require. We delete other data when we no longer need it, or when you ask us to and no law stops us."),
    h("Your rights"),
    p("You can ask us what we know about you, and ask us to correct or delete it."),
    contact(f),
  ].join("\n");
}

function terms(f, { payments = [] } = {}) {
  const ways = payments.map((m) => PAYMENTS[m]).filter(Boolean);
  return [
    p(`These terms apply when you order from ${esc(f.name)}.`),
    h("Orders"),
    p("Your order is a request to buy. It is agreed when we confirm it or send it. If we cannot deliver an item, or a price was clearly wrong, we tell you and give back what you paid."),
    h("Prices and payment"),
    p(`You see the full price, with delivery, before you place the order.${ways.length ? ` You can pay by ${andList(ways)}.` : ""}`),
    h("Products"),
    p("We show our products as exactly as we can. Colours can look a little different on your screen."),
    h("Delivery and returns"),
    p('Our <a href="shipping-policy">shipping policy</a> and <a href="refund-policy">refund policy</a> explain how delivery and returns work.'),
    h("Your account"),
    p("Keep your password to yourself. Tell us if you think someone else uses your account."),
    h("Our content"),
    p(`Texts and pictures in this store belong to ${esc(f.name)} or its partners. Please ask before you use them.`),
    f.country && `${h("Law")}\n${p(`The law of ${esc(f.country)} applies. Rights that protect you as a consumer stay as they are.`)}`,
    contact(f),
  ]
    .filter(Boolean)
    .join("\n");
}

export const POLICIES = [
  { handle: "refund-policy", title: "Refund policy", write: refund, about: (f) => `Returns, exchanges and refunds at ${f.name}.` },
  { handle: "shipping-policy", title: "Shipping policy", write: shipping, about: (f) => `Delivery times, costs and tracking at ${f.name}.` },
  { handle: "privacy-policy", title: "Privacy policy", write: privacy, about: (f) => `What ${f.name} does with your personal data.` },
  { handle: "terms-of-service", title: "Terms of service", write: terms, about: (f) => `The terms for orders at ${f.name}.` },
];

/** What is still missing in the form, or "". */
export function policyProblem(f) {
  if (!f.name.trim()) return "Write your shop's name.";
  if (!f.email.trim() && !f.phone.trim()) return "Add an email or a phone number, so customers can reach you.";
  for (const [key, label] of [["returnDays", "days to return"], ["refundDays", "days for the refund"], ["dispatchDays", "days until you send an order"]]) {
    if (!/^\d{1,3}$/.test(String(f[key]).trim()) || Number(f[key]) < 1) return `Write a number for the ${label}.`;
  }
  return f.deliveryTime.trim() ? "" : "Write how long delivery takes.";
}

/** A page ready to save. `store.payments`: the ways to pay that shoppers can choose. */
export function policyPage(handle, form, store = {}) {
  const policy = POLICIES.find((x) => x.handle === handle);
  return { title: policy.title, handle, bodyHtml: policy.write(form, store), seoTitle: `${policy.title} – ${form.name}`.slice(0, 160), seoDescription: policy.about(form).slice(0, 320) };
}
