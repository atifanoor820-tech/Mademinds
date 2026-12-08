/* Holey — pick six donuts, choose a pickup day + time, box it up. */
(() => {
  "use strict";

  // ---------- DATA ----------
  const OPEN_HOUR = 7, CLOSE_HOUR = 14, SLOT_MIN = 30, LEAD_MIN = 30;
  const CLOSED_DAYS = [1]; // Monday
  // In store mode the storefront checkout prices the order, so no in-theme deal or day specials.
  const BOX_SIZE = 6, DEAL = window.MM && window.MM.hasProducts ? 0 : 2, SPECIAL_OFF = 0.5;

  const DEMO_ITEMS = [
    // Photos live in img/<id>.webp (cut from free Pexels photos); the SVG fields are only a fallback.
    { id: "glazed",     name: "Glazed",             price: 3.25, kind: "ring", icing: "#f6c776", glaze: true },
    { id: "chocolate",  name: "Chocolate drizzle",  price: 3.75, kind: "ring", icing: "#4b2617", top: "drizzle", tc: ["#e8e08a"] },
    { id: "sprinkle",   name: "Rainbow sprinkle",   price: 3.75, kind: "ring", icing: "#fbf6f2", top: "sprinkles", tc: ["#e23b4f", "#3aa356", "#f39a2b", "#f4d24a", "#fff"] },
    { id: "cookie",     name: "Cookies & cream",    price: 4.00, kind: "ring", icing: "#f6efe2", top: "crumbs", tc: ["#2a1a14", "#3b2519", "#6b4630"] },
    { id: "caramel",    name: "Caramel crunch",     price: 4.00, kind: "ring", icing: "#e9b77c", top: "crumbs", tc: ["#b86a1c", "#4b2617"] },
    { id: "cinnamon",   name: "Cinnamon sugar",     price: 3.25, kind: "sugar" },
    { id: "strawberry", name: "Strawberry crumble", price: 3.75, kind: "ring", icing: "#eed8c8", top: "crumbs", tc: ["#f0c2b8", "#fff"] },
    { id: "brownie",    name: "Vanilla brownie",    price: 4.25, kind: "ring", icing: "#f5dcb8", top: "crumbs", tc: ["#4b2617", "#6b3a1f"] },
    { id: "rockyroad",  name: "Rocky road",         price: 4.50, kind: "ring", icing: "#3a1c10", top: "dots", tc: ["#f4f0e0", "#8fd3ff"] },
    { id: "coconut",    name: "Coconut snow",       price: 4.25, kind: "ring", icing: "#fbfaf7", top: "crumbs", tc: ["#fff", "#ece8df"], days: [5, 6, 0], daysLabel: "Fri–Sun" },
    { id: "flatwhite",  name: "Flat white",         price: 4.00, kind: "cup" },
    { id: "holes",      name: "Donut holes",        price: 3.50, kind: "holes" },
  ];
  // Merchant storefront (MadeMinds): the menu is the store's products; the box checks out on the store cart.
  const MM = window.MM && window.MM.hasProducts ? window.MM : null;
  const ITEMS = MM
    ? MM.products.slice(0, 12).map((p, i) => ({ id: "p" + i, name: p.name, price: p.price, kind: "ring", icing: "#f6c776", glaze: true, photo: p.images[0], mm: p }))
    : DEMO_ITEMS;
  const BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
  // Daily special: weekday -> item id (50¢ off on that pickup day)
  const SPECIALS = MM ? {} : { 0: "caramel", 2: "cookie", 3: "sprinkle", 4: "rockyroad", 5: "chocolate", 6: "strawberry" };

  // ---------- HELPERS ----------
  const $ = s => document.querySelector(s);
  // Store data (names, photos, sizes...) is plain text: always pass it through esc() before it goes into HTML.
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const money = n => (MM ? MM.money(n) : "$" + n.toFixed(2));
  const pad = n => String(n).padStart(2, "0");
  const fmtTime = (h, m) => `${h}:${pad(m)}`;
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmtDay = d => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const fmtLong = d => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const isClosed = d => CLOSED_DAYS.includes(d.getDay());
  const sameDay = (a, b) => dayKey(a) === dayKey(b);

  function rng(seed) {
    let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  const circ = (cx, cy, r) => `M${cx - r},${cy}a${r},${r} 0 1,0 ${r * 2},0a${r},${r} 0 1,0 ${-r * 2},0`;
  function wavy(seed, base, amp, k) {
    const r = rng(seed), ph = r() * 6, pts = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const rad = base + amp * Math.sin(k * a + ph) + amp * 0.6 * Math.sin(3 * a + ph * 2);
      pts.push(`${(50 + rad * Math.cos(a)).toFixed(2)},${(50 + rad * Math.sin(a)).toFixed(2)}`);
    }
    return "M" + pts.join("L") + "Z";
  }
  function ringPos(r, min, max) {
    const a = r() * Math.PI * 2, d = min + r() * (max - min);
    return [50 + d * Math.cos(a), 50 + d * Math.sin(a)];
  }

  // ---------- DONUT ART ----------
  // Real photos: drop files named like img/glazed.png (or .webp / .jpg) into the img folder.
  // Best: top-view, transparent background, square. Missing photos fall back to the SVG drawing.
  const PHOTOS = {};
  ITEMS.forEach(item => { if (item.photo) PHOTOS[item.id] = item.photo; }); // store product photos
  function loadPhotos(onFound) {
    ITEMS.forEach(item => {
      if (item.photo) return;
      const exts = ["webp", "png", "jpg", "jpeg"];
      const tryNext = i => {
        if (i >= exts.length) return;
        const src = `img/${item.id}.${exts[i]}`, im = new Image();
        im.onload = () => { PHOTOS[item.id] = src; onFound(); };
        im.onerror = () => tryNext(i + 1);
        im.src = src;
      };
      tryNext(0);
    });
  }

  function art(item) {
    if (PHOTOS[item.id]) return `<img class="art photo" src="${esc(PHOTOS[item.id])}" alt="" draggable="false">`;
    const r = rng(item.id);
    const DOUGH = "#d9913f", DOUGH_LIGHT = "#f0b464";
    let g = "";
    const doughRing = `<path d="${circ(50, 50, 45)}${circ(50, 50, 13)}" fill="${DOUGH}" fill-rule="evenodd"/>
      <path d="${circ(50, 50, 41)}${circ(50, 50, 17)}" fill="${DOUGH_LIGHT}" fill-rule="evenodd" opacity=".55"/>`;

    if (item.kind === "ring") {
      g += doughRing;
      g += `<path d="${wavy(item.id, 37, 2.2, 7)}${circ(50, 50, 17.5)}" fill="${item.icing}" fill-rule="evenodd" ${item.glaze ? 'opacity=".75"' : ""}/>`;
      if (item.top === "sprinkles") {
        for (let i = 0; i < 22; i++) {
          const [x, y] = ringPos(r, 21, 33), rot = r() * 180, c = item.tc[i % item.tc.length];
          g += `<rect x="${(x - 3).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="6" height="2.2" rx="1.1" fill="${c}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
        }
      } else if (item.top === "crumbs") {
        for (let i = 0; i < 30; i++) {
          const [x, y] = ringPos(r, 20, 34), c = item.tc[i % item.tc.length];
          g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="${c}"/>`;
        }
      } else if (item.top === "dots") {
        for (let i = 0; i < 12; i++) {
          const [x, y] = ringPos(r, 22, 32), c = item.tc[i % item.tc.length];
          g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.8 + r() * 1.4).toFixed(1)}" fill="${c}"/>`;
        }
      } else if (item.top === "drizzle") {
        let d = "";
        for (let i = 0; i < 6; i++) {
          const y = 22 + i * 11;
          d += `M14,${y} Q32,${y - 8 + r() * 4} 50,${y + 4} T86,${y - 2}`;
        }
        g += `<clipPath id="c-${item.id}"><path d="${wavy(item.id, 37, 2.2, 7)}${circ(50, 50, 17.5)}" clip-rule="evenodd"/></clipPath>
          <path d="${d}" stroke="${item.tc[0]}" stroke-width="2.2" fill="none" stroke-linecap="round" clip-path="url(#c-${item.id})" opacity=".9"/>`;
      }
      g += `<circle cx="50" cy="50" r="30" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="22 200" transform="rotate(205 50 50)"/>`;
    } else if (item.kind === "sugar") {
      g += doughRing.replace(DOUGH, "#c47a33");
      for (let i = 0; i < 70; i++) {
        const [x, y] = ringPos(r, 15, 44);
        g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.5 + r() * 0.9).toFixed(1)}" fill="${i % 3 ? "#fff5e6" : "#7a3e12"}" opacity=".9"/>`;
      }
    } else if (item.kind === "filled") {
      g += `<circle cx="50" cy="50" r="44" fill="${DOUGH}"/><circle cx="46" cy="46" r="36" fill="${DOUGH_LIGHT}" opacity=".5"/>`;
      for (let i = 0; i < 90; i++) {
        const [x, y] = ringPos(r, 0, 40);
        g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.6 + r() * 1.3).toFixed(1)}" fill="#fff" opacity="${(0.6 + r() * 0.4).toFixed(2)}"/>`;
      }
      g += `<path d="M78,38 q10,6 4,16 q-6,8 -10,-2 q-3,-8 6,-14z" fill="#ffd84a" stroke="#f0b800" stroke-width="1"/>`;
    } else if (item.kind === "cup") {
      g += `<circle cx="50" cy="52" r="46" fill="#efe9df"/><circle cx="50" cy="52" r="41" fill="none" stroke="#e0d8ca" stroke-width="1.5"/>
        <rect x="80" y="45" width="16" height="12" rx="6" fill="#fff"/>
        <circle cx="50" cy="50" r="35" fill="#fff"/><circle cx="50" cy="50" r="29" fill="#9b6236"/>
        <circle cx="50" cy="50" r="27" fill="#b87a47"/>
        <path d="M50,66 C36,56 34,44 42,40 C46,38 49,40 50,44 C51,40 54,38 58,40 C66,44 64,56 50,66Z" fill="#f4e3c9"/>
        <path d="M50,62 C42,55 41,47 45,45 M50,62 C58,55 59,47 55,45" stroke="#d9b48c" stroke-width="1.2" fill="none"/>`;
    } else if (item.kind === "holes") {
      const pos = [[32, 36], [62, 30], [48, 56], [26, 64], [70, 62], [50, 80]];
      pos.forEach(([x, y]) => {
        g += `<circle cx="${x}" cy="${y + 2}" r="15" fill="#a45f22" opacity=".5"/>
          <circle cx="${x}" cy="${y}" r="15" fill="${DOUGH}"/>
          <circle cx="${x - 3}" cy="${y - 3}" r="10" fill="${DOUGH_LIGHT}" opacity=".6"/>
          <circle cx="${x - 5}" cy="${y - 6}" r="3" fill="#fff" opacity=".5"/>`;
      });
    }
    return `<svg class="art" viewBox="0 0 100 100" aria-hidden="true">${g}</svg>`;
  }

  // ---------- STATE ----------
  const STATE_KEY = MM ? "holey-state:" + MM.slug : "holey-state";
  const saved = JSON.parse(localStorage.getItem(STATE_KEY) || "{}");
  const state = {
    box: Array.isArray(saved.box) ? saved.box.filter(id => BY_ID[id]).slice(0, BOX_SIZE) : [],
    orderNo: saved.orderNo || 100 + Math.floor(Math.random() * 400),
    pickup: null, // Date (midnight)
    time: null,   // "H:MM"
    closed: false, // lid shut after checkout
  };
  const save = () => localStorage.setItem(STATE_KEY, JSON.stringify({ box: state.box, orderNo: state.orderNo }));

  // ---------- DATES & SLOTS ----------
  function slotsFor(day) {
    if (isClosed(day)) return [];
    const now = new Date(), out = [];
    for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) {
      for (let m = 0; m < 60; m += SLOT_MIN) {
        const t = new Date(day); t.setHours(h, m, 0, 0);
        out.push({ label: fmtTime(h, m), ok: t - now >= LEAD_MIN * 60000 });
      }
    }
    return out;
  }
  const dayAvailable = d => slotsFor(d).some(s => s.ok);
  const pickupDays = () => Array.from({ length: 8 }, (_, i) => addDays(startOfDay(new Date()), i));

  function priceOf(item, day = state.pickup) {
    return day && SPECIALS[day.getDay()] === item.id ? item.price - SPECIAL_OFF : item.price;
  }
  const availableOn = (item, day = state.pickup) => !item.days || !day || item.days.includes(day.getDay());

  // ---------- RENDER: MENU (built once, then patched — no re-render flicker) ----------
  const menu = $("#menu");
  const isFull = () => state.box.length >= BOX_SIZE;
  function buildMenu() {
    menu.innerHTML = ITEMS.map(item => `<button class="item" type="button" data-id="${item.id}">
        <span class="tag" hidden></span><span class="badge"></span>
        ${art(item)}
        <span class="name">${esc(item.name)}</span>
        <span class="price"></span>
      </button>`).join("");
  }
  function updateMenu() {
    menu.querySelectorAll(".item").forEach(btn => {
      const item = BY_ID[btn.dataset.id];
      const p = priceOf(item), special = p < item.price, ok = availableOn(item);
      const count = state.box.filter(id => id === item.id).length;
      const badge = btn.querySelector(".badge");
      if (count) badge.textContent = count;
      badge.classList.toggle("on", count > 0);
      const tag = btn.querySelector(".tag");
      tag.hidden = ok && !special;
      tag.classList.toggle("off", !ok);
      tag.textContent = !ok ? item.daysLabel : "Today −50¢";
      btn.querySelector(".price").innerHTML = (special ? `<s>${money(item.price)}</s>` : "") + money(p);
      btn.disabled = !ok || isFull() || state.closed;
      btn.classList.toggle("picked", count > 0);
      btn.setAttribute("aria-label", ok ? `Add ${item.name}, ${money(p)}` : `${item.name}, only ${item.daysLabel}`);
    });
    $("#hint").textContent = state.closed ? "Boxed and on its way to the counter."
      : isFull() ? "The box is full. Close it, or tap a donut in the box to swap it."
      : "Tap to add · tap the box to take one out";
  }
  menu.addEventListener("click", e => {
    const btn = e.target.closest(".item");
    if (!btn || btn.disabled) return;
    add(btn.dataset.id, btn.querySelector(".art"));
  });

  // ---------- RENDER: BOX (6 fixed slots, only changed ones are touched) ----------
  const slotsEl = $("#slots"), boxEl = $("#box");
  slotsEl.innerHTML = Array.from({ length: BOX_SIZE }, (_, i) => `<button class="slot" type="button" data-i="${i}" disabled aria-label="Empty spot"></button>`).join("");
  const slotEls = [...slotsEl.children];
  function updateBox() {
    slotEls.forEach((el, i) => {
      const id = state.box[i] || "";
      if (el.dataset.id === id) return;
      el.dataset.id = id;
      el.classList.toggle("filled", !!id);
      el.disabled = !id;
      el.innerHTML = id ? art(BY_ID[id]) : "";
      el.setAttribute("aria-label", id ? `Take out ${BY_ID[id].name}` : "Empty spot");
    });
    const n = state.box.length;
    $("#dots").innerHTML = Array.from({ length: BOX_SIZE }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("");
    $("#countText").textContent = `${n} of ${BOX_SIZE}`;
  }
  slotsEl.addEventListener("click", e => {
    const s = e.target.closest(".slot.filled");
    if (s && !state.closed) remove(+s.dataset.i);
  });

  // ---------- RENDER: SLIP ----------
  function renderDays() {
    $("#days").innerHTML = pickupDays().map(d => {
      const ok = dayAvailable(d), sel = state.pickup && sameDay(d, state.pickup);
      const top = sameDay(d, new Date()) ? "Today" : d.toLocaleDateString("en-GB", { weekday: "short" });
      const why = isClosed(d) ? " (closed)" : !ok ? " (sold out of slots)" : "";
      return `<button class="day" type="button" role="radio" aria-checked="${!!sel}" data-k="${dayKey(d)}" ${ok && !state.closed ? "" : "disabled"}
        aria-label="${fmtLong(d)}${why}" title="${fmtLong(d)}${why}"><small>${top}</small><b>${d.getDate()}</b></button>`;
    }).join("");
  }
  $("#days").addEventListener("click", e => {
    const b = e.target.closest(".day");
    if (!b || b.disabled) return;
    setPickup(pickupDays().find(d => dayKey(d) === b.dataset.k));
  });

  function renderTimes() {
    const slots = state.pickup ? slotsFor(state.pickup) : [];
    $("#times").innerHTML = slots.length
      ? slots.map(s => `<button class="time" type="button" role="radio" aria-checked="${state.time === s.label}" data-t="${s.label}" ${s.ok && !state.closed ? "" : "disabled"}>${s.label}</button>`).join("")
      : `<span class="none">Pick a day first.</span>`;
  }
  $("#times").addEventListener("click", e => {
    const b = e.target.closest(".time");
    if (!b || b.disabled) return;
    state.time = b.dataset.t;
    renderTimes(); renderSlip();
  });

  function totals() {
    const sub = state.box.reduce((s, id) => s + priceOf(BY_ID[id]), 0);
    const deal = state.box.length === BOX_SIZE ? DEAL : 0;
    return { sub, deal, total: Math.max(0, sub - deal) };
  }

  let shownLines = new Set();
  function renderSlip() {
    const groups = {};
    state.box.forEach(id => (groups[id] = (groups[id] || 0) + 1));
    $("#lines").innerHTML = Object.entries(groups).map(([id, q]) => {
      const it = BY_ID[id];
      return `<li class="${shownLines.has(id) ? "" : "new"}"><span>${esc(it.name)} <span class="qty">${q > 1 ? "×" + q : ""}</span></span>
        <button class="minus" type="button" data-id="${id}" aria-label="Take out one ${esc(it.name)}" ${state.closed ? "disabled" : ""}>−</button>
        <span>${money(priceOf(it) * q)}</span></li>`;
    }).join("");
    shownLines = new Set(Object.keys(groups));
    $("#emptyNote").hidden = state.box.length > 0;

    const { deal, total } = totals();
    $("#dealRow").hidden = !deal;
    $("#dealAmt").textContent = "−" + money(deal);
    $("#total").textContent = money(total);

    const no = `n° ${state.orderNo}`;
    $("#slipNo").textContent = no; $("#boxNo").textContent = no; $("#stickerNo").textContent = no;
    $("#orderedAt").textContent = `${fmtDay(new Date())}, ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;

    const left = BOX_SIZE - state.box.length, btn = $("#checkout");
    if (state.closed) { btn.textContent = "Fill another"; btn.disabled = false; }
    else if (left > 0) { btn.textContent = `Pick ${left} more`; btn.disabled = true; }
    else if (!state.time) { btn.textContent = "Choose a time"; btn.disabled = true; }
    else { btn.textContent = "Close the box"; btn.disabled = false; }

    const d = state.pickup;
    $("#slipFoot").innerHTML = d
      ? `Pickup ${fmtDay(d)}${state.time ? " at " + state.time : ""}<br>Fried that morning · best before ${fmtDay(d)}, 23:59`
      : "Choose a pickup day.";
    $("#freshTag").textContent = d
      ? `🍩 Fried ${sameDay(d, new Date()) ? "today" : "on " + fmtDay(d)} · best before ${fmtDay(d)}, 23:59`
      : "";
  }
  $("#lines").addEventListener("click", e => {
    const b = e.target.closest(".minus");
    if (b && !state.closed) remove(state.box.lastIndexOf(b.dataset.id));
  });

  // ---------- ACTIONS ----------
  function renderAll() { updateMenu(); updateBox(); renderDays(); renderTimes(); renderSlip(); save(); }

  function add(id, fromEl) {
    if (state.closed) return;
    if (isFull()) { toast("Box is full — take one out first."); shake(); return; }
    state.box.push(id);
    const i = state.box.length - 1;
    updateMenu(); updateBox(); renderSlip(); save();
    fly(fromEl, slotEls[i]);
    boxEl.classList.remove("bump"); void boxEl.offsetWidth; boxEl.classList.add("bump");
    if (isFull()) toast(state.time ? "Full box! $2 off — close it up." : "Full box! $2 off. Now choose a pickup time.");
  }
  function remove(i) {
    if (i < 0 || state.closed) return;
    state.box.splice(i, 1);
    updateMenu(); updateBox(); renderSlip(); save();
  }
  function shake() { boxEl.animate([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(0)" }], { duration: 260 }); }

  function setPickup(d) {
    state.pickup = d;
    if (state.time && !slotsFor(d).some(s => s.label === state.time && s.ok)) state.time = null;
    const dropped = state.box.filter(id => !availableOn(BY_ID[id], d));
    if (dropped.length) {
      state.box = state.box.filter(id => availableOn(BY_ID[id], d));
      toast(`${BY_ID[dropped[0]].name} is only made ${BY_ID[dropped[0]].daysLabel} — taken out.`);
    }
    const sp = SPECIALS[d.getDay()];
    if (sp && !dropped.length) toast(`${fmtDay(d)} special: ${BY_ID[sp].name}, 50¢ off.`);
    renderAll();
  }

  function fly(fromEl, toEl) {
    if (!fromEl || !toEl || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const f = fromEl.cloneNode(true);
    f.classList.add("flyer");
    Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const s = (b.width * 1.1) / a.width;
    f.animate([
      { transform: "translate(0,0) scale(1) rotate(0)" },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(${(1 + s) / 2}) rotate(180deg)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(360deg)`, opacity: 0.2 },
    ], { duration: 520, easing: "cubic-bezier(.4,0,.3,1)" }).onfinish = () => f.remove();
    const target = toEl.querySelector(".art");
    if (target) target.animate([{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { duration: 560 });
  }

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }

  // ---------- CHECKOUT: close the lid, stamp the sticker, then show the receipt ----------
  const dlg = $("#doneDialog");
  let closeT;
  function closeBox() {
    if (MM) {
      // Store mode: the six picks go into the storefront cart, then on to its checkout.
      state.box.forEach(id => BY_ID[id] && BY_ID[id].mm && MM.addToCart(BY_ID[id].mm, { qty: 1 }));
      state.box = []; save();
      return MM.go("/cart");
    }
    state.closed = true;
    boxEl.classList.add("closed");
    updateMenu(); renderDays(); renderTimes(); renderSlip();
    const { total, deal } = totals(), d = state.pickup;
    const flavours = new Set(state.box).size;
    $("#doneNo").textContent = `Order n° ${state.orderNo}`;
    $("#doneText").textContent = `Six picks, ${flavours} flavour${flavours > 1 ? "s" : ""}: ${money(total)}. Ready on the counter ${fmtLong(d)} at ${state.time}.`;
    const now = new Date();
    $("#doneTicket").innerHTML = [
      ["Ordered", `${fmtDay(now)}, ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`],
      ["Pickup", `${fmtDay(d)} · ${state.time}`],
      ["Fried", `${fmtDay(d)}, from 06:00`],
      ["Best before", `${fmtDay(d)}, 23:59`],
      ["Deal", deal ? `−${money(deal)}` : "—"],
      ["Total", money(total)],
    ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
    clearTimeout(closeT);
    closeT = setTimeout(() => dlg.showModal(), 1500);
  }
  function reset() {
    clearTimeout(closeT);
    if (dlg.open) dlg.close();
    const wasClosed = state.closed;
    state.box = []; state.time = null; state.closed = false;
    if (wasClosed) state.orderNo += 1;
    renderAll();
    requestAnimationFrame(() => boxEl.classList.remove("closed"));
  }
  $("#checkout").addEventListener("click", () => (state.closed ? reset() : closeBox()));
  $("#again").addEventListener("click", reset);
  $("#closeDone").addEventListener("click", () => dlg.close());
  $("#emptyBtn").addEventListener("click", reset);

  // ---------- WEEK + HEADER ----------
  function renderWeek() {
    const today = startOfDay(new Date());
    $("#weekGrid").innerHTML = Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d, i) => {
      // Store mode has no day specials: feature one of the store's products per day instead.
      const closed = isClosed(d), sp = SPECIALS[d.getDay()], it = sp ? BY_ID[sp] : MM ? ITEMS[i % ITEMS.length] : null;
      if (!closed && !it) return `<div class="wday ${i === 0 ? "today" : ""}"><span class="wd">${d.toLocaleDateString("en-GB", { weekday: "long" })}</span></div>`;
      const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "long" });
      const extra = ITEMS.filter(x => x.days && x.days.includes(d.getDay())).map(x => x.name);
      return `<div class="wday ${i === 0 ? "today" : ""} ${closed ? "closed" : ""}">
        <span class="wd">${label}</span>
        <span class="dnum">${d.getDate()}</span>
        <span class="wd">${d.toLocaleDateString("en-GB", { month: "long" })}</span>
        <span class="hrs">${closed ? "Closed — fryer's resting" : `${fmtTime(OPEN_HOUR, 0)}–${fmtTime(CLOSE_HOUR, 0)}`}</span>
        ${closed ? "" : `<span class="sp">${art(it)}<span>${esc(it.name)}<small>${sp ? "special · −50¢" : "featured"}${extra.length ? " · + " + esc(extra.join(", ")) : ""}</small></span></span>`}
      </div>`;
    }).join("");
  }

  function renderHeader() {
    const now = new Date(), h = now.getHours() + now.getMinutes() / 60;
    const openNow = !isClosed(now) && h >= OPEN_HOUR && h < CLOSE_HOUR;
    let msg;
    if (openNow) msg = `Open now · until ${fmtTime(CLOSE_HOUR, 0)}`;
    else {
      let d = startOfDay(now);
      if (isClosed(d) || h >= OPEN_HOUR) d = addDays(d, 1);
      while (isClosed(d)) d = addDays(d, 1);
      msg = `Closed · opens ${sameDay(d, now) ? "today" : sameDay(d, addDays(startOfDay(now), 1)) ? "tomorrow" : d.toLocaleDateString("en-GB", { weekday: "short" })} ${fmtTime(OPEN_HOUR, 0)}`;
    }
    const pill = $("#openPill");
    pill.textContent = msg;
    pill.style.setProperty("--c", openNow ? "#6ee7a0" : "#ff8a8a");
    if (!(window.MM && window.MM.hero("eyebrow"))) $("#eyebrow").textContent = `Fried fresh · every morning from ${OPEN_HOUR} · ${fmtDay(now)}`;
    $("#year").textContent = `© ${now.getFullYear()} ${MM ? MM.store.name : "Holey Donuts"}`;
  }

  // ---------- INIT ----------
  if (MM) {
    // Store name in the logo, box sticker and lid; the checkout button continues to the store cart.
    document.title = MM.store.name;
    document.querySelectorAll(".logo").forEach(el => { el.firstChild.textContent = MM.store.name; });
    document.querySelectorAll(".st-logo, .box-lid-label span:first-child").forEach(el => { el.textContent = MM.store.name; });
    const wt = document.querySelector("#weekTitle span");
    if (wt) wt.textContent = "at " + MM.store.name + ".";
  }
  state.pickup = pickupDays().find(dayAvailable) || null;
  buildMenu(); renderHeader(); renderWeek(); renderAll();
  let photoT;
  loadPhotos(() => {
    clearTimeout(photoT);
    photoT = setTimeout(() => {
      renderWeek();
      menu.querySelectorAll(".item").forEach(b => { const a = b.querySelector(".art"); if (PHOTOS[b.dataset.id] && a.tagName !== "IMG") a.outerHTML = art(BY_ID[b.dataset.id]); });
      slotEls.forEach(el => { el.dataset.id = ""; }); updateBox();
    }, 50);
  });
  setInterval(() => { renderHeader(); renderDays(); renderTimes(); renderSlip(); }, 60000);
})();
