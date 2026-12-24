/* Meva — store logic: gift box builder, catalogue, cart, checkout with pack / delivery / best-before dates. */
(function () {
  const M = window.MEVA;
  // Store data (names, photos, sizes...) is plain text: always pass it through esc() before it goes into HTML.
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  // real photos live in img/<id>.webp; anything without one falls back to the drawn art
  const NO_PHOTO = new Set(["brazil"]);
  const art = it => it.photo ? `<img class="art photo" src="${esc(it.photo)}" alt="" loading="lazy" draggable="false">` : NO_PHOTO.has(it.id) ? window.MevaArt(it) : `<img class="art photo" src="img/${it.id}.webp" alt="" loading="lazy" draggable="false">`;
  const $ = s => document.querySelector(s);
  const byId = Object.fromEntries(M.items.map(i => [i.id, i]));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const CUTOFF = 14; // orders before 2 pm are packed the same day
  // what people type in Urdu/Hindi when searching
  const ALIAS = { almond: "badam", cashew: "kaju", pistachio: "pista", walnut: "akhrot", walnutShell: "akhrot", pine: "chilgoza", peanut: "moongphali mungfali",
    raisin: "kishmish kishmis", fig: "anjeer anjir", apricot: "khubani khumani", prune: "aloo bukhara", date: "khajoor khajur khajoor", coconut: "khopra nariyal",
    makhana: "phool makhana", seed: "beej magaz", tiny: "beej", hazelnut: "funduq", mix: "mewa meva", panjiri: "panjiri" };

  // ---------- helpers ----------
  const MM = M.perPack ? window.MM : null; // merchant storefront mode (see data.js)
  const money = n => (MM ? MM.money(n) : M.currency + " " + Math.round(n).toLocaleString("en-PK"));
  const priceFor = (it, g) => Math.round(it.price * g / 10) / 100;
  const gLabel = g => (MM ? "1 pack" : g >= 1000 ? g / 1000 + " kg" : g + " g");
  const fmtDay = d => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const fmtLong = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const dayOnly = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const skipSunday = d => (d.getDay() === 0 ? addDays(d, 1) : d);
  const addWorking = (d, n) => { let x = new Date(d); while (n > 0) { x = addDays(x, 1); if (x.getDay() !== 0) n--; } return x; };
  const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
  const month = () => new Date().getMonth();
  const inSeason = it => !it.season || it.season.includes(month());
  const isNewCrop = it => it.newCrop && it.newCrop.includes(month());
  const backIn = it => { for (let k = 1; k <= 12; k++) { const m = (month() + k) % 12; if (it.season.includes(m)) return MONTHS[m]; } return ""; };
  function packDay() {
    const now = new Date();
    let d = dayOnly(now);
    if (now.getDay() === 0 || now.getHours() >= CUTOFF) d = addDays(d, 1);
    return skipSunday(d);
  }
  const short = it => { const p = it.name.match(/\((.+)\)/); return p ? p[1] : it.name.replace(/^(Roasted|Dried|Golden|Green|Black|Kaghzi|Mamra|Dry)\s+/, "").split(" ")[0]; };
  const giftPrice = picks => picks.reduce((s, id) => s + priceFor(byId[id], M.giftGrams), 0) - (picks.length === M.giftSize ? M.giftDeal : 0);

  // ---------- state ----------
  const KEY = MM ? "meva-state:" + MM.slug : "meva-state";
  let S = { cart: [], box: [], closed: false, boxNo: 0 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  S.cart = S.cart.filter(l => l.type === "gift" ? l.picks.every(id => byId[id]) : byId[l.id]);
  S.box = S.box.filter(id => byId[id]).slice(0, M.giftSize);
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  // ---------- top strip + intro text ----------
  const pack = packDay();
  const strips = [
    `Free delivery over ${money(M.deliveryFree)}`,
    new Date().getHours() < CUTOFF && new Date().getDay() !== 0 ? "Order before 2 pm — packed today" : `Orders now pack on ${fmtDay(pack)}`,
    "New crop walnuts from Chitral are in",
    "Cash on delivery all over Pakistan",
  ];
  // marquee: the list twice so it can loop without a gap
  if (!window.MM) $("#strip").innerHTML = [...strips, ...strips].map(t => `<span>${t}</span>`).join("");
  if (!(window.MM && window.MM.hero("eyebrow"))) $("#eyebrow").textContent = `Packing today’s orders on ${fmtDay(pack)}`;
  $("#statItems").textContent = M.items.length;
  $("#itemCount").textContent = M.items.length;
  $("#year").textContent = new Date().getFullYear();
  $("#packNote").textContent = `Order before 2 pm, Monday to Saturday, and we weigh and seal your packs the same day. An order placed now is packed on ${fmtDay(pack)}.`;
  $("#cityNote").textContent = M.cities.filter(c => c.name !== "Other city").map(c => `${c.name} ${c.days}d`).join(" · ") + ". Other cities about 4 working days. No deliveries on Sunday.";

  // ---------- toast ----------
  let tt; const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2200); };

  // ---------- fly animation ----------
  function fly(fromEl, toEl, html) {
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const f = document.createElement("div"); f.className = "flyer"; f.innerHTML = html;
    Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), sc = b.width / a.width;
    const anim = f.animate([
      { transform: "translate(0,0) scale(1) rotate(0)" },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 80}px) scale(${(1 + sc) / 2}) rotate(-12deg)`, offset: .5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(0)` },
    ], { duration: 520, easing: "cubic-bezier(.4,0,.3,1)" });
    // a background tab may never finish the animation, so a timer settles it too
    return Promise.race([anim.finished.catch(() => {}), new Promise(r => setTimeout(r, 600))]).then(() => f.remove());
  }

  // =====================================================================
  //  GIFT BOX
  // =====================================================================
  const picker = $("#picker"), slotsEl = $("#slots"), boxEl = $("#box");
  M.giftIds.forEach(id => {
    const it = byId[id], b = document.createElement("button");
    b.className = "pick"; b.dataset.id = id;
    b.innerHTML = `${art(it)}<span class="p-name">${esc(it.name.replace(/\s*\(.*\)/, ""))}</span><span class="p-price">${money(priceFor(it, M.giftGrams))}</span>`;
    picker.appendChild(b);
  });
  for (let i = 0; i < M.giftSize; i++) {
    const s = document.createElement("button"); s.className = "slot"; s.dataset.i = i; slotsEl.appendChild(s);
    $("#dots").appendChild(document.createElement("i"));
  }
  const slotEls = [...slotsEl.children], dotEls = [...$("#dots").children];
  const slotIds = Array(M.giftSize).fill(null);

  function updateBox() {
    const n = S.box.length, full = n === M.giftSize;
    slotEls.forEach((s, i) => {
      const id = S.box[i] || null;
      if (slotIds[i] !== id) {
        slotIds[i] = id;
        s.innerHTML = id ? art(byId[id]) + `<span class="s-name">${esc(short(byId[id]))}</span>` : "";
        s.classList.toggle("filled", !!id);
        if (id) { s.classList.remove("drop"); void s.offsetWidth; s.classList.add("drop"); }
      }
      s.disabled = !id || S.closed;
      s.title = id ? `Remove ${byId[id].name}` : "";
    });
    dotEls.forEach((d, i) => d.classList.toggle("on", i < n));
    $("#countText").textContent = `${n} / ${M.giftSize}`;
    picker.querySelectorAll(".pick").forEach(b => {
      const it = byId[b.dataset.id], ok = inSeason(it);
      b.disabled = !ok || S.closed;
      b.classList.toggle("off", !ok);
      b.dataset.count = S.box.filter(x => x === it.id).length || "";
    });
    const raw = S.box.reduce((s, id) => s + priceFor(byId[id], M.giftGrams), 0);
    $("#boxTotal").textContent = money(full ? raw - M.giftDeal : raw);
    $("#boxWas").textContent = full ? money(raw) : "";
    boxEl.classList.toggle("closed", S.closed);
    $("#stickerNo").textContent = "n° " + String(S.boxNo).padStart(3, "0");
    $("#stickerDate").textContent = "packed " + fmtDay(pack);
    const btn = $("#boxBtn"), hint = $("#hint");
    if (S.closed) { btn.textContent = `Add to cart · ${money(raw - M.giftDeal)}`; btn.disabled = false; hint.textContent = "Sealed! Add it to your cart, or open it again to swap something."; }
    else if (full) { btn.textContent = "Seal the box"; btn.disabled = false; hint.textContent = "The box is full. Seal it, or tap a pack in the box to swap it."; }
    else { btn.textContent = `Pick ${M.giftSize - n} more`; btn.disabled = true; hint.textContent = n ? `Rs. 500 off when all ${M.giftSize} are in.` : "Tap a dry fruit to drop a 250 g pack in the box."; }
  }

  picker.addEventListener("click", e => {
    const b = e.target.closest(".pick"); if (!b || b.disabled) return;
    if (S.box.length >= M.giftSize) { boxEl.classList.remove("bump"); void boxEl.offsetWidth; boxEl.classList.add("bump"); toast("The box is full — tap a pack in the box to swap it"); return; }
    const id = b.dataset.id, i = S.box.length;
    S.box.push(id); save();
    const target = slotEls[i];
    target.style.visibility = "hidden";
    updateBox();
    fly(b.querySelector(".art"), target, art(byId[id])).then(() => { target.style.visibility = ""; });
  });
  slotsEl.addEventListener("click", e => {
    const s = e.target.closest(".slot"); if (!s || s.disabled) return;
    S.box.splice(+s.dataset.i, 1); save(); updateBox();
  });
  // tap the closed lid to open it again
  boxEl.querySelector(".lid").addEventListener("click", () => { if (S.closed) { S.closed = false; save(); updateBox(); } });
  $("#boxBtn").addEventListener("click", () => {
    if (!S.closed) {
      if (S.box.length !== M.giftSize) return;
      S.closed = true; S.boxNo = 100 + Math.floor(Math.random() * 900); save(); updateBox();
      return;
    }
    S.cart.push({ key: "gift-" + Date.now(), type: "gift", picks: S.box.slice(), no: S.boxNo, qty: 1 });
    save(); renderCart(); openCart(); toast(`Gift box n° ${S.boxNo} added`);
    setTimeout(() => { S.box = []; S.closed = false; save(); updateBox(); }, 500);
  });

  // =====================================================================
  //  SHOP
  // =====================================================================
  const grid = $("#grid"), cardState = {};
  let cat = "all", query = "", sort = "pop";
  const tabs = $("#tabs");
  [{ id: "all", name: "All", urdu: "سب" }, ...M.categories].forEach(c => {
    const b = document.createElement("button");
    b.className = "tab" + (c.id === "all" ? " on" : ""); b.dataset.cat = c.id;
    const n = c.id === "all" ? M.items.length : M.items.filter(i => i.cat === c.id).length;
    b.innerHTML = `${esc(c.name)} <span class="ur" lang="ur">${esc(c.urdu)}</span><em>${n}</em>`;
    tabs.appendChild(b);
  });

  const cards = {};
  const DEFAULT_G = M.weights.includes(500) ? 500 : M.weights[0];
  M.items.forEach(it => {
    cardState[it.id] = { g: DEFAULT_G, qty: 1 };
    const ok = inSeason(it), badge = isNewCrop(it) ? "New crop" : it.badge;
    const el = document.createElement("article");
    el.className = "card" + (ok ? "" : " out"); el.dataset.id = it.id;
    el.innerHTML = `
      <div class="c-art">${art(it)}<span class="c-origin">${esc(it.origin)}</span>${badge ? `<span class="badge b-${esc(badge.toLowerCase().replace(/\s+/g, "-"))}">${esc(badge)}</span>` : ""}</div>
      <div class="c-body">
        <div class="c-names"><h3>${esc(it.name)}</h3><span class="ur" lang="ur" dir="rtl">${esc(it.urdu)}</span></div>
        <p class="c-meta">Keeps ${it.shelf} months · packed to order</p>
        <p class="c-kg"><b>${money(it.price)}</b> / ${MM ? "pack" : "kg"}</p>
        <div class="weights">${M.weights.map(g => `<button class="w${g === DEFAULT_G ? " on" : ""}" data-g="${g}">${gLabel(g)}</button>`).join("")}</div>
        <div class="c-buy">
          <div class="qty"><button data-q="-1" aria-label="Less">−</button><span>1</span><button data-q="1" aria-label="More">+</button></div>
          <button class="add"${ok ? "" : " disabled"}>${ok ? "Add · " + money(priceFor(it, DEFAULT_G)) : "Back in " + backIn(it)}</button>
        </div>
      </div>`;
    cards[it.id] = el;
  });

  function updateCard(id) {
    const el = cards[id], st = cardState[id], it = byId[id];
    el.querySelectorAll(".w").forEach(w => w.classList.toggle("on", +w.dataset.g === st.g));
    el.querySelector(".qty span").textContent = st.qty;
    if (inSeason(it)) el.querySelector(".add").textContent = "Add · " + money(priceFor(it, st.g) * st.qty);
  }

  function renderGrid() {
    const q = query.trim().toLowerCase();
    let list = M.items.filter(it => (cat === "all" || it.cat === cat) &&
      (!q || (it.name + " " + it.urdu + " " + it.id + " " + it.origin + " " + (ALIAS[it.kind] || "")).toLowerCase().includes(q)));
    const rank = it => (it.badge === "Best seller" ? 0 : isNewCrop(it) ? 1 : it.badge ? 2 : 3);
    if (sort === "pop") list = list.slice().sort((a, b) => rank(a) - rank(b));
    if (sort === "low") list = list.slice().sort((a, b) => a.price - b.price);
    if (sort === "high") list = list.slice().sort((a, b) => b.price - a.price);
    if (sort === "az") list = list.slice().sort((a, b) => a.name.localeCompare(b.name));
    const show = new Set(list.map(i => i.id));
    Object.values(cards).forEach(c => { if (!show.has(c.dataset.id)) c.remove(); });
    list.forEach(it => grid.appendChild(cards[it.id])); // re-append keeps nodes, just reorders
    $("#empty").hidden = list.length > 0;
  }

  tabs.addEventListener("click", e => {
    const b = e.target.closest(".tab"); if (!b) return;
    cat = b.dataset.cat; tabs.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t === b)); renderGrid();
  });
  $("#search").addEventListener("input", e => { query = e.target.value; renderGrid(); });
  $("#sort").addEventListener("change", e => { sort = e.target.value; renderGrid(); });
  grid.addEventListener("click", e => {
    const card = e.target.closest(".card"); if (!card) return;
    const id = card.dataset.id, st = cardState[id];
    const w = e.target.closest(".w"), q = e.target.closest("[data-q]"), add = e.target.closest(".add");
    if (w) { st.g = +w.dataset.g; updateCard(id); }
    else if (q) { st.qty = Math.max(1, Math.min(20, st.qty + +q.dataset.q)); updateCard(id); }
    else if (add && !add.disabled) {
      const key = id + "@" + st.g, line = S.cart.find(l => l.key === key);
      if (line) line.qty += st.qty; else S.cart.push({ key, type: "item", id, g: st.g, qty: st.qty });
      save(); renderCart();
      fly(card.querySelector(".c-art .art"), $("#cartBtn"), art(byId[id])).then(() => { const cb = $("#cartBtn"); cb.classList.remove("pop"); void cb.offsetWidth; cb.classList.add("pop"); });
      toast(`${st.qty} × ${gLabel(st.g)} ${byId[id].name} added`);
      st.qty = 1; updateCard(id);
    }
  });

  // =====================================================================
  //  CART
  // =====================================================================
  const lineTotal = l => (l.type === "gift" ? giftPrice(l.picks) : priceFor(byId[l.id], l.g)) * l.qty;
  const totals = () => {
    const sub = S.cart.reduce((s, l) => s + lineTotal(l), 0);
    const del = sub === 0 || sub >= M.deliveryFree ? 0 : M.deliveryFee;
    return { sub, del, total: sub + del };
  };
  const cartIds = () => S.cart.flatMap(l => (l.type === "gift" ? l.picks : [l.id]));
  const bestBefore = from => { const ids = cartIds(); if (!ids.length) return null; return addMonths(from, Math.min(...ids.map(id => byId[id].shelf))); };

  function renderCart() {
    const ul = $("#lines");
    ul.innerHTML = S.cart.map(l => {
      if (l.type === "gift") {
        const names = l.picks.map(id => short(byId[id]));
        return `<li data-key="${esc(l.key)}"><div class="l-art gift-art">${art(byId[l.picks[0]])}<span>${M.giftSize}</span></div>
          <div class="l-info"><b>Gift box n° ${esc(l.no)}</b><small>${M.giftSize} × 250 g · ${esc(names.join(", "))}</small>
          <div class="qty sm"><button data-d="-1">−</button><span>${esc(l.qty)}</span><button data-d="1">+</button></div></div>
          <div class="l-end"><b>${money(lineTotal(l))}</b><button class="rm" data-rm>Remove</button></div></li>`;
      }
      const it = byId[l.id];
      return `<li data-key="${esc(l.key)}"><div class="l-art">${art(it)}</div>
        <div class="l-info"><b>${esc(it.name)}</b><small>${esc(gLabel(l.g))} · ${money(priceFor(it, l.g))} each</small>
        <div class="qty sm"><button data-d="-1">−</button><span>${esc(l.qty)}</span><button data-d="1">+</button></div></div>
        <div class="l-end"><b>${money(lineTotal(l))}</b><button class="rm" data-rm>Remove</button></div></li>`;
    }).join("");
    const t = totals(), count = S.cart.reduce((s, l) => s + l.qty, 0);
    $("#cartCount").textContent = count;
    $("#emptyCart").hidden = S.cart.length > 0;
    $("#subTotal").textContent = money(t.sub);
    $("#delTotal").textContent = t.sub === 0 ? "—" : t.del ? money(t.del) : "Free";
    $("#grandTotal").textContent = money(t.total);
    $("#checkoutBtn").disabled = !S.cart.length;
    const left = M.deliveryFree - t.sub;
    $("#freeText").textContent = t.sub === 0 ? `Free delivery over ${money(M.deliveryFree)}` : left > 0 ? `Add ${money(left)} more for free delivery` : "You’ve got free delivery 🎉";
    $("#freeFill").style.width = Math.min(100, t.sub / M.deliveryFree * 100) + "%";
  }
  $("#lines").addEventListener("click", e => {
    const li = e.target.closest("li"); if (!li) return;
    const l = S.cart.find(x => x.key === li.dataset.key); if (!l) return;
    const d = e.target.closest("[data-d]");
    if (d) { l.qty += +d.dataset.d; if (l.qty < 1) S.cart.splice(S.cart.indexOf(l), 1); }
    else if (e.target.closest("[data-rm]")) S.cart.splice(S.cart.indexOf(l), 1);
    else return;
    save(); renderCart();
  });

  const drawer = $("#drawer"), scrim = $("#scrim");
  function openCart() { drawer.classList.add("open"); scrim.hidden = false; }
  function closeCart() { drawer.classList.remove("open"); scrim.hidden = true; }
  $("#cartBtn").addEventListener("click", openCart);
  $("#closeCart").addEventListener("click", closeCart);
  scrim.addEventListener("click", closeCart);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeCart(); });

  // =====================================================================
  //  CHECKOUT
  // =====================================================================
  const co = $("#checkout"), citySel = $("#citySel"), daysEl = $("#days");
  citySel.innerHTML = M.cities.map(c => `<option>${esc(c.name)}</option>`).join("");
  let chosenDay = null;
  function renderDays() {
    const city = M.cities.find(c => c.name === citySel.value) || M.cities[0];
    const first = addWorking(pack, city.days);
    const opts = [first, addWorking(first, 1), addWorking(first, 2)];
    if (!chosenDay || !opts.some(o => +o === +chosenDay)) chosenDay = opts[0];
    daysEl.innerHTML = opts.map((d, i) => `<button type="button" class="day${+d === +chosenDay ? " on" : ""}" data-t="${+d}"><b>${DAYS[d.getDay()]}</b><span>${d.getDate()} ${MONTHS[d.getMonth()]}</span>${i === 0 ? "<em>earliest</em>" : ""}</button>`).join("");
    const t = totals(), bb = bestBefore(pack);
    $("#coSum").innerHTML = `
      <div class="row"><span>Packed on</span><b>${fmtDay(pack)}</b></div>
      <div class="row"><span>Best before</span><b>${bb ? fmtLong(bb) : "—"}</b></div>
      <div class="row"><span>Subtotal</span><b>${money(t.sub)}</b></div>
      <div class="row"><span>Delivery</span><b>${t.del ? money(t.del) : "Free"}</b></div>
      <div class="row big"><span>Total</span><b>${money(t.total)}</b></div>`;
  }
  citySel.addEventListener("change", renderDays);
  daysEl.addEventListener("click", e => { const b = e.target.closest(".day"); if (!b) return; chosenDay = new Date(+b.dataset.t); renderDays(); });
  $("#checkoutBtn").addEventListener("click", () => {
    if (MM && S.cart.length) {
      // Store mode: every line (gift boxes as their picks) goes into the storefront cart, then its checkout.
      S.cart.forEach(l => (l.type === "gift" ? l.picks.map(id => [id, 1]) : [[l.id, 1]]).forEach(([id, n]) => byId[id] && byId[id].mm && MM.addToCart(byId[id].mm, { qty: n * l.qty })));
      S.cart = []; save();
      return MM.go("/cart");
    }
    if (!S.cart.length) return; closeCart(); renderDays(); co.showModal(); });
  $("#closeCo").addEventListener("click", () => co.close());

  $("#coForm").addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(e.target), t = totals(), now = new Date();
    const order = {
      no: "MV-" + (10000 + Math.floor(Math.random() * 90000)),
      at: now.toISOString(), name: f.get("name").trim(), phone: f.get("phone").trim(), city: f.get("city"), address: f.get("address").trim(),
      pay: f.get("pay"), packed: pack.toISOString(), delivery: chosenDay.toISOString(), bestBefore: bestBefore(pack).toISOString(),
      lines: S.cart.map(l => ({ ...l })), ...t,
    };
    const orders = JSON.parse(localStorage.getItem("meva-orders") || "[]"); orders.push(order);
    localStorage.setItem("meva-orders", JSON.stringify(orders));
    co.close();
    $("#doneName").textContent = order.name.split(" ")[0];
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    $("#slipRows").innerHTML =
      row("Order", order.no) +
      row("Ordered", `${fmtDay(now)}, ${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`) +
      row("Packed on", fmtDay(pack)) +
      row("Delivery", `${fmtDay(chosenDay)} · ${esc(order.city)}`) +
      row("Best before", fmtLong(new Date(order.bestBefore))) +
      row("Payment", esc(order.pay)) +
      row("Total", `<b>${money(order.total)}</b>`);
    $("#slipItems").innerHTML = order.lines.map(l => l.type === "gift"
      ? `<li><span>${esc(l.qty)} × Gift box n° ${esc(l.no)}</span><b>${money(lineTotal(l))}</b></li>`
      : `<li><span>${esc(l.qty)} × ${esc(gLabel(l.g))} ${esc(byId[l.id].name)}</span><b>${money(lineTotal(l))}</b></li>`).join("") +
      (order.del ? `<li><span>Delivery</span><b>${money(order.del)}</b></li>` : "");
    $("#done").showModal();
    S.cart = []; save(); renderCart();
    e.target.reset(); chosenDay = null;
  });
  $("#doneBtn").addEventListener("click", () => $("#done").close());

  // =====================================================================
  //  CROP CALENDAR
  // =====================================================================
  const calItems = M.items.filter(i => i.season || i.newCrop);
  $("#calendar").innerHTML = `<div class="cal-row cal-head"><span></span>${MONTHS.map((m, i) => `<i class="${i === month() ? "now" : ""}">${m[0]}</i>`).join("")}</div>` +
    calItems.map(it => `<div class="cal-row"><span>${esc(it.name)}<small>${it.season ? "in stock" : "new crop"}</small></span>${MONTHS.map((m, i) =>
      `<i class="${(it.season || it.newCrop).includes(i) ? (it.season ? "in" : "crop") : ""}${i === month() ? " now" : ""}" title="${m}"></i>`).join("")}</div>`).join("");

  // ---------- go ----------
  if (MM) {
    // Store name in the logo, gift-box seal and footer.
    document.title = M.brand;
    const logo = document.querySelector(".logo");
    if (logo) [...logo.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = M.brand; });
    const em = logo && logo.querySelector("em");
    if (em) em.remove();
    document.querySelectorAll(".st-logo").forEach(el => { el.textContent = M.brand; });
    const foot = document.querySelector(".foot-logo");
    if (foot) foot.firstChild.textContent = M.brand;
  }
  renderGrid(); updateBox(); renderCart();
})();
