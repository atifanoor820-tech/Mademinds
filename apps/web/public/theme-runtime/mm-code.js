/*
 * Loaded first in every page of a merchant's uploaded code (Online store → Themes), before mm-bridge.js.
 *
 * Uploaded code runs in a sandbox with an origin of its own, so it can never reach the dashboard, other stores or the
 * shopper's saved data. That also takes away localStorage, cookies and the top window. This file stands in for them:
 * the cart and page changes go through messages to the storefront page around it (StoreCodeFrame.js), which checks them.
 *
 * It also fills plain HTML with the store's data, so a page needs no JavaScript of its own:
 *   <div data-store-products="8"> <template> … </template> </div>   one copy of the template per product, with
 *     data-store-name, data-store-price, data-store-compare, data-store-image, data-store-link, data-store-add inside
 *   data-store-title (store name), data-store-cart-count, and links to /products, /cart, /checkout, /pages/…
 * window "store-cart" events tell scripts that the cart changed (MM.cartCount()).
 */
(function () {
  "use strict";
  var data = window.__MM_DATA__;
  var CART_KEY = "mm-cart:" + (data.cart || data.slug);
  var parentWindow = window.parent !== window ? window.parent : null;
  var synced = false;

  function send(message) {
    if (parentWindow) parentWindow.postMessage(message, "*");
  }
  function parse(text) {
    try {
      var lines = JSON.parse(text || "[]");
      return Array.isArray(lines) ? lines : [];
    } catch (e) {
      return [];
    }
  }
  function key(l) {
    return l.productId + ":" + (l.variantId || "");
  }

  function memoryStorage(onSet) {
    var items = new Map();
    return {
      getItem: function (k) { return items.has(String(k)) ? items.get(String(k)) : null; },
      setItem: function (k, v) { items.set(String(k), String(v)); if (onSet) onSet(String(k)); },
      removeItem: function (k) { items.delete(String(k)); if (onSet) onSet(String(k)); },
      clear: function () { items.clear(); },
      key: function (i) { return Array.from(items.keys())[i] || null; },
      get length() { return items.size; },
    };
  }
  var storage = memoryStorage(function (k) {
    if (k !== CART_KEY) return;
    if (synced) sendCart();
    changed();
  });
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
  Object.defineProperty(window, "sessionStorage", { value: memoryStorage(), configurable: true });
  Object.defineProperty(document, "cookie", { get: function () { return ""; }, set: function () {}, configurable: true });

  function sendCart() {
    send({
      type: "mm-code-cart",
      lines: parse(storage.getItem(CART_KEY)).map(function (l) {
        return { productId: l.productId, variantId: l.variantId || null, quantity: l.quantity };
      }),
    });
  }
  function changed() {
    if (!window.MM) return;
    document.querySelectorAll("[data-store-cart-count]").forEach(function (n) { n.textContent = window.MM.cartCount(); });
    window.dispatchEvent(new Event("store-cart"));
  }

  window.addEventListener("message", function (e) {
    if (!parentWindow || e.source !== parentWindow || !e.data || e.data.type !== "mm-code-cart" || synced) return;
    // Anything added before the saved cart arrived is put on top of it.
    var early = parse(storage.getItem(CART_KEY));
    var lines = e.data.lines;
    early.forEach(function (l) {
      var same = lines.find(function (x) { return key(x) === key(l); });
      if (same) same.quantity += l.quantity;
      else lines.push(l);
    });
    storage.setItem(CART_KEY, JSON.stringify(lines));
    synced = true;
    if (early.length) sendCart();
  });

  function go(path) {
    if (/^https?:/i.test(path)) window.open(path, "_blank", "noopener");
    else send({ type: "mm-code-go", path: path || "/" });
  }
  window.__MM_GO__ = go; // used by mm-bridge.js

  // Links: pages of the upload open in place, store pages (/cart, /products/x) in the storefront, others in a new tab.
  var root = location.pathname.split("/").slice(0, 4).join("/") + "/";
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || !/^https?:$/.test(a.protocol)) return;
    if (a.host === location.host && a.pathname.indexOf(root) === 0) {
      if (!a.search) a.search = location.search; // keeps the shopper's language and currency
      return;
    }
    e.preventDefault();
    go(a.host === location.host ? a.pathname + a.search + a.hash : a.href);
  });

  function fillProduct(box, p) {
    function each(name, fn) {
      box.querySelectorAll("[data-store-" + name + "]").forEach(fn);
    }
    each("name", function (n) { n.textContent = p.name; });
    each("price", function (n) { n.textContent = window.MM.money(p.price); });
    each("compare", function (n) { n.textContent = p.compare ? window.MM.money(p.compare) : ""; n.hidden = !p.compare; });
    each("image", function (n) { n.src = p.images[0]; n.alt = p.name; });
    each("link", function (n) { n.href = p.url; });
    each("add", function (n) {
      n.disabled = !p.inStock;
      if (!p.inStock) n.textContent = "Sold out";
      n.addEventListener("click", function (e) {
        e.preventDefault();
        window.MM.addToCart(p);
        var label = n.textContent;
        if (n.dataset.added) return;
        n.dataset.added = "1";
        n.textContent = "Added ✓";
        setTimeout(function () { n.textContent = label; delete n.dataset.added; }, 1200);
      });
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (!window.MM) return;
    document.querySelectorAll("[data-store-title]").forEach(function (n) { n.textContent = window.MM.store.name; });
    document.querySelectorAll("[data-store-products]").forEach(function (host) {
      var template = host.querySelector("template");
      if (!template) return;
      window.MM.products.slice(0, Number(host.getAttribute("data-store-products")) || undefined).forEach(function (p) {
        var copy = template.content.cloneNode(true);
        fillProduct(copy, p);
        host.appendChild(copy);
      });
    });
    changed();
  });
  send({ type: "mm-code-ready" });
})();
