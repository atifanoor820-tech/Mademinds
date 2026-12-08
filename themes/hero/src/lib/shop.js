import { gsap } from 'gsap';
import { esc, img, money } from '../data.js';

// ---------- Cart ----------
const cart = [];
const $ = (id) => document.getElementById(id);
let lenisRef = null;
export const setLenis = (l) => { lenisRef = l; };

function renderCart() {
  const list = $('cartItems');
  list.innerHTML = cart.length
    ? cart.map((l, i) => `<div class="cart__line"><img src="${esc(img(l.thumb, 200))}" alt=""><div>${esc(l.name)}<small>${esc(l.size)} · Qty ${l.qty}</small></div><div style="text-align:right">${money(l.price * l.qty)}<br><button data-rm="${i}">Remove</button></div></div>`).join('')
    : '<p class="cart__empty">Your bag is empty.</p>';
  const count = cart.reduce((a, l) => a + l.qty, 0);
  const total = cart.reduce((a, l) => a + l.price * l.qty, 0);
  $('cartTotal').textContent = money(total);
  const badge = $('cartCount');
  badge.textContent = count;
  badge.classList.toggle('has', count > 0);
  if (count) gsap.fromTo(badge, { scale: 1.6 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, .4)' });
}

export function addToCart(item, size, price = item.price) {
  const thumb = item.thumb || item.front || item.img;
  const ex = cart.find((l) => l.name === item.name && l.size === size);
  ex ? ex.qty++ : cart.push({ name: item.name, size, price, thumb, qty: 1 });
  if (item.mm && window.MM) window.MM.addToCart(item.mm, { size }); // real storefront cart
  renderCart();
}

export function openCart() { $('cart').classList.add('is-open'); lenisRef?.stop(); }
function closeCart() { $('cart').classList.remove('is-open'); lenisRef?.start(); }

// ---------- Quick view ----------
let qvItem = null;
let qvSize = null;

export function quickView(item) {
  qvItem = item;
  qvSize = item.sizes?.[0];
  const faces = item.img ? [item.img] : [item.front, item.back, item.side].filter(Boolean);
  $('qvImg').src = img(faces[0], 1200);
  $('qvName').textContent = item.name;
  $('qvPrice').textContent = money(item.price);
  $('qvThumbs').innerHTML = faces.length > 1 ? faces.map((f, i) => `<button class="${i ? '' : 'is-active'}" data-src="${esc(f)}"><img src="${esc(img(f, 200))}" alt=""></button>`).join('') : '';
  $('qvSizes').innerHTML = (item.sizes || []).map((s, i) => `<button class="${i ? '' : 'is-active'}">${esc(s)}</button>`).join('');
  $('qv').classList.add('is-open');
  $('qv').setAttribute('aria-hidden', 'false');
  lenisRef?.stop();
  gsap.fromTo('#qvImg', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'expo.out', delay: 0.1 });
}
function closeQV() { $('qv').classList.remove('is-open'); $('qv').setAttribute('aria-hidden', 'true'); lenisRef?.start(); }

export function initShop() {
  renderCart();
  document.addEventListener('click', (e) => {
    const t = e.target;
    // Store mode: checkout continues on the storefront's own cart & checkout pages.
    if (window.MM && t.closest('.cart__foot .btn-black')) return window.MM.go('/cart');
    if (t.closest('[data-open-cart]')) openCart();
    if (t.closest('[data-close-cart]')) closeCart();
    if (t.closest('[data-close]')) closeQV();
    const rm = t.closest('[data-rm]');
    if (rm) { cart.splice(+rm.dataset.rm, 1); renderCart(); }
    const th = t.closest('#qvThumbs button');
    if (th) {
      document.querySelectorAll('#qvThumbs button').forEach((b) => b.classList.toggle('is-active', b === th));
      gsap.to('#qvImg', { opacity: 0, x: -10, duration: 0.15, onComplete: () => { $('qvImg').src = img(th.dataset.src, 1200); gsap.to('#qvImg', { opacity: 1, x: 0, duration: 0.4 }); } });
    }
    const sz = t.closest('#qvSizes button');
    if (sz) { document.querySelectorAll('#qvSizes button').forEach((b) => b.classList.toggle('is-active', b === sz)); qvSize = sz.textContent; }
    if (t.closest('#qvAdd') && qvItem) { addToCart(qvItem, qvSize); closeQV(); setTimeout(openCart, 300); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeQV(); closeCart(); } });
}
