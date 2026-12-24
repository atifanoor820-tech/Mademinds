/*
 * Store pages next to the home page that the merchant can edit in Online store → Themes. The editor builds its
 * form from this list and the storefront reads the result with pageSettings(). Saved in settings.storePages; only
 * what differs from the default is stored.
 */
const text = (key, label, fallback, extra) => ({ key, label, default: fallback, ...extra });
const toggle = (key, label, fallback = true) => ({ key, label, default: fallback, kind: "toggle" });
const choice = (key, label, options, fallback) => ({ key, label, default: fallback, kind: "choice", options: options.map(([id, name]) => ({ id, label: name })) });

export const STORE_PAGES = [
  {
    id: "products",
    label: "Products page",
    fields: [
      text("heading", "Heading", "All products"),
      text("text", "Text under heading", "", { long: true }),
      choice("columns", "Products per row (computer)", [["2", "2"], ["3", "3"], ["4", "4"]], "4"),
      choice("imageShape", "Photo shape", [["portrait", "Tall"], ["square", "Square"], ["landscape", "Wide"]], "portrait"),
      toggle("showSearch", "Search box"),
      toggle("showFilters", "Category buttons"),
      toggle("showSort", "Sort menu"),
      toggle("showStock", "Stock label on products (“Only 3 left” when it is low)"),
      toggle("showWishlist", "Wishlist: a heart on every product and the saved list in the menu"),
      toggle("showNewsletter", "Email sign-up at the bottom of every page"),
    ],
  },
  {
    id: "product",
    label: "Product page",
    fields: [
      choice("imageSide", "Photo side", [["left", "Left"], ["right", "Right"]], "left"),
      text("addText", "Cart button", "Add to cart"),
      toggle("showBuyNow", "Show the buy button"),
      text("buyText", "Buy button", "Buy now"),
      text("note", "Note under the buttons", "", { long: true, hint: "For example your exchange rule or size help." }),
      toggle("showSavings", "Show how much the shopper saves"),
      toggle("showStock", "Show how many are left (“Only 3 left” when it is low)"),
      toggle("showStockAlert", "“Tell me when it is back” on sold-out products"),
      toggle("showStickyBar", "Buy bar at the bottom on phones"),
      toggle("showSizeChart", "Size chart next to the sizes"),
      text("sizeChartText", "Size chart for all products with sizes", "", { long: true, hint: "One row per line, with | between the columns. The first line is the header, for example: Size | Chest | Length. A product can have its own chart on its edit page." }),
      toggle("showTrust", "Trust badges under the buttons"),
      text("trustText", "Your own trust badges", "", { long: true, hint: "One per line, for example: 7-day exchange. Cash on delivery, secure payment and free delivery appear by themselves when your store has them. Also used in the cart and at checkout." }),
      toggle("showReviews", "Customer reviews"),
      toggle("showReviewForm", "Shoppers can write a review"),
      toggle("showQuestions", "Questions and answers"),
      toggle("showRelated", "More products below"),
      text("relatedHeading", "Heading for more products", "You may also like"),
      toggle("showRecent", "Recently viewed products"),
      text("recentHeading", "Heading for recently viewed", "Recently viewed"),
    ],
  },
  {
    id: "cart",
    label: "Cart",
    fields: [
      text("heading", "Heading", "Your cart"),
      text("note", "Note above the checkout button", "", { long: true }),
      text("checkoutText", "Checkout button", "Checkout"),
      toggle("showSideCart", "Open the cart at the side when something is added"),
      toggle("showFreeDelivery", "Free delivery progress bar"),
      toggle("showTrust", "Trust badges"),
      toggle("showCoupon", "Discount code box"),
      text("emptyText", "Text when the cart is empty", "Your cart is empty."),
      text("emptyButton", "Button when the cart is empty", "Start shopping"),
    ],
  },
  {
    id: "checkout",
    label: "Checkout",
    fields: [
      text("heading", "Heading", "Checkout"),
      text("note", "Note at the top", "", { long: true }),
      text("buttonText", "Order button", "Place order", { hint: "Online payments always say “Continue to payment”." }),
      toggle("showCoupon", "Discount code box"),
      toggle("showGiftCard", "Gift card box"),
      toggle("showOrderNote", "Order note box"),
      toggle("showOptIn", "Box to agree to offers by email (not ticked)"),
      toggle("showCities", "Suggest cities while typing"),
      toggle("showTotal", "Order total on the button"),
      toggle("showTrust", "Trust badges"),
    ],
  },
  {
    id: "thanks",
    label: "Thank you page",
    fields: [
      text("heading", "Heading", "Thank you! Order placed."),
      text("text", "Message", "", { long: true }),
      text("buttonText", "Tracking button", "Track your order"),
    ],
  },
];
export const STORE_PAGE_BY_ID = Object.fromEntries(STORE_PAGES.map((p) => [p.id, p]));

/** What the merchant saved for one page, with defaults for everything left alone. */
export function pageSettings(store, id) {
  const own = store?.storePages?.[id] || {};
  return Object.fromEntries(
    STORE_PAGE_BY_ID[id].fields.map((f) => {
      const v = own[f.key];
      if (f.kind === "toggle") return [f.key, typeof v === "boolean" ? v : f.default];
      if (f.kind === "choice") return [f.key, f.options.some((o) => o.id === v) ? v : f.default];
      return [f.key, (typeof v === "string" && v.trim()) || f.default];
    }),
  );
}
