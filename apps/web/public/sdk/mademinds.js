/**
 * MadeMinds Universal Storefront & Landing Page SDK v2.0
 * Works in plain HTML, PHP, WordPress, Next.js, React, Angular, Vue, or any browser app.
 *
 * 1-Key Drop-in usage:
 *   <script src="https://your-store-address.com/sdk/mademinds.js" data-key="cos_sfk_YOUR_KEY"></script>
 *   <button data-cos-buy="YOUR-SKU">Order Now (Cash on Delivery)</button>
 */
(function (global) {
  "use strict";

  var currentScript =
    typeof document !== "undefined"
      ? document.currentScript ||
        document.querySelector("script[data-key][src*='/sdk/mademinds'], script[data-key][src*='/sdk/commerceos']") ||
        document.querySelector("script[data-store][src*='/sdk/mademinds'], script[data-store][src*='/sdk/commerceos']")
      : null;

  function inferBaseUrl() {
    if (currentScript && currentScript.src) {
      try {
        return new URL(currentScript.src).origin;
      } catch (_e) {}
    }
    if (typeof location !== "undefined") return location.origin;
    return "";
  }

  var state = {
    baseUrl: inferBaseUrl().replace(/\/$/, ""),
    store:
      (currentScript && (currentScript.getAttribute("data-key") || currentScript.getAttribute("data-store"))) || "",
  };

  function captureAndReadUtm() {
    if (typeof window === "undefined") return undefined;
    var found = {};
    try {
      var saved = window.sessionStorage && window.sessionStorage.getItem("cos_utm_v1");
      if (saved) found = JSON.parse(saved) || {};
    } catch (_e) {}
    try {
      var sp = new URLSearchParams(window.location.search || "");
      var map = {
        source: sp.get("utm_source"),
        medium: sp.get("utm_medium"),
        campaign: sp.get("utm_campaign"),
        content: sp.get("utm_content"),
        term: sp.get("utm_term"),
        fbclid: sp.get("fbclid"),
      };
      var updated = false;
      Object.keys(map).forEach(function (k) {
        if (map[k]) {
          found[k] = map[k];
          updated = true;
        }
      });
      if (updated && window.sessionStorage) {
        window.sessionStorage.setItem("cos_utm_v1", JSON.stringify(found));
      }
    } catch (_e2) {}
    return Object.keys(found).length > 0 ? found : undefined;
  }
  captureAndReadUtm();

  function resolveConfig(overrideStore) {
    var storeKey = String(overrideStore || state.store || "").trim();
    if (!storeKey) {
      throw new Error("MadeMinds SDK: store slug/ID is required. Pass data-store on <script> or call MadeMinds.init({ store }).");
    }
    if (!state.baseUrl) {
      throw new Error("MadeMinds SDK: baseUrl is required. Call MadeMinds.init({ baseUrl, store }).");
    }
    return { baseUrl: state.baseUrl, store: storeKey };
  }

  async function requestJson(url, options) {
    var res = await fetch(url, options);
    var data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) {
      var msg =
        (data && data.error && (data.error.message || data.error)) ||
        data.message ||
        "Request failed (" + res.status + ")";
      throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
    }
    return data;
  }

  function formatMoney(minorAmount, currency) {
    var cur = String(currency || "USD").toUpperCase();
    var zeroDecimal = cur === "JPY" || cur === "KRW";
    var major = zeroDecimal ? Number(minorAmount || 0) : Number(minorAmount || 0) / 100;
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: cur,
        minimumFractionDigits: 0,
        maximumFractionDigits: zeroDecimal ? 0 : 2,
      }).format(major);
    } catch (_e) {
      return cur + " " + major.toFixed(zeroDecimal ? 0 : 2);
    }
  }

  var MadeMinds = {
    version: "2.1.0",

    formatMoney: formatMoney,

    init: function (config) {
      if (config && config.baseUrl) {
        state.baseUrl = String(config.baseUrl).replace(/\/$/, "");
      }
      if (config && (config.key || config.storefrontKey || config.store)) {
        state.store = String(config.key || config.storefrontKey || config.store).trim();
      }
      return MadeMinds;
    },

    getBootstrap: async function (storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/bootstrap",
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    getCatalog: async function (storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/catalog",
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    getProduct: async function (skuOrSlug, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl +
          "/api/v1/public/store/" +
          encodeURIComponent(cfg.store) +
          "/product/" +
          encodeURIComponent(String(skuOrSlug || "").trim()),
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    search: async function (params, storeKey) {
      var cfg = resolveConfig(storeKey);
      var sp = new URLSearchParams();
      if (params && typeof params === "object") {
        Object.keys(params).forEach(function (k) {
          if (params[k] !== undefined && params[k] !== null && params[k] !== "") {
            sp.set(k, String(params[k]));
          }
        });
      }
      var qs = sp.toString();
      return requestJson(
        cfg.baseUrl +
          "/api/v1/public/store/" +
          encodeURIComponent(cfg.store) +
          "/search" +
          (qs ? "?" + qs : ""),
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    getCollections: async function (storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/collections",
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    getCollection: async function (handle, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl +
          "/api/v1/public/store/" +
          encodeURIComponent(cfg.store) +
          "/collections/" +
          encodeURIComponent(String(handle || "").trim()),
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    previewCart: async function (payload, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/cart/preview",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Storefront-Key": cfg.store,
          },
          body: JSON.stringify(payload || {}),
        }
      );
    },

    shippingRates: async function (payload, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/shipping-rates",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Storefront-Key": cfg.store,
          },
          body: JSON.stringify(payload || {}),
        }
      );
    },

    validateCoupon: async function (code, subtotalMinor, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/validate-coupon",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Storefront-Key": cfg.store,
          },
          body: JSON.stringify({ code: code, subtotalMinor: subtotalMinor }),
        }
      );
    },

    submitReview: async function (payload, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/reviews",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Storefront-Key": cfg.store,
          },
          body: JSON.stringify(payload || {}),
        }
      );
    },

    getPage: async function (handle, storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl +
          "/api/v1/public/store/" +
          encodeURIComponent(cfg.store) +
          "/pages/" +
          encodeURIComponent(String(handle || "").trim()),
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    getBlog: async function (storeKey) {
      var cfg = resolveConfig(storeKey);
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/blog",
        {
          method: "GET",
          headers: { "X-Storefront-Key": cfg.store },
        }
      );
    },

    checkout: async function (payload, storeKey) {
      var cfg = resolveConfig(storeKey);
      var utm = captureAndReadUtm();
      var body = Object.assign(
        {
          paymentMethod: "cod",
          sourceChannel: "sdk_storefront",
          landingPageUrl: typeof location !== "undefined" ? location.href : "",
          ...(utm ? { utm: utm } : {}),
          idempotencyKey:
            "cos-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9),
        },
        payload || {}
      );
      return requestJson(
        cfg.baseUrl + "/api/v1/public/store/" + encodeURIComponent(cfg.store) + "/checkout",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Storefront-Key": cfg.store,
          },
          body: JSON.stringify(body),
        }
      );
    },

    trackOrder: async function (orderNumber, storeKey) {
      if (!state.baseUrl) throw new Error("MadeMinds SDK: baseUrl is not configured.");
      var cleanRef = String(orderNumber || "").replace(/^#/, "").trim();
      var sKey = String(storeKey || state.store || "").trim();
      var qs = sKey ? "?store=" + encodeURIComponent(sKey) : "";
      return requestJson(
        state.baseUrl + "/api/v1/public/track/" + encodeURIComponent(cleanRef) + qs,
        { method: "GET" }
      );
    },

    openCheckoutModal: async function (opts) {
      if (typeof document === "undefined") return;
      var options = opts || {};
      var cfg = resolveConfig(options.store);
      var skuOrSlug = options.sku || options.slug || options.productId || "";
      if (!skuOrSlug) {
        throw new Error("MadeMinds.openCheckoutModal requires sku, slug, or productId.");
      }

      var existing = document.getElementById("cos-sdk-modal-root");
      if (existing) existing.remove();

      var overlay = document.createElement("div");
      overlay.id = "cos-sdk-modal-root";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.style.cssText =
        "position:fixed;inset:0;z-index:2147483640;background:rgba(15,23,42,0.56);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;";

      var card = document.createElement("div");
      card.style.cssText =
        "background:#fff;color:#0f172a;width:100%;max-width:440px;max-height:92vh;overflow-y:auto;border-radius:14px;box-shadow:0 24px 50px rgba(15,23,42,0.24);padding:20px;box-sizing:border-box;";
      card.textContent = "Loading product details...";
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      function closeModal() {
        overlay.remove();
        document.removeEventListener("keydown", onEsc);
      }
      function onEsc(e) {
        if (e.key === "Escape") closeModal();
      }
      document.addEventListener("keydown", onEsc);
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) closeModal();
      });

      try {
        var res = await MadeMinds.getProduct(skuOrSlug, cfg.store);
        var product = res.product;
        var storeInfo = res.store || {};
        var currency = product.currencyCode || storeInfo.currencyCode || "USD";
        var variants = Array.isArray(product.variants) ? product.variants : [];

        card.textContent = "";

        // Header
        var hdr = document.createElement("div");
        hdr.style.cssText = "display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:14px;";
        var titleBox = document.createElement("div");
        var storeBadge = document.createElement("div");
        storeBadge.style.cssText = "font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#2447c5;";
        storeBadge.textContent = storeInfo.name || "Express Checkout";
        var h3 = document.createElement("h3");
        h3.style.cssText = "margin:2px 0 0;font-size:17px;font-weight:700;color:#0f172a;";
        h3.textContent = product.title;
        titleBox.appendChild(storeBadge);
        titleBox.appendChild(h3);

        var closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.setAttribute("aria-label", "Close checkout");
        closeBtn.style.cssText = "border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:15px;color:#475569;";
        closeBtn.textContent = "✕";
        closeBtn.onclick = closeModal;

        hdr.appendChild(titleBox);
        hdr.appendChild(closeBtn);
        card.appendChild(hdr);

        // Price line
        var priceEl = document.createElement("div");
        priceEl.style.cssText = "font-size:18px;font-weight:800;color:#0f172a;margin-bottom:14px;";
        priceEl.textContent = formatMoney(
          variants[0] ? variants[0].priceMinor : product.basePriceMinor,
          currency
        );
        card.appendChild(priceEl);

        var form = document.createElement("form");
        form.style.cssText = "display:grid;gap:10px;";

        var selectedVariantId = variants[0] ? variants[0].id : "";

        if (variants.length > 1) {
          var varLabel = document.createElement("label");
          varLabel.style.cssText = "display:grid;gap:4px;font-size:12px;font-weight:600;color:#334155;";
          varLabel.textContent = "Select Option / Size";
          var varSelect = document.createElement("select");
          varSelect.style.cssText = "padding:9px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;background:#fff;";
          variants.forEach(function (v) {
            var opt = document.createElement("option");
            opt.value = v.id;
            opt.textContent = (v.title || v.sku) + " — " + formatMoney(v.priceMinor, currency);
            varSelect.appendChild(opt);
          });
          varSelect.onchange = function () {
            selectedVariantId = varSelect.value;
            var found = variants.find(function (x) {
              return x.id === selectedVariantId;
            });
            if (found) priceEl.textContent = formatMoney(found.priceMinor, currency);
          };
          varLabel.appendChild(varSelect);
          form.appendChild(varLabel);
        }

        function makeInput(labelText, name, placeholder, required, type) {
          var lbl = document.createElement("label");
          lbl.style.cssText = "display:grid;gap:4px;font-size:12px;font-weight:600;color:#334155;";
          lbl.textContent = labelText;
          var inp = document.createElement("input");
          inp.type = type || "text";
          inp.name = name;
          inp.required = Boolean(required);
          inp.placeholder = placeholder || "";
          inp.style.cssText = "padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;box-sizing:border-box;width:100%;";
          lbl.appendChild(inp);
          form.appendChild(lbl);
          return inp;
        }

        var nameInp = makeInput("Full Name *", "customerName", "Ali Raza", true);
        var phoneInp = makeInput("Mobile / WhatsApp Number *", "customerPhone", "+92 300 1234567", true, "tel");
        var cityInp = makeInput("City *", "city", "Lahore", true);
        var addrInp = makeInput("Complete Delivery Address (House, Street, Landmark) *", "addressLine1", "House 14, Street 6, Johar Town", true);
        var qtyInp = makeInput("Quantity *", "quantity", "1", true, "number");
        qtyInp.value = String(options.quantity || 1);
        qtyInp.min = "1";

        var errBox = document.createElement("div");
        errBox.style.cssText = "display:none;padding:8px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:12px;";
        form.appendChild(errBox);

        var submitBtn = document.createElement("button");
        submitBtn.type = "submit";
        submitBtn.style.cssText =
          "margin-top:4px;padding:11px 14px;border:none;border-radius:9px;background:#2447c5;color:#fff;font-size:14px;font-weight:700;cursor:pointer;";
        submitBtn.textContent = "Place Order — Cash on Delivery";
        form.appendChild(submitBtn);

        form.onsubmit = async function (e) {
          e.preventDefault();
          errBox.style.display = "none";
          submitBtn.disabled = true;
          submitBtn.textContent = "Placing order...";
          try {
            var orderRes = await MadeMinds.checkout(
              {
                items: [
                  selectedVariantId
                    ? { variantId: selectedVariantId, quantity: Math.max(1, Number(qtyInp.value || 1)) }
                    : { productId: product.id, quantity: Math.max(1, Number(qtyInp.value || 1)) },
                ],
                customerName: nameInp.value.trim(),
                customerPhone: phoneInp.value.trim(),
                city: cityInp.value.trim(),
                addressLine1: addrInp.value.trim(),
                paymentMethod: "cod",
              },
              cfg.store
            );
            card.textContent = "";
            var okWrap = document.createElement("div");
            okWrap.style.cssText = "text-align:center;padding:14px 6px;display:grid;gap:10px;";
            var okBadge = document.createElement("div");
            okBadge.style.cssText = "font-size:32px;";
            okBadge.textContent = "✅";
            var okTitle = document.createElement("h3");
            okTitle.style.cssText = "margin:0;font-size:18px;color:#15803d;";
            okTitle.textContent = "Order Confirmed!";
            var okRef = document.createElement("div");
            okRef.style.cssText = "font-size:13.5px;color:#334155;";
            okRef.textContent = "Order Reference: #" + (orderRes.order && orderRes.order.orderNumber ? orderRes.order.orderNumber : "Placed");
            var doneBtn = document.createElement("button");
            doneBtn.type = "button";
            doneBtn.style.cssText = "padding:9px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-weight:600;cursor:pointer;";
            doneBtn.textContent = "Done";
            doneBtn.onclick = closeModal;
            okWrap.appendChild(okBadge);
            okWrap.appendChild(okTitle);
            okWrap.appendChild(okRef);
            okWrap.appendChild(doneBtn);
            card.appendChild(okWrap);
          } catch (submitErr) {
            errBox.textContent = submitErr.message || "Could not place order.";
            errBox.style.display = "block";
            submitBtn.disabled = false;
            submitBtn.textContent = "Place Order — Cash on Delivery";
          }
        };

        card.appendChild(form);
      } catch (loadErr) {
        card.textContent = "";
        var errMsg = document.createElement("div");
        errMsg.style.cssText = "color:#b91c1c;font-size:13px;margin-bottom:12px;";
        errMsg.textContent = loadErr.message || "Unable to load product.";
        var dismiss = document.createElement("button");
        dismiss.type = "button";
        dismiss.style.cssText = "padding:7px 12px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;";
        dismiss.textContent = "Close";
        dismiss.onclick = closeModal;
        card.appendChild(errMsg);
        card.appendChild(dismiss);
      }
    },
  };

  if (typeof document !== "undefined") {
    document.addEventListener("click", function (e) {
      var target = e.target && e.target.closest ? e.target.closest("[data-cos-buy]") : null;
      if (!target) return;
      e.preventDefault();
      var sku = target.getAttribute("data-cos-buy") || "";
      var storeAttr = target.getAttribute("data-cos-store") || "";
      var qtyAttr = Number(target.getAttribute("data-cos-qty") || 1);
      MadeMinds.openCheckoutModal({ sku: sku, store: storeAttr, quantity: qtyAttr });
    });
  }

  global.MadeMinds = MadeMinds;
  // The name before December 2026. Websites that use it must keep working.
  global.CommerceOS = MadeMinds;
})(typeof window !== "undefined" ? window : globalThis);
