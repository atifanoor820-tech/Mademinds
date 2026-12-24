/*
 * MadeMinds components — the sections a merchant can add to any store (Online store → Themes).
 * One plain-DOM implementation for every theme and for the default design; no framework, no theme code.
 *
 *   MMComponents.mount(host, sections, ctx)   renders the sections into host; unchanged ones keep their node
 *   MMComponents.types                        names of all components
 *   MMComponents.fillCard(host, p, card, money)   the merchant's own product card (drawn or HTML) for product p
 *
 *   ctx.products   [{ id, name, price, compare, images[], url, raw }]
 *   ctx.money(n)   formats a price        ctx.link(a, href)   points a link at what the merchant typed
 *   ctx.slug       store key for API calls ctx.countryCode     ctx.preview   inside the store editor
 *   ctx.card       the merchant's own product card, or null for the standard one
 *   window.MMPhoto(src, width)   optional: address of a smaller copy of an uploaded photo
 *
 * Merchant text is only ever written as text nodes; the HTML of a product card is rebuilt from an allow-list. Styles: mm-sections.css (--mm-* variables).
 * To add a component: RENDER entry here, styles in mm-sections.css, fields in
 * apps/web/components/commerce/storeSections.js. See themes/README.md.
 */
(function () {
  "use strict";
  if (window.MMComponents) return;
  var STILL = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- helpers
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function imageUrl(src) {
    var url = String(src || "").trim();
    return /^(https?:\/\/|\/|data:image\/)/i.test(url) && url !== "/brand-mark.svg" ? url : "";
  }
  /** `width`: how wide it is shown at most, on a sharp screen. */
  function picture(src, alt, width) {
    var img = el("img");
    img.alt = alt || "";
    img.loading = "lazy";
    img.decoding = "async";
    img.mmSrc = src;
    img.src = window.MMPhoto ? window.MMPhoto(src, width || 1280) : src;
    return img;
  }
  function items(sec, keep) {
    return (Array.isArray(sec.items) ? sec.items : []).filter(function (it) { return it && keep(it); });
  }
  function lines(text) {
    return String(text || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function button(ctx, label, href) {
    return ctx.link(el("a", "mm-btn", label), href);
  }
  function copy(sec, ctx, textKey) {
    var text = sec[textKey || "body"];
    if (!sec.eyebrow && !sec.heading && !text && !sec.ctaLabel) return null;
    return add(
      el("div", "mm-copy"),
      sec.eyebrow && el("span", "mm-eyebrow", sec.eyebrow),
      sec.heading && el("h2", "", sec.heading),
      text && el("p", "", text),
      sec.ctaLabel && button(ctx, sec.ctaLabel, sec.ctaHref),
    );
  }
  /** Nothing to show yet: shoppers see no section, the merchant sees what to add. */
  function empty(box, ctx, hint) {
    if (!ctx.preview) return false;
    box.appendChild(el("div", "mm-empty", hint));
    return true;
  }
  function icon(path) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", path);
    svg.appendChild(p);
    return svg;
  }
  function iconButton(label, path, onClick) {
    var b = el("button", "mm-arrow");
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.appendChild(icon(path));
    b.addEventListener("click", onClick);
    return b;
  }
  /** Previous / next buttons for a horizontally scrolling track. */
  function arrows(track) {
    var step = function (dir) {
      return function () {
        var rtl = getComputedStyle(track).direction === "rtl" ? -1 : 1;
        track.scrollBy({ left: dir * rtl * track.clientWidth * 0.9, behavior: STILL ? "auto" : "smooth" });
      };
    };
    return add(el("div", "mm-arrows"), iconButton("Previous", "M15 5l-7 7 7 7", step(-1)), iconButton("Next", "M9 5l7 7-7 7", step(1)));
  }
  function stars(n) {
    var count = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
    if (!count) return null;
    var s = el("span", "mm-stars", "★★★★★".slice(0, count) + "☆☆☆☆☆".slice(count));
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", count + " out of 5");
    return s;
  }

  // ---------------------------------------------------------------- the merchant's own product card
  // card: { mode: "draw", draw: { h, bg, radius, border, shadow, layers } } or { mode: "code", html, css }, made in
  // StoreCardDesigner.js. Drawn cards are 300 units wide and scale with their column. Both kinds live in a shadow root:
  // their CSS cannot reach the page, and .mm-own--code (.sfOwnCard in the default design) keeps "position: fixed" inside the card.
  var CARD_WIDTH = 300;
  var SVG = "http://www.w3.org/2000/svg";
  var CARD_TEXT = { name: 1, price: 1, oldPrice: 1, category: 1, stock: 1, text: 1 };
  var CARD_CSS =
    ":host{display:block;height:100%}*{box-sizing:border-box}.mm-fit{container-type:inline-size}" +
    ".mm-draw{position:relative;overflow:hidden}.mm-draw>*{position:absolute}.mm-draw img{display:block;width:100%;height:100%}" +
    ".mm-draw svg{overflow:visible}.mm-t{line-height:1.25}.mm-t span{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}" +
    ".mm-b{display:flex;align-items:center;justify-content:center;line-height:1.1;white-space:nowrap;overflow:hidden}";
  // The card is one link, so links and buttons inside it are only for looks.
  var CODE_CSS = ":host{display:block;height:100%}*,*::before,*::after{box-sizing:border-box}img{max-width:100%}a,button{pointer-events:none}\n";

  function colour(v, none) {
    return /^#[0-9a-f]{6}$/i.test(v || "") ? v : none;
  }
  function num(v, low, high, other) {
    var n = Number(v);
    return isFinite(n) && v !== "" && v !== null ? Math.min(high, Math.max(low, n)) : other;
  }
  function unit(n) {
    return (n / CARD_WIDTH) * 100 + "cqw";
  }
  function cardValues(p, money) {
    var raw = p.raw || {};
    var off = p.compare > p.price ? Math.round((1 - p.price / p.compare) * 100) : 0;
    return {
      name: p.name || "",
      price: money(p.price),
      old_price: p.compare ? money(p.compare) : "",
      discount: off ? off + "%" : "",
      image: imageUrl(p.images[0]),
      image2: imageUrl(p.images[1]) || imageUrl(p.images[0]),
      category: raw.category || "",
      description: String(raw.description || "").slice(0, 300),
      stock: raw.inStock === false ? "Out of stock" : "In stock",
    };
  }
  function drawLayer(l, v, h, kept) {
    var type = String(l.type);
    var w = num(l.w, 1, 900, 60), lh = num(l.h, 1, 900, 20);
    var size = num(l.size, 6, 90, 14);
    var line = num(l.line, 0, 60, 0);
    var n;
    if (type === "photo" || type === "picture") {
      var src = type === "photo" ? v.image : imageUrl(l.src);
      n = el("div");
      n.style.overflow = "hidden";
      n.style.borderRadius = unit(num(l.round, 0, 450, 0));
      if (src) {
        var old = (kept[src] || []).pop(); // already loaded: no flicker while the designer redraws
        var img = add(n, old || picture(src, "", 640)).firstChild;
        img.style.objectFit = l.fit === "contain" ? "contain" : "cover";
      } else n.style.background = "rgb(128 128 128 / .18)";
    } else if (CARD_TEXT[type]) {
      var text = { name: v.name, price: v.price, oldPrice: v.old_price, category: v.category, stock: v.stock, text: String(l.text || "") }[type];
      if (!text) return null;
      n = el("div", "mm-t");
      var span = add(n, el("span", "", text)).firstChild;
      span.dir = "auto";
      span.style.webkitLineClamp = String(Math.max(1, Math.floor(lh / (size * 1.25) + 0.05)));
      if (type === "text") span.style.whiteSpace = "pre-line";
      if (type === "oldPrice") n.style.textDecoration = "line-through";
      n.style.textAlign = /^(left|center|right)$/.test(l.align) ? l.align : "left";
    } else if (type === "badge" || type === "button") {
      if (type === "badge" && !v.discount) return null;
      n = el("div", "mm-b", type === "badge" ? String(l.text || "-{n}%").replace("{n}", parseInt(v.discount, 10)) : String(l.text || "View"));
      n.style.background = colour(l.fill, "transparent");
      n.style.borderRadius = unit(num(l.round, 0, 450, 0));
    } else if (type === "rect" || type === "ellipse") {
      n = el("div");
      n.style.background = colour(l.fill, "transparent");
      if (line) n.style.border = unit(line) + " solid " + colour(l.color, "#111111");
      n.style.borderRadius = type === "ellipse" ? "50%" : unit(num(l.round, 0, 450, 0));
    } else if (type === "line" || type === "draw") {
      var pts = (Array.isArray(l.points) ? l.points : []).map(function (x) { return num(x, 0, 1000, 0); });
      if (pts.length < 2) return null;
      n = document.createElementNS(SVG, "svg");
      n.setAttribute("viewBox", "0 0 " + w + " " + lh);
      n.setAttribute("preserveAspectRatio", "none");
      var d = "";
      for (var i = 0; i + 1 < pts.length; i += 2) d += (i ? "L" : "M") + ((pts[i] * w) / 1000).toFixed(1) + " " + ((pts[i + 1] * lh) / 1000).toFixed(1);
      if (pts.length === 2) d += "h.01"; // a dot
      var path = document.createElementNS(SVG, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", colour(l.color, "#111111"));
      path.setAttribute("stroke-width", String(line || 3));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      n.appendChild(path);
    } else return null;
    if (n.className === "mm-t" || n.className === "mm-b") {
      n.style.color = colour(l.color, "#111111");
      n.style.fontSize = "max(10px, " + unit(size) + ")"; // two columns on a phone: still readable
      n.style.fontWeight = l.bold ? "700" : "400";
    }
    n.style.left = (num(l.x, -900, 900, 0) / CARD_WIDTH) * 100 + "%";
    n.style.top = (num(l.y, -900, 900, 0) / h) * 100 + "%";
    n.style.width = (w / CARD_WIDTH) * 100 + "%";
    n.style.height = (lh / h) * 100 + "%";
    n.style.opacity = String(num(l.opacity, 0, 100, 100) / 100);
    return n;
  }
  function drawCard(draw, v, kept) {
    var h = num(draw.h, 120, 700, 400);
    var box = el("div", "mm-draw");
    box.style.aspectRatio = CARD_WIDTH + " / " + h;
    box.style.background = colour(draw.bg, "#ffffff");
    box.style.borderRadius = unit(num(draw.radius, 0, 150, 0));
    var shade = [];
    if (colour(draw.border)) shade.push("inset 0 0 0 1px " + draw.border);
    if (draw.shadow) shade.push("0 3px 12px rgb(0 0 0 / .14)");
    box.style.boxShadow = shade.join(",");
    (Array.isArray(draw.layers) ? draw.layers : []).slice(0, 150).forEach(function (l) { if (l) add(box, drawLayer(l, v, h, kept)); });
    return add(el("div", "mm-fit"), box);
  }

  var CODE_TAGS = " a abbr article aside b blockquote br button center dd del div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img ins li main mark ol p picture s section small span strong sub sup time u ul svg g path circle ellipse rect line polyline polygon defs lineargradient radialgradient stop title ";
  var CODE_DROP = " script iframe object embed noscript template link meta base input select textarea video audio canvas math ";
  var CODE_ATTRS = /^(class|id|style|title|alt|src|width|height|dir|lang|role|loading|aria-[a-z]+|data-[a-z0-9-]+|viewbox|d|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|points|transform|fill|fill-rule|fill-opacity|clip-rule|stroke|stroke-[a-z]+|opacity|offset|stop-color|stop-opacity|gradientunits|gradienttransform|preserveaspectratio|xmlns)$/i;
  var parsed = Object.create(null);
  /** The merchant's HTML as an inert document: nothing in it loads or runs. */
  function parseCode(html) {
    if (!parsed[html]) {
      if (Object.keys(parsed).length > 20) parsed = Object.create(null);
      var doc = new DOMParser().parseFromString(html, "text/html");
      var css = Array.prototype.map.call(doc.querySelectorAll("style"), function (s) { return s.textContent; }).join("\n");
      parsed[html] = { nodes: Array.prototype.slice.call(doc.body.childNodes), css: css };
    }
    return parsed[html];
  }
  /** {{name}} etc. Only ever becomes text or an attribute value, so product data cannot add HTML. */
  function fillIn(text, v, inCss) {
    return text.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, function (all, key) {
      var value = Object.prototype.hasOwnProperty.call(v, key) ? String(v[key]) : "";
      return inCss ? value.replace(/["'()\\\s;]/g, function (c) { return "%" + c.charCodeAt(0).toString(16); }) : value;
    });
  }
  function rebuild(node, v, parent) {
    if (node.nodeType === 3) return void parent.appendChild(document.createTextNode(fillIn(node.nodeValue, v)));
    if (node.nodeType !== 1) return;
    var tag = node.localName.toLowerCase();
    if (tag === "style" || CODE_DROP.indexOf(" " + tag + " ") !== -1) return;
    var rule = (node.getAttribute("data-if") || "").trim();
    if (rule && Boolean(v[rule.replace(/^!/, "")]) === (rule.charAt(0) === "!")) return;
    var to = parent;
    if (CODE_TAGS.indexOf(" " + tag + " ") !== -1) {
      var svg = node.namespaceURI === SVG;
      to = svg ? document.createElementNS(SVG, node.localName) : document.createElement(tag);
      Array.prototype.forEach.call(node.attributes, function (a) {
        if (!CODE_ATTRS.test(a.name)) return;
        var value = fillIn(a.value, v, a.name === "style");
        if (a.name === "src" && (tag !== "img" || !(value = imageUrl(value)))) return;
        to.setAttribute(a.name, value);
      });
      if (tag === "img") {
        if (!to.getAttribute("src")) return;
        to.loading = "lazy";
        if (!to.hasAttribute("alt")) to.alt = "";
      }
      if (tag === "button") {
        to.type = "button";
        to.tabIndex = -1;
      }
      parent.appendChild(to);
    }
    Array.prototype.forEach.call(node.childNodes, function (c) { rebuild(c, v, to); });
  }
  function codeCard(card, v, root) {
    var code = parseCode(String(card.html || ""));
    var style = el("style");
    style.textContent = CODE_CSS + (code.css + "\n" + String(card.css || "")).replace(/@import[^;]*;?/gi, "").replace(/:root\b/g, ":host");
    root.appendChild(style);
    code.nodes.forEach(function (n) { rebuild(n, v, root); });
  }
  /** True when the merchant made a card of their own. */
  function hasCard(card) {
    return Boolean(card && ((card.mode === "draw" && card.draw) || (card.mode === "code" && String(card.html || "").trim())));
  }
  function fillCard(host, p, card, money) {
    var root = host.shadowRoot || host.attachShadow({ mode: "open" });
    var v = cardValues(p, money);
    var kept = Object.create(null);
    Array.prototype.forEach.call(root.querySelectorAll(".mm-draw img"), function (img) {
      var src = img.mmSrc || img.getAttribute("src");
      (kept[src] = kept[src] || []).push(img);
    });
    root.textContent = "";
    if (card.mode === "code") return codeCard(card, v, root);
    root.appendChild(el("style", "", CARD_CSS));
    root.appendChild(drawCard(card.draw || {}, v, kept));
  }

  function productCard(p, ctx) {
    var own = hasCard(ctx.card);
    var card = el("a", own ? "mm-card mm-own mm-own--" + ctx.card.mode : "mm-card");
    card.href = p.url;
    card.target = "_top";
    if (own) {
      card.setAttribute("aria-label", p.name + ", " + ctx.money(p.price));
      fillCard(add(card, el("div")).firstChild, p, ctx.card, ctx.money);
      return card;
    }
    var price = el("span", "", ctx.money(p.price));
    if (p.compare) price.appendChild(el("s", "", ctx.money(p.compare)));
    return add(card, p.images[0] ? picture(p.images[0], p.name, 640) : el("div", "mm-card__none"), el("b", "", p.name), price);
  }
  /** YouTube, Vimeo or a video file. Anything else is not embedded. */
  function videoSource(raw) {
    var url;
    try {
      url = new URL(String(raw || "").trim(), location.origin);
    } catch (e) {
      return null;
    }
    if (!/^https?:$/.test(url.protocol) || !String(raw || "").trim()) return null;
    var host = url.hostname.replace(/^(www|m)\./, "");
    var id = "";
    if (host === "youtu.be") id = url.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") id = url.searchParams.get("v") || (url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/) || [])[1] || "";
    if (/^[\w-]{6,20}$/.test(id)) return { frame: "https://www.youtube-nocookie.com/embed/" + id, tall: /^\/shorts\//.test(url.pathname) };
    var vimeo = /(^|\.)vimeo\.com$/.test(host) && url.pathname.match(/\/(\d{5,})/);
    if (vimeo) return { frame: "https://player.vimeo.com/video/" + vimeo[1] };
    return /\.(mp4|webm|mov|m4v)$/i.test(url.pathname) ? { file: url.href } : null;
  }
  function whatsappNumber(raw, countryCode) {
    var d = String(raw || "").replace(/\D/g, "").replace(/^00/, "");
    if (d.charAt(0) === "0" && countryCode === "PK") d = "92" + d.slice(1);
    return d.length >= 8 ? d : "";
  }

  // ---------------------------------------------------------------- components
  // (sec, box, ctx): fill box; return false to leave the section out.
  var RENDER = {
    split_feature: function (sec, box, ctx) {
      var src = imageUrl(sec.imageUrl);
      box.classList.toggle("mm-right", sec.imagePosition === "right");
      add(box, src && picture(src, sec.heading), copy(sec, ctx));
    },
    rich_text: function (sec, box, ctx) {
      add(box, copy(sec, ctx));
    },
    promo_banner: function (sec, box, ctx) {
      var src = imageUrl(sec.imageUrl);
      add(box, src && picture(src, ""), copy(sec, ctx));
    },
    featured_products: function (sec, box, ctx) {
      if (!ctx.products.length) return empty(box, ctx, "Your products will show here.");
      var grid = el("div", "mm-grid");
      ctx.products.slice(0, Math.max(1, Number(sec.limit) || 6)).forEach(function (p) { grid.appendChild(productCard(p, ctx)); });
      add(box, copy(sec, ctx, "subtitle"), grid);
    },
    pillars: function (sec, box, ctx) {
      var grid = el("div", "mm-grid");
      items(sec, function (it) { return it.title || it.text; }).forEach(function (it) {
        grid.appendChild(add(el("div", "mm-pillar"), el("b", "", it.title), el("p", "", it.text)));
      });
      add(box, copy(sec, ctx, "subtitle"), grid);
    },
    faq_preview: function (sec, box, ctx) {
      add(box, copy(sec, ctx, "subtitle"));
      items(sec, function (it) { return it.q; }).forEach(function (it) {
        box.appendChild(add(el("details"), el("summary", "", it.q), el("p", "", it.a)));
      });
    },

    slideshow: function (sec, box, ctx) {
      var slides = items(sec, function (it) { return imageUrl(it.image); });
      if (!slides.length) return empty(box, ctx, "Add a photo to your first slide.");
      var track = el("div", "mm-slides");
      track.tabIndex = 0;
      track.setAttribute("role", "group");
      track.setAttribute("aria-label", sec.heading || "Slideshow");
      slides.forEach(function (it, i) {
        var img = picture(imageUrl(it.image), it.heading || "");
        if (!i) img.loading = "eager";
        track.appendChild(add(el("div", "mm-slide"), img, copy({ heading: it.heading, body: it.text, ctaLabel: it.ctaLabel, ctaHref: it.ctaHref }, ctx)));
      });
      box.appendChild(track);
      if (slides.length < 2) return;
      box.appendChild(arrows(track));
      if (!sec.autoplay || STILL) return;
      var held = false;
      box.addEventListener("pointerenter", function () { held = true; });
      box.addEventListener("pointerleave", function () { held = false; });
      box.addEventListener("focusin", function () { held = true; });
      box.addEventListener("focusout", function () { held = false; });
      every(box, 5000, function () {
        if (held || document.hidden) return;
        var rtl = getComputedStyle(track).direction === "rtl" ? -1 : 1;
        var next = (Math.round(Math.abs(track.scrollLeft) / track.clientWidth) + 1) % slides.length;
        track.scrollTo({ left: rtl * next * track.clientWidth, behavior: "smooth" });
      });
    },
    image_cards: function (sec, box, ctx) {
      var cards = items(sec, function (it) { return it.title || imageUrl(it.image); });
      if (!cards.length) return empty(box, ctx, "Add a card with a photo, a name and a link.");
      var grid = el("div", "mm-grid mm-tiles");
      cards.forEach(function (it) {
        var src = imageUrl(it.image);
        var card = it.href ? ctx.link(el("a", "mm-tile"), it.href) : el("div", "mm-tile");
        grid.appendChild(add(card, src ? picture(src, "") : null, add(el("span"), el("b", "", it.title), it.text && el("small", "", it.text))));
      });
      add(box, copy(sec, ctx), grid);
    },
    product_row: function (sec, box, ctx) {
      var from = String(sec.source || "newest");
      var list = ctx.products.slice();
      if (from === "sale") list = list.filter(function (p) { return p.compare; });
      else if (from.indexOf("collection:") === 0) list = list.filter(function (p) { return (p.raw.collectionHandles || []).indexOf(from.slice(11)) !== -1; });
      else list.sort(function (a, b) { return new Date(b.raw.createdAt || 0) - new Date(a.raw.createdAt || 0); });
      if (!list.length) return empty(box, ctx, from === "sale" ? "No product has a sale price yet." : "No products here yet.");
      var row = el("div", "mm-row");
      list.slice(0, Number(sec.limit) || 8).forEach(function (p) { row.appendChild(productCard(p, ctx)); });
      add(box, add(el("div", "mm-head"), copy(sec, ctx) || el("div"), list.length > 2 && arrows(row)), row);
    },
    gallery: function (sec, box, ctx) {
      var photos = items(sec, function (it) { return imageUrl(it.image); });
      if (!photos.length) return empty(box, ctx, "Add photos to your gallery.");
      var grid = el("div", "mm-gallery");
      photos.forEach(function (it) {
        var img = picture(imageUrl(it.image), it.text || "");
        grid.appendChild(it.href ? add(ctx.link(el("a"), it.href), img) : img);
      });
      add(box, copy(sec, ctx), grid);
    },
    video: function (sec, box, ctx) {
      var src = videoSource(sec.videoUrl);
      if (!src) return empty(box, ctx, "Paste a YouTube, Vimeo or .mp4 link.");
      var frame = el("div", src.tall ? "mm-video mm-video--tall" : "mm-video");
      var v;
      if (src.frame) {
        v = el("iframe");
        v.title = sec.heading || "Video";
        v.loading = "lazy";
        v.allow = "fullscreen; picture-in-picture; encrypted-media";
        v.allowFullscreen = true;
        v.referrerPolicy = "strict-origin-when-cross-origin";
        v.src = src.frame;
      } else {
        v = el("video");
        v.controls = true;
        v.playsInline = true;
        v.preload = "metadata";
        if (imageUrl(sec.imageUrl)) v.poster = imageUrl(sec.imageUrl);
        v.src = src.file;
      }
      add(box, copy(sec, ctx), add(frame, v));
    },
    before_after: function (sec, box, ctx) {
      var a = imageUrl(sec.beforeImage), b = imageUrl(sec.afterImage);
      if (!a || !b) return empty(box, ctx, "Add a “before” and an “after” photo.");
      var wrap = el("div", "mm-compare");
      var range = el("input");
      range.type = "range";
      range.min = 0;
      range.max = 100;
      range.value = 50;
      range.setAttribute("aria-label", "Compare before and after");
      range.addEventListener("input", function () { wrap.style.setProperty("--mm-cut", range.value + "%"); });
      add(wrap, picture(b, sec.afterLabel || "After"), picture(a, sec.beforeLabel || "Before"), el("span", "", sec.beforeLabel || "Before"), el("span", "", sec.afterLabel || "After"), el("i"), range);
      add(box, copy(sec, ctx), wrap);
    },
    testimonials: function (sec, box, ctx) {
      var grid = el("div", "mm-grid");
      function quote(it) {
        grid.appendChild(add(el("figure", "mm-quote"), stars(it.stars), el("blockquote", "", it.text), add(el("figcaption"), el("b", "", it.name), it.note && el("small", "", it.note))));
      }
      add(box, copy(sec, ctx), grid);
      if (sec.source === "own") {
        var own = items(sec, function (it) { return it.text; });
        own.forEach(quote);
        return own.length ? undefined : empty(box, ctx, "Add what your customers told you.");
      }
      // Approved reviews of the store's reviewed products.
      var rated = ctx.products.filter(function (p) { return p.raw.rating && p.raw.rating.count > 0; }).slice(0, 4);
      if (!rated.length) return empty(box, ctx, "Approved product reviews will show here. You have none yet.");
      box.hidden = true;
      Promise.all(
        rated.map(function (p) {
          return fetch("/api/v1/public/store/" + encodeURIComponent(ctx.slug) + "/products/" + encodeURIComponent(p.id) + "/reviews")
            .then(function (r) { return r.ok ? r.json() : {}; })
            .then(function (d) {
              return (d.reviews || []).filter(function (r) { return r.body; }).map(function (r) { return { stars: r.rating, text: r.body, name: r.authorName, note: p.name }; });
            })
            .catch(function () { return []; });
        }),
      ).then(function (lists) {
        var found = [].concat.apply([], lists).slice(0, 6);
        found.forEach(quote);
        box.hidden = !found.length;
      });
    },
    logos: function (sec, box, ctx) {
      var logos = items(sec, function (it) { return imageUrl(it.image); });
      if (!logos.length) return empty(box, ctx, "Add logos: brands you sell, payment or delivery partners.");
      var row = el("div", "mm-logos");
      logos.forEach(function (it) {
        var img = picture(imageUrl(it.image), it.text || "");
        row.appendChild(it.href ? add(ctx.link(el("a"), it.href), img) : img);
      });
      add(box, sec.heading && el("p", "mm-logos__title", sec.heading), row);
    },
    stats: function (sec, box, ctx) {
      var list = items(sec, function (it) { return it.title; });
      if (!list.length) return empty(box, ctx, "Add a number and what it stands for.");
      var grid = el("div", "mm-grid mm-stats");
      list.forEach(function (it) { grid.appendChild(add(el("div"), el("b", "", it.title), el("span", "", it.text))); });
      add(box, copy(sec, ctx), grid);
    },
    steps: function (sec, box, ctx) {
      var list = items(sec, function (it) { return it.title || it.text; });
      if (!list.length) return empty(box, ctx, "Add the first step.");
      var ol = el("ol", "mm-grid mm-steps");
      list.forEach(function (it) { ol.appendChild(add(el("li"), el("b", "", it.title), it.text && el("p", "", it.text))); });
      add(box, copy(sec, ctx), ol);
    },
    size_table: function (sec, box, ctx) {
      var rows = lines(sec.rows).map(function (l) { return l.split(/\s*[|,\t]\s*/); });
      if (rows.length < 2) return empty(box, ctx, "Write one row per line, with | between the columns.");
      var width = Math.max.apply(null, rows.map(function (r) { return r.length; }));
      var table = el("table");
      rows.forEach(function (r, i) {
        var tr = el("tr");
        for (var c = 0; c < width; c++) {
          var cell = el(!i || !c ? "th" : "td", "", r[c] || "");
          if (!i) cell.scope = "col";
          else if (!c) cell.scope = "row";
          tr.appendChild(cell);
        }
        table.appendChild(tr);
      });
      var scroller = add(el("div", "mm-table"), table);
      scroller.tabIndex = 0;
      scroller.setAttribute("role", "region");
      scroller.setAttribute("aria-label", sec.heading || "Table");
      add(box, copy(sec, ctx), scroller);
    },
    marquee: function (sec, box, ctx) {
      var texts = lines(sec.text);
      if (!texts.length) return empty(box, ctx, "Write the words that should run across the page.");
      var once = [];
      while (once.length < 8) once = once.concat(texts);
      var track = el("div", "mm-marquee");
      track.style.setProperty("--mm-time", once.join("").length * 0.22 + 10 + "s");
      [0, 1].forEach(function (copyNo) {
        var group = el("div");
        once.forEach(function (t, i) {
          var s = el("span", "", t);
          if (copyNo || i >= texts.length) s.setAttribute("aria-hidden", "true");
          group.appendChild(s);
        });
        track.appendChild(group);
      });
      box.appendChild(track);
    },
    countdown: function (sec, box, ctx) {
      var end = Date.parse(sec.endsAt || "");
      if (!end) return empty(box, ctx, "Choose when the offer ends.");
      if (end <= Date.now()) return ended();
      var clock = el("div", "mm-clock");
      clock.setAttribute("role", "timer");
      var cells = ["Days", "Hours", "Minutes", "Seconds"].map(function (name) {
        var n = el("b");
        clock.appendChild(add(el("div"), n, el("small", "", name)));
        return n;
      });
      function tick() {
        var s = Math.floor((end - Date.now()) / 1000);
        if (s < 0) {
          box.textContent = "";
          if (ended() === false) box.hidden = true;
          return false;
        }
        [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach(function (v, i) {
          var t = (v < 10 ? "0" : "") + v;
          if (cells[i].textContent !== t) cells[i].textContent = t;
        });
      }
      add(box, copy({ eyebrow: sec.eyebrow, heading: sec.heading, body: sec.body }, ctx), clock, sec.ctaLabel && button(ctx, sec.ctaLabel, sec.ctaHref));
      tick();
      every(box, 1000, tick);
      function ended() {
        if (sec.endedText) return void box.appendChild(add(el("div", "mm-copy"), el("h2", "", sec.endedText)));
        return empty(box, ctx, "This countdown has ended, so shoppers no longer see it.");
      }
    },
    newsletter: function (sec, box, ctx) {
      var form = el("form", "mm-form");
      var input = el("input");
      input.type = "email";
      input.required = true;
      input.maxLength = 160;
      input.autocomplete = "email";
      input.placeholder = sec.placeholder || "Your email";
      input.setAttribute("aria-label", sec.placeholder || "Your email");
      var send = el("button", "mm-btn", sec.buttonText || "Subscribe");
      send.type = "submit";
      var note = el("p", "mm-form__note");
      note.setAttribute("role", "status");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (ctx.preview || send.disabled) return;
        send.disabled = true;
        note.textContent = "";
        fetch("/api/v1/public/store/" + encodeURIComponent(ctx.slug) + "/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: input.value.trim() }),
        })
          .then(function (r) {
            if (!r.ok) throw new Error(r.status === 429 ? "Too many tries. Please try again later." : "That did not work. Please check your email address.");
            input.value = "";
            note.textContent = sec.thanksText || "Thank you! You are on the list.";
          })
          .catch(function (err) { note.textContent = err instanceof TypeError ? "No connection. Please try again." : err.message; })
          .then(function () { send.disabled = false; });
      });
      add(box, copy(sec, ctx), add(form, input, send), note);
    },
    contact: function (sec, box, ctx) {
      var list = el("div", "mm-contact");
      var wa = whatsappNumber(sec.whatsapp, ctx.countryCode);
      var waHref = wa && "https://wa.me/" + wa + (sec.message ? "?text=" + encodeURIComponent(sec.message) : "");
      function row(label, value, href) {
        if (!value) return;
        var v = el(href ? "a" : "span", "", value);
        if (href) {
          v.href = href;
          v.target = /^https/.test(href) ? "_blank" : "_top";
          v.rel = "noopener";
        }
        list.appendChild(add(el("div"), el("small", "", label), v));
      }
      row("WhatsApp", wa && sec.whatsapp, waHref);
      row("Phone", sec.phone, "tel:" + String(sec.phone || "").replace(/[^\d+]/g, ""));
      row("Email", sec.email, "mailto:" + String(sec.email || "").trim());
      row("Address", sec.address, sec.address && "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(sec.address));
      row("Open", sec.hours);
      if (!list.childNodes.length) return empty(box, ctx, "Add your WhatsApp number, phone, email or address.");
      add(box, copy(sec, ctx), list);
      if (sec.floating && wa) {
        var chat = el("a", "mm-wa");
        chat.href = waHref;
        chat.target = "_blank";
        chat.rel = "noopener";
        chat.setAttribute("aria-label", "Chat on WhatsApp");
        chat.appendChild(icon("M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.200 8.200 0 0 1-4.200-1.150l-.3-.18-2.950.77.79-2.880-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.140c-.25-.120-1.460-.720-1.690-.8-.23-.080-.39-.120-.56.130-.160.240-.640.8-.780.960-.140.170-.290.190-.540.060a6.700 6.700 0 0 1-3.350-2.930c-.250-.430.250-.4.720-1.340.080-.170.040-.310-.020-.430-.060-.120-.560-1.340-.760-1.840-.2-.480-.410-.420-.560-.430h-.480c-.160 0-.430.060-.660.310-.220.250-.860.850-.860 2.070s.890 2.400 1.010 2.560c.120.170 1.750 2.670 4.230 3.740 1.570.680 2.190.740 2.970.620.480-.070 1.460-.6 1.670-1.170.2-.580.2-1.070.140-1.180-.060-.1-.220-.160-.470-.290Z"));
        box.appendChild(chat);
      }
    },
  };

  /** Repeats while the section is on the page; fn returning false stops it. */
  function every(box, ms, fn) {
    var seen = false;
    var t = setInterval(function () {
      if (box.isConnected) seen = true;
      else if (seen) return clearInterval(t);
      else return;
      if (fn() === false) clearInterval(t);
    }, ms);
  }

  function mount(host, sections, ctx) {
    var before = host.__mmNodes || {};
    var now = {};
    var order = [];
    (Array.isArray(sections) ? sections : []).forEach(function (sec, i) {
      if (!sec || sec.visible === false || !Object.prototype.hasOwnProperty.call(RENDER, sec.type)) return;
      var id = String(sec.id || i);
      var json = JSON.stringify(/^(featured_products|product_row)$/.test(sec.type) ? [sec, ctx.card || null] : sec);
      var old = before[id];
      if (!old || old.json !== json) {
        var box = el("section", "mm-sec mm-sec--" + sec.type);
        if (/^(soft|accent|dark)$/.test(sec.tone || "")) box.classList.add("mm-tone", "mm-tone--" + sec.tone);
        if (sec.id) box.setAttribute("data-mm-section", sec.id);
        old = { json: json, node: RENDER[sec.type](sec, box, ctx) === false ? null : box };
      }
      now[id] = old;
      if (old.node) order.push(old.node);
    });
    host.__mmNodes = now;
    Array.prototype.slice.call(host.childNodes).forEach(function (n) { if (order.indexOf(n) === -1) n.remove(); });
    order.forEach(function (n, i) { if (host.childNodes[i] !== n) host.insertBefore(n, host.childNodes[i] || null); });
  }

  window.MMComponents = { types: Object.keys(RENDER), mount: mount, hasCard: hasCard, fillCard: fillCard, videoSource: videoSource, whatsappNumber: whatsappNumber };
})();
