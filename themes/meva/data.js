/* Meva — the full dry fruit catalogue. Prices are per kg in PKR. shelf = months it keeps after packing.
   season = months (0 = Jan) it is in stock; leave out for all year. kind/c = how the SVG art is drawn. */
window.MEVA = {
  brand: "Meva",
  currency: "Rs.",
  deliveryFree: 5000, deliveryFee: 250,
  giftSize: 9, giftGrams: 250, giftDeal: 500,
  cities: [
    { name: "Karachi", days: 1 }, { name: "Lahore", days: 2 }, { name: "Islamabad", days: 2 }, { name: "Rawalpindi", days: 2 },
    { name: "Faisalabad", days: 2 }, { name: "Multan", days: 3 }, { name: "Peshawar", days: 3 }, { name: "Quetta", days: 4 },
    { name: "Hyderabad", days: 2 }, { name: "Sialkot", days: 3 }, { name: "Gujranwala", days: 3 }, { name: "Other city", days: 4 },
  ],
  categories: [
    { id: "nuts",   name: "Nuts",         urdu: "میوہ جات" },
    { id: "dried",  name: "Dried fruits", urdu: "خشک پھل" },
    { id: "dates",  name: "Dates",        urdu: "کھجور" },
    { id: "seeds",  name: "Seeds",        urdu: "بیج" },
    { id: "mixes",  name: "Mixes",        urdu: "مکس" },
  ],
  items: [
    // ---- NUTS ----
    { id: "almond-kaghzi",  cat: "nuts",  name: "Kaghzi Almonds",        urdu: "کاغذی بادام",   price: 3200,  kind: "almond",    c: "#a8642e", origin: "Afghanistan", shelf: 9, badge: "Best seller" },
    { id: "almond-mamra",   cat: "nuts",  name: "Mamra Almonds",         urdu: "ممرہ بادام",    price: 9000,  kind: "almond",    c: "#8f4f22", origin: "Iran", shelf: 9, badge: "Premium" },
    { id: "cashew",         cat: "nuts",  name: "Cashews W240",          urdu: "کاجو",          price: 4800,  kind: "cashew",    c: "#efd9b0", origin: "India / Vietnam", shelf: 6, badge: "Best seller" },
    { id: "pistachio",      cat: "nuts",  name: "Roasted Pistachios",    urdu: "پستہ",          price: 6500,  kind: "pistachio", c: "#9cbf4f", c2: "#e7d3ad", origin: "Iran", shelf: 6 },
    { id: "walnut-kernel",  cat: "nuts",  name: "Walnut Kernels",        urdu: "اخروٹ گری",     price: 3800,  kind: "walnut",    c: "#b9894f", origin: "Chitral", shelf: 6, badge: "New crop", newCrop: [8, 9, 10, 11] },
    { id: "walnut-shell",   cat: "nuts",  name: "Walnuts in Shell",      urdu: "اخروٹ",         price: 1600,  kind: "walnutShell", c: "#c9a16a", origin: "Swat", shelf: 12, newCrop: [8, 9, 10, 11] },
    { id: "chilgoza",       cat: "nuts",  name: "Chilgoza Pine Nuts",    urdu: "چلغوزہ",        price: 12000, kind: "pine",      c: "#e9dcc0", c2: "#4a2e1f", origin: "Waziristan", shelf: 6, badge: "Seasonal", season: [9, 10, 11, 0, 1, 2] },
    { id: "peanut",         cat: "nuts",  name: "Roasted Peanuts",       urdu: "مونگ پھلی",     price: 900,   kind: "peanut",    c: "#d8b27a", origin: "Chakwal", shelf: 4 },
    { id: "hazelnut",       cat: "nuts",  name: "Hazelnuts",             urdu: "فندق",          price: 6000,  kind: "hazelnut",  c: "#8a5527", origin: "Turkey", shelf: 9 },
    { id: "pecan",          cat: "nuts",  name: "Pecans",                urdu: "پیکان",         price: 7000,  kind: "pecan",     c: "#7a3f1c", origin: "USA", shelf: 6 },
    { id: "macadamia",      cat: "nuts",  name: "Macadamia",             urdu: "میکاڈیمیا",     price: 9500,  kind: "macadamia", c: "#f0e2c2", origin: "Australia", shelf: 6, badge: "Premium" },
    { id: "brazil",         cat: "nuts",  name: "Brazil Nuts",           urdu: "برازیل نٹ",     price: 8000,  kind: "brazil",    c: "#e8d5b5", c2: "#6b4428", origin: "Bolivia", shelf: 6 },
    // ---- DRIED FRUITS ----
    { id: "raisin-green",   cat: "dried", name: "Green Raisins",         urdu: "سبز کشمش",      price: 1600,  kind: "raisin",    c: "#8a8f2a", origin: "Afghanistan", shelf: 12 },
    { id: "munakka",        cat: "dried", name: "Black Munakka",         urdu: "منقہ",          price: 1400,  kind: "raisin",    c: "#2b1a22", origin: "Quetta", shelf: 12 },
    { id: "raisin-golden",  cat: "dried", name: "Golden Raisins",        urdu: "سنہری کشمش",    price: 1800,  kind: "raisin",    c: "#c98b2c", origin: "Iran", shelf: 12 },
    { id: "anjeer",         cat: "dried", name: "Dried Figs (Anjeer)",   urdu: "انجیر",         price: 4200,  kind: "fig",       c: "#a0784a", origin: "Afghanistan", shelf: 9, badge: "Best seller" },
    { id: "khubani",        cat: "dried", name: "Dried Apricots",        urdu: "خوبانی",        price: 1800,  kind: "apricot",   c: "#e58a2a", origin: "Hunza", shelf: 9 },
    { id: "aloo-bukhara",   cat: "dried", name: "Prunes (Aloo Bukhara)", urdu: "آلو بخارا",     price: 1500,  kind: "prune",     c: "#3a1e2a", origin: "Quetta", shelf: 12 },
    { id: "cranberry",      cat: "dried", name: "Dried Cranberries",     urdu: "کرین بیری",     price: 3200,  kind: "berry",     c: "#b0182e", origin: "USA", shelf: 12 },
    { id: "shahtoot",       cat: "dried", name: "Dried Mulberries",      urdu: "شہتوت",         price: 2400,  kind: "berry",     c: "#c9b27e", origin: "Gilgit", shelf: 9 },
    { id: "cherry",         cat: "dried", name: "Dried Cherries",        urdu: "چیری",          price: 4500,  kind: "berry",     c: "#6e0f1c", origin: "Turkey", shelf: 9 },
    { id: "blueberry",      cat: "dried", name: "Dried Blueberries",     urdu: "بلیو بیری",     price: 6000,  kind: "berry",     c: "#2f2a55", origin: "Chile", shelf: 12, badge: "New" },
    { id: "khopra",         cat: "dried", name: "Dry Coconut (Khopra)",  urdu: "کھوپرا",        price: 1200,  kind: "coconut",   c: "#5a3a22", origin: "Sri Lanka", shelf: 6 },
    { id: "makhana",        cat: "dried", name: "Lotus Seeds (Makhana)", urdu: "پھول مکھانا",   price: 6000,  kind: "makhana",   c: "#f6efe0", origin: "India", shelf: 6 },
    { id: "mango",          cat: "dried", name: "Dried Mango",           urdu: "خشک آم",        price: 3500,  kind: "mango",     c: "#f0a020", origin: "Multan", shelf: 9 },
    { id: "kiwi",           cat: "dried", name: "Dried Kiwi",            urdu: "خشک کیوی",      price: 3000,  kind: "kiwi",      c: "#8ab33f", origin: "Thailand", shelf: 9 },
    { id: "pineapple",      cat: "dried", name: "Dried Pineapple",       urdu: "خشک انناس",     price: 2800,  kind: "pineapple", c: "#f2c94c", origin: "Thailand", shelf: 9 },
    // ---- DATES ----
    { id: "ajwa",           cat: "dates", name: "Ajwa Dates",            urdu: "عجوہ کھجور",    price: 4500,  kind: "date",      c: "#2a1410", origin: "Madinah", shelf: 12, badge: "Premium" },
    { id: "medjool",        cat: "dates", name: "Medjool Dates",         urdu: "مدجول",         price: 4000,  kind: "date",      c: "#6b2d14", origin: "Jordan", shelf: 12 },
    { id: "aseel",          cat: "dates", name: "Aseel Dates",           urdu: "اصیل کھجور",    price: 900,   kind: "date",      c: "#8a4a1c", origin: "Khairpur", shelf: 12 },
    { id: "kalmi",          cat: "dates", name: "Kalmi Dates",           urdu: "کلمی کھجور",    price: 2600,  kind: "date",      c: "#3c1a10", origin: "Madinah", shelf: 12 },
    // ---- SEEDS ----
    { id: "pumpkin-seed",   cat: "seeds", name: "Pumpkin Seeds",         urdu: "کدو کے بیج",    price: 3500,  kind: "seed",      c: "#5e8a3a", origin: "China", shelf: 6 },
    { id: "sunflower-seed", cat: "seeds", name: "Sunflower Seeds",       urdu: "سورج مکھی بیج", price: 1800,  kind: "seed",      c: "#cfc6a8", origin: "Pakistan", shelf: 6 },
    { id: "magaz",          cat: "seeds", name: "Watermelon Magaz",      urdu: "مغز تربوز",     price: 4000,  kind: "seed",      c: "#efe6cf", origin: "Pakistan", shelf: 6 },
    { id: "chia",           cat: "seeds", name: "Chia Seeds",            urdu: "چیا سیڈز",      price: 2200,  kind: "tiny",      c: "#4a4a4a", origin: "Mexico", shelf: 18 },
    { id: "flax",           cat: "seeds", name: "Flax Seeds (Alsi)",     urdu: "السی",          price: 900,   kind: "tiny",      c: "#8a5a2a", origin: "Pakistan", shelf: 12 },
    { id: "char-magaz",     cat: "seeds", name: "Char Magaz",            urdu: "چار مغز",       price: 3800,  kind: "seedmix",   c: "#efe6cf", origin: "Pakistan", shelf: 6 },
    // ---- MIXES ----
    { id: "mewa-mix",       cat: "mixes", name: "Royal Mewa Mix",        urdu: "شاہی میوہ مکس", price: 4200,  kind: "mix",       c: "#a8642e", origin: "Meva blend", shelf: 6, badge: "Best seller" },
    { id: "trail-mix",      cat: "mixes", name: "Trail Mix",             urdu: "ٹریل مکس",      price: 3600,  kind: "trail",     c: "#c98b2c", origin: "Meva blend", shelf: 6 },
    { id: "panjiri-mix",    cat: "mixes", name: "Panjiri Mix",           urdu: "پنجیری مکس",    price: 2800,  kind: "panjiri",   c: "#e0c08a", origin: "Meva blend", shelf: 4, badge: "Winter", season: [10, 11, 0, 1] },
  ],
  // what shows in the gift-box builder at the top
  giftIds: ["almond-kaghzi", "cashew", "pistachio", "walnut-kernel", "anjeer", "khubani", "raisin-golden", "ajwa", "medjool", "chilgoza", "cranberry", "makhana"],
  weights: [250, 500, 1000],
};

/* Merchant storefront (MadeMinds): window.MM holds the real store. The catalogue, gift box and cart use
   the store's products, sold per pack at their real price; checkout continues on the storefront. */
(function () {
  const MM = window.MM;
  if (!MM || !MM.hasProducts) return;
  const M = window.MEVA;
  const slug = s => String(s || "other").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "other";
  const cats = [];
  const items = MM.products.slice(0, 48).map((p, i) => {
    const cat = slug(p.category || "Products");
    if (!cats.some(c => c.id === cat)) cats.push({ id: cat, name: p.category || "Products", urdu: "" });
    return {
      id: "p" + i, cat, name: p.name, urdu: "", price: p.price, kind: "mix", c: "#a8642e",
      origin: p.category || M.brand, shelf: 6, badge: p.raw.isBestseller ? "Best seller" : p.raw.isNew ? "New" : undefined,
      photo: p.images[0], mm: p,
    };
  });
  Object.assign(M, {
    brand: MM.store.name,
    currency: "",
    categories: cats,
    items,
    giftIds: items.slice(0, 12).map(it => it.id),
    weights: [1000],
    giftGrams: 1000,
    giftDeal: 0,
    perPack: true,
  });
})();
