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
 *   MM.text(key), MM.image(key), MM.hero(field), MM.hasMenu()   content from the store editor ("" = keep the theme's own)
 *
 * Content from the store editor is written into the theme through attributes in its HTML. Plain texts may mark
 * words with *stars* to give them the theme's emphasis style.
 *   data-mm-text="hero.heading|<key>"   text; data-mm-em = emphasis tag; data-mm-optional = hidden while empty
 *   data-mm-image, data-mm-href         image src / button link
 *   data-mm-block="<key>"               part of the theme the merchant can hide
 *   data-mm-menu, data-mm-announce, data-mm-shop (where "#catalog" links go), data-mm-products (link to the products page), data-mm-demo (removed on real stores)
 *   data-mm-sections, data-mm-footer    where the merchant's own sections and footer links are rendered
 *   <template data-mm-text|data-mm-image>   slot read by the theme's script (preview reloads when it changes)
 * data-mm-label is the name shown in the editor; `npm run build:themes` collects all slots into theme-slots.json.
 *
 * In the editor's preview (`preview` in the data) the draft is read from the parent window and kept in sync.
 *
 * Without __MM_DATA__ (the public demo), window.MM stays undefined and themes use their demo data.
 */
(function () {
  "use strict";
  var data = window.__MM_DATA__;
  if (!data || !data.store) return;

  var store = data.store;
  // The editor is same-origin, so its draft can be read before the theme starts.
  var editor = null;
  if (data.preview) {
    try {
      editor = window.parent !== window && window.parent.__MM_PREVIEW__ ? window.parent : null;
    } catch (e) {}
  }
  function useDraft() {
    var draft = editor && editor.__MM_PREVIEW__;
    if (!draft) return;
    store = Object.assign({}, data.store, draft.store);
    var style = document.getElementById("mm-theme-design");
    if (style) style.textContent = draft.css || "";
    var font = document.getElementById("mm-theme-fonts");
    if (font && font.getAttribute("href") !== (draft.fontHref || "")) {
      if (draft.fontHref) font.setAttribute("href", draft.fontHref);
      else font.removeAttribute("href");
    }
  }
  useDraft();
  var slug = data.slug || store.publicSlug || store.slug;
  var base = typeof data.base === "string" ? data.base : "/store/" + encodeURIComponent(slug);
  var currency = store.currencyCode || "PKR";
  var CART_KEY = "mm-cart:" + (data.cart || slug);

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

  /** Smaller copy of a photo uploaded to the store; other pictures as they are. Same rules as apps/web/lib/storeImage.js. */
  var WIDTHS = [160, 320, 480, 640, 960, 1280, 1600];
  function photo(src, width) {
    var url = String(src || "");
    var from = (store.mediaBases || []).filter(function (b) { return b && url.indexOf(b + "/workspaces/") === 0; })[0] || "";
    var path = url.slice(from.length);
    if (!/^\/workspaces\/[\w-]+\/stores\/[\w-]+\/[\w-]+\/[\w.-]+\.(jpe?g|png|webp|avif)$/i.test(path)) return src;
    return path + "?w=" + (WIDTHS.filter(function (w) { return w >= (width || 1280); })[0] || 1600);
  }
  window.MMPhoto = photo;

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
        images: images.length ? images.map(function (src) { return photo(src, 1280); }) : ["/brand-mark.svg"],
        photo: images[0] || "",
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
      image: (v && v.imageUrl) || p.photo || "",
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
    // The page around this one tells the store's ad pixels.
    if (window.parent !== window) window.parent.postMessage({ type: "mm-track", productId: line.productId, variantId: line.variantId, quantity: qty }, "*");
    return true;
  }

  function go(path) {
    if (data.preview) return; // the editor's preview stays on the home page
    if (window.__MM_GO__) return window.__MM_GO__(path); // uploaded code, see mm-code.js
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
    img: photo,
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
    text: function (key) {
      return value(key).replace(/\*([^*]+)\*/g, "$1");
    },
    image: function (key) {
      return String(content().images[key] || "");
    },
    hero: function (field) {
      return value("hero." + field);
    },
    hasMenu: function () {
      return menu("header").length > 0;
    },
    applyContent: applyContent,
  };

  // ---------------------------------------------------------------- store editor content
  function content() {
    var c = store.themeContent || {};
    return { texts: c.texts || {}, images: c.images || {}, hidden: c.hidden || [] };
  }
  function value(key) {
    var v = key.indexOf("hero.") === 0 ? (store.hero || {})[key.slice(5)] : content().texts[key];
    return typeof v === "string" ? v.trim() : "";
  }
  function menu(which) {
    var links = (store.menu || {})[which];
    return Array.isArray(links) ? links.filter(function (l) { return l && l.label; }) : [];
  }
  function all(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  /** Text with *emphasis* and line breaks, always as text nodes (never HTML). */
  function fill(node, text, emTag) {
    node.textContent = "";
    text.split("\n").forEach(function (lineText, i) {
      if (i) node.appendChild(document.createElement("br"));
      lineText.split(/\*([^*]+)\*/).forEach(function (part, k) {
        if (part) node.appendChild(k % 2 ? el(emTag || "em", "", part) : document.createTextNode(part));
      });
    });
  }
  /** Points a link at what the merchant typed: #anchor, page on the store, absolute path or full URL. */
  function setLink(a, raw) {
    var href = String(raw || "").trim();
    var shop = document.querySelector("[data-mm-shop]");
    var shopHref = "#" + ((shop && (shop.id || (shop.id = "mm-shop"))) || "");
    a.removeAttribute("target");
    if (!href || href === "#catalog") href = shopHref;
    else if (href.charAt(0) === "#") href = /^#[\w-]+$/.test(href) && document.getElementById(href.slice(1)) ? href : shopHref;
    else {
      a.target = "_top";
      if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(href)) href = base + "/" + href;
    }
    a.setAttribute("href", href);
    return a;
  }
  function imageUrl(src) {
    var url = String(src || "").trim();
    return /^(https?:\/\/|\/|data:image\/)/i.test(url) && url !== "/brand-mark.svg" ? url : "";
  }
  function button(label, href, cls) {
    return setLink(el("a", cls === undefined ? "mm-btn" : cls, label), href);
  }

  /** The merchant's own sections: components of mm-components.js, loaded before this file. */
  function applySections() {
    if (!window.MMComponents) return;
    var ctx = { products: products, money: money, link: setLink, slug: slug, countryCode: store.countryCode, card: store.card, preview: Boolean(editor) };
    all("[data-mm-sections]").forEach(function (host) {
      window.MMComponents.mount(host, store.homepageSections, ctx);
    });
  }
  function applyMenus() {
    var links = menu("header");
    all("[data-mm-menu]").forEach(function (nav) {
      if (nav.__mmMenu === undefined) {
        // The theme's own menu only jumps around the home page.
        if (products.length) nav.appendChild(button("All products", "products", ""));
        nav.__mmMenu = nav.innerHTML;
      }
      if (!links.length) {
        if (nav.__mmOwn) nav.innerHTML = nav.__mmMenu;
        nav.__mmOwn = false;
        return;
      }
      nav.__mmOwn = true;
      nav.textContent = "";
      links.forEach(function (l) { nav.appendChild(button(l.label, l.href, "")); });
    });
    all("[data-mm-footer]").forEach(function (foot) {
      foot.textContent = "";
      foot.className = "mm-foot";
      menu("footer").forEach(function (l) { foot.appendChild(button(l.label, l.href, "")); });
      var linked = menu("footer").concat(links).some(function (l) { return String(l.href).replace(/^\//, "") === "products"; });
      if (products.length && !linked) foot.appendChild(button("All products", "products", ""));
      foot.hidden = !foot.childNodes.length;
    });
    // Themes without a menu have their own link to the products page.
    all("[data-mm-products]").forEach(function (a) {
      setLink(a, "products");
      a.hidden = !products.length;
    });
    // Links to a part the merchant switched off would go nowhere.
    all('a[href^="#"]').forEach(function (a) {
      var target = document.getElementById(a.getAttribute("href").slice(1));
      a.classList.toggle("mm-hidden", Boolean(target && target.closest(".mm-hidden")));
    });
  }
  function applyAnnouncement() {
    var msgs = (Array.isArray(store.announcements) ? store.announcements : [])
      .map(function (a) { return String((a && a.text) || (typeof a === "string" ? a : "")).trim(); })
      .filter(Boolean);
    var own = document.querySelector("[data-mm-announce]");
    var bar = own || document.querySelector(".mm-bar");
    if (!bar && msgs.length) {
      bar = document.body.insertBefore(el("div", "mm-bar"), document.body.firstChild);
    }
    document.documentElement.classList.toggle("mm-has-bar", msgs.length > 0);
    document.documentElement.classList.toggle("mm-no-bar", !msgs.length);
    if (!bar) return;
    bar.hidden = !msgs.length;
    if (!own) {
      bar.textContent = msgs.join("  ·  ");
      return;
    }
    // Scrolling bar: repeat the messages until they fill it, twice, so the loop has no gap.
    var track = bar.firstElementChild;
    track.textContent = "";
    var once = [];
    while (msgs.length && once.length < 6) once = once.concat(msgs);
    once.concat(once).forEach(function (m) { track.appendChild(el("span", "", m)); });
  }
  function applyContent() {
    all("[data-mm-demo]").forEach(function (n) { n.remove(); });
    all("[data-mm-text]:not(template)").forEach(function (n) {
      var v = value(n.getAttribute("data-mm-text"));
      if (n.__mmText === undefined) n.__mmText = n.innerHTML;
      if (n.hasAttribute("data-mm-optional")) n.hidden = !v;
      if (v === (n.__mmValue || "")) return; // unchanged: keep the theme's text animation
      n.__mmValue = v;
      if (v) fill(n, v, n.getAttribute("data-mm-em"));
      else n.innerHTML = n.__mmText;
    });
    all("img[data-mm-image]").forEach(function (n) {
      var key = n.getAttribute("data-mm-image");
      var src = imageUrl(key.indexOf("hero.") === 0 ? value(key) : content().images[key]);
      if (n.__mmSrc === undefined) n.__mmSrc = n.getAttribute("src");
      if (n.getAttribute("src") !== (src || n.__mmSrc)) n.setAttribute("src", src || n.__mmSrc);
    });
    all("[data-mm-href]").forEach(function (a) {
      var href = value(a.getAttribute("data-mm-href"));
      if (a.__mmHref === undefined) a.__mmHref = a.getAttribute("href");
      // "#catalog" is the editor's default: the theme's own button target is the better match.
      if (href && href !== "#catalog") setLink(a, href);
      else {
        a.removeAttribute("target");
        a.setAttribute("href", a.__mmHref);
      }
    });
    var hidden = content().hidden;
    all("[data-mm-block]").forEach(function (n) {
      n.classList.toggle("mm-hidden", hidden.indexOf(n.getAttribute("data-mm-block")) !== -1);
    });
    applyAnnouncement();
    applySections();
  }
  // Themes build their menus in their own scripts, so menus are filled in after those have run.
  document.addEventListener("DOMContentLoaded", applyMenus);

  // ---------------------------------------------------------------- editor preview
  if (editor) {
    document.documentElement.classList.add("mm-preview");
    window.addEventListener("message", function (e) {
      if (e.source !== editor || e.origin !== location.origin || !e.data) return;
      if (e.data.type === "mm-update") {
        useDraft();
        applyContent();
        applyMenus();
        window.dispatchEvent(new Event("resize")); // scroll animations re-measure the page
      } else if (e.data.type === "mm-show") {
        var target = all(e.data.kind === "section" ? "[data-mm-section]" : "[data-mm-block],[data-mm-text],[data-mm-image]").filter(function (n) {
          return [n.getAttribute("data-mm-section"), n.getAttribute("data-mm-block"), n.getAttribute("data-mm-text"), n.getAttribute("data-mm-image")].indexOf(e.data.id) !== -1;
        })[0];
        if (!target || target.tagName === "TEMPLATE") return;
        // Not scrollIntoView: that would also move the editor around this frame. The editor is told where it is instead.
        var box = target.getBoundingClientRect();
        window.scrollBy({ top: box.top - Math.max(0, (innerHeight - box.height) / 2), behavior: "instant" });
        box = target.getBoundingClientRect();
        editor.postMessage({ type: "mm-shown", top: box.top, height: box.height }, location.origin);
      }
    });
    document.addEventListener(
      "click",
      function (e) {
        var t = e.target && e.target.closest ? e.target : null;
        if (!t) return;
        var a = t.closest("a");
        if (a && (a.getAttribute("href") || "").charAt(0) !== "#") e.preventDefault();
        var hit = t.closest("[data-mm-section],[data-mm-text],[data-mm-image],[data-mm-announce],.mm-bar,[data-mm-menu],[data-mm-footer]");
        if (!hit) return;
        var pick = hit.hasAttribute("data-mm-section")
          ? { kind: "section", id: hit.getAttribute("data-mm-section") }
          : hit.hasAttribute("data-mm-text") || hit.hasAttribute("data-mm-image")
            ? { kind: "slot", id: hit.getAttribute("data-mm-text") || hit.getAttribute("data-mm-image") }
            : { kind: hit.hasAttribute("data-mm-menu") || hit.hasAttribute("data-mm-footer") ? "menu" : "announcement" };
        editor.postMessage(Object.assign({ type: "mm-select" }, pick), location.origin);
      },
      true,
    );
  }

  // ---------------------------------------------------------------- shopper's language
  /** The theme's own words ("Add to bag") in the shopper's language, also in parts its script adds later. */
  if (data.phrases) {
    var phrases = data.phrases;
    var ATTRS = ["placeholder", "aria-label", "title"];
    var said = function (text) {
      var key = text.trim().replace(/\s+/g, " ").toLowerCase();
      return key && Object.prototype.hasOwnProperty.call(phrases, key) ? text.replace(text.trim(), function () { return phrases[key]; }) : text;
    };
    var translate = function (node) {
      if (node.nodeType === 3) {
        var next = said(node.nodeValue);
        if (next !== node.nodeValue) node.nodeValue = next;
        return;
      }
      if (node.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(node.tagName)) return;
      ATTRS.forEach(function (a) {
        var v = node.getAttribute(a);
        if (v && said(v) !== v) node.setAttribute(a, said(v));
      });
      Array.prototype.forEach.call(node.childNodes, translate);
    };
    document.addEventListener("DOMContentLoaded", function () {
      translate(document.body);
      new MutationObserver(function (changes) {
        changes.forEach(function (c) {
          if (c.type === "characterData") translate(c.target);
          else c.addedNodes.forEach(translate);
        });
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  }

  // Theme pages open inside the storefront frame: make plain links leave the frame.
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[data-mm-top]");
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute("href"));
  });
})();
