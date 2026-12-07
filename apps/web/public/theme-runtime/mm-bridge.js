/*
 * MadeMinds theme bridge — loaded (as a classic script) before a theme's own code when the theme runs
 * as a merchant's storefront. The server injects `window.__MM_DATA__` (the store's public bootstrap);
 * this turns it into `window.MM`, which the themes read instead of their demo data:
 *
 *   MM.store      { name, logoUrl, currencyCode, colors }
 *   MM.products   [{ id, name, price, compare, images[], sizes[], colors[], inStock, url, raw }]
 *   MM.pick(i)    product i, cycling when the theme has more slots than the store has products
 *   MM.money(n)   formats a major-unit amount in the store currency
 *   MM.img(src)   pass-through for absolute URLs, so themes can keep `img(file)` call sites
 *   MM.addToCart(product, { size, color, qty })   writes the real storefront cart (mm-cart:<slug>)
 *   MM.cartCount(), MM.go(path), MM.checkout(), MM.cartUrl, MM.productUrl(p)
 *
 * Without __MM_DATA__ (the public demo), window.MM stays undefined and themes use their demo data.
 */
(function () {
  "use strict";
  var data = window.__MM_DATA__;
  if (!data || !data.store) return;

  var store = data.store;
  var slug = data.slug || store.publicSlug || store.slug;
  var base = typeof data.base === "string" ? data.base : "/store/" + encodeURIComponent(slug);
  var currency = store.currencyCode || "PKR";
  var CART_KEY = "mm-cart:" + slug;

  var fmt;
  try {
    fmt = new Intl.NumberFormat(currency === "PKR" ? "en-PK" : undefined, {
      style: "currency",
      currency: currency,
      maximumFractionDigits: currency === "PKR" ? 0 : 2,
    });
  } catch (e) {
    fmt = null;
  }
  function money(n) {
    var v = Number(n) || 0;
    if (currency === "PKR") return "Rs. " + Math.round(v).toLocaleString("en-PK");
    return fmt ? fmt.format(v) : currency + " " + v.toFixed(2);
  }

  function uniq(list) {
    var seen = {};
    return list.filter(function (x) {
      if (!x || seen[x]) return false;
      seen[x] = true;
      return true;
    });
  }

  var products = (data.products || [])
    .filter(function (p) {
      return p && p.id;
    })
    .map(function (p) {
      var images = uniq([].concat(p.images || [], p.mediaUrls || [], [p.primaryImage, p.image]));
      var variants = Array.isArray(p.variants) ? p.variants : [];
      var sizes = uniq((p.sizes || []).concat(variants.map(function (v) { return v.size; })));
      var colors = uniq((p.colors || []).concat(variants.map(function (v) { return v.color; })));
      return {
        id: p.id,
        name: p.title || p.name || "Product",
        description: p.description || "",
        category: p.category || "",
        price: Number(p.price) || Number(p.priceMinor) / 100 || 0,
        compare: Number(p.compareAtPrice) > Number(p.price) ? Number(p.compareAtPrice) : 0,
        images: images.length ? images : ["/brand-mark.svg"],
        sizes: sizes.length ? sizes : ["One size"],
        colors: colors,
        colorHex: p.colorHexMap || {},
        inStock: p.inStock !== false,
        slug: p.slug,
        url: base + "/products/" + encodeURIComponent(p.slug || p.id),
        raw: p,
      };
    });

  function readCart() {
    try {
      var parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }
  function writeCart(lines) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(lines.slice(0, 50)));
    } catch (e) {}
    try {
      window.parent && window.parent !== window && window.parent.postMessage({ type: "mm-cart-change", slug: slug }, location.origin);
    } catch (e) {}
  }

  /** Best variant for the chosen options (size/colour), preferring ones in stock. */
  function findVariant(raw, opts) {
    var vs = Array.isArray(raw.variants) ? raw.variants : [];
    if (!vs.length) return null;
    var size = opts && opts.size, color = opts && opts.color;
    function ok(v) {
      return (!size || size === "One size" || !v.size || v.size === size) && (!color || !v.color || v.color === color);
    }
    var matches = vs.filter(ok);
    var pool = matches.length ? matches : vs;
    return pool.filter(function (v) { return v.inStock !== false && Number(v.availableStock) !== 0; })[0] || pool[0];
  }

  function addToCart(product, opts) {
    var p = product && product.raw ? product : products.find(function (x) { return x.id === (product && product.id); });
    if (!p) return false;
    opts = opts || {};
    var v = findVariant(p.raw, opts);
    var qty = Math.max(1, Number(opts.qty) || 1);
    var stock = Number(v ? v.availableStock : p.raw.availableStock);
    var line = {
      productId: p.id,
      variantId: v ? v.id : null,
      slug: p.slug,
      title: p.name,
      variantTitle: v && (p.raw.variants || []).length > 1 ? v.title : "",
      image: (v && v.imageUrl) || p.images[0] || "",
      priceMinor: Number(v && v.priceMinor != null ? v.priceMinor : p.raw.priceMinor) || Math.round(p.price * 100),
      maxQty: stock > 0 ? stock : 200,
      weightGrams: Number((v && v.weightGrams) || p.raw.weightGrams || 0) || 0,
    };
    var lines = readCart();
    var key = line.productId + ":" + (line.variantId || "");
    var existing = lines.find(function (l) { return l.productId + ":" + (l.variantId || "") === key; });
    if (existing) {
      existing.quantity = Math.min(line.maxQty, Number(existing.quantity || 0) + qty);
    } else {
      line.quantity = Math.min(line.maxQty, qty);
      lines.push(line);
    }
    writeCart(lines);
    return true;
  }

  function go(path) {
    var url = /^https?:/.test(path) ? path : base + (path || "");
    try {
      window.top.location.href = url;
    } catch (e) {
      location.href = url;
    }
  }

  window.MM = {
    slug: slug,
    base: base,
    store: {
      name: (store.branding && store.branding.brandName) || store.name || "Store",
      logoUrl: store.logoUrl && store.logoUrl !== "/brand-mark.svg" ? store.logoUrl : "",
      currencyCode: currency,
      colors: (store.theme && store.theme.colors) || {},
    },
    products: products,
    hasProducts: products.length > 0,
    pick: function (i) {
      return products.length ? products[((i % products.length) + products.length) % products.length] : null;
    },
    money: money,
    img: function (src) {
      return src;
    },
    addToCart: addToCart,
    cartCount: function () {
      return readCart().reduce(function (s, l) { return s + Number(l.quantity || 0); }, 0);
    },
    go: go,
    cartUrl: base + "/cart",
    checkout: function () {
      go("/checkout");
    },
    productUrl: function (p) {
      return p && p.url ? p.url : base;
    },
  };

  // Theme pages open inside the storefront frame: make plain links leave the frame.
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[data-mm-top]");
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute("href"));
  });
})();
