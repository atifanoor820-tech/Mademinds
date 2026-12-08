import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { NAV, INSTAGRAM, esc, img, LOGO } from './data.js';
import { initShop, setLenis } from './lib/shop.js';
import { initSceneRail } from './sections/sceneRail.js';
import { initRacks } from './sections/rack.js';
import { initOrbit } from './sections/orbit.js';
import { initLumina } from './sections/lumina.js';
import { initLookbook } from './sections/lookbook.js';

gsap.registerPlugin(ScrollTrigger);

// ---------- Lenis smooth scroll on GSAP's ticker ----------
const lenis = new Lenis({ duration: 1.2, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
setLenis(lenis);
if (import.meta.env.DEV) window.lenis = lenis;

// ---------- Merchant storefront (MadeMinds): store name, logo and real checkout ----------
if (window.MM) {
  const name = window.MM.store.name;
  document.title = name;
  document.querySelectorAll('.header__logo img, .quote__mark').forEach((el) => {
    if (window.MM.store.logoUrl) el.src = LOGO;
    else if (el.closest('.header__logo')) el.outerHTML = `<span class="mm-wordmark">${esc(name)}</span>`;
    else el.remove();
  });
  document.querySelectorAll('.qv__vendor, .footer__big').forEach((el) => { el.textContent = name; });
  const row = document.querySelector('.footer__row');
  if (row) row.innerHTML = `<span>© ${new Date().getFullYear()} ${esc(name)}</span><span></span>`;
  if (row) row.lastElementChild.textContent = window.MM.text('footerLine') || 'Crafted for every beautiful moment.';
  const done = document.querySelector('.newsletter__done');
  if (done) done.textContent = `Thank you — welcome to ${name}.`;
  const checkout = document.querySelector('.cart__foot a');
  if (checkout) {
    checkout.textContent = 'Checkout';
    checkout.removeAttribute('target');
    checkout.href = window.MM.cartUrl;
    checkout.setAttribute('data-mm-top', '');
    checkout.setAttribute('href', '/cart');
  }
  document.querySelectorAll('a[href*="bustaniya"], a[href*="instagram.com/bustaniya"]').forEach((a) => a.removeAttribute('href'));
}

// ---------- Announcement bar (a merchant's own messages are filled in by the bridge) ----------
const msgs = window.MM ? [] : ['Free delivery across Pakistan on orders over Rs. 5,000', 'Aylin Kurti — now in eight colours', '10% off your first order', 'Pure Pakistani cotton'];
if (msgs.length) document.getElementById('announce').innerHTML = [...msgs, ...msgs].map((m) => `<span>${m}</span>`).join('');

// ---------- Header ----------
const nav = document.getElementById('nav');
nav.innerHTML = NAV.map((n, i) => `<a href="${n.href}" class="${i ? '' : 'is-active'}">${n.label}</a>`).join('');
document.getElementById('mobileMenu').innerHTML = NAV.map((n) => `<a href="${n.href}">${n.label}</a>`).join('');
const header = document.getElementById('header');
const announce = document.querySelector('.announce');
let menuOpen = false;
lenis.on('scroll', ({ scroll, direction }) => {
  const hide = direction === 1 && scroll > 240 && !menuOpen;
  header.classList.toggle('is-hidden', hide);
  announce.classList.toggle('is-hidden', hide);
  header.classList.toggle('is-scrolled', scroll > 40);
});
const menu = document.getElementById('mobileMenu');
document.getElementById('menuBtn').addEventListener('click', () => {
  menuOpen = !menuOpen;
  menu.classList.toggle('is-open', menuOpen);
  menuOpen ? lenis.stop() : lenis.start();
  if (menuOpen) gsap.from(menu.children, { y: 50, opacity: 0, stagger: 0.06, duration: 0.9, ease: 'expo.out', delay: 0.2 });
});
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  if (menuOpen) document.getElementById('menuBtn').click();
  const id = a.getAttribute('href');
  lenis.scrollTo(id === '#top' ? 0 : id, { offset: -40, duration: 1.6 });
});
NAV.forEach((n, i) => {
  const el = n.href === '#top' ? null : document.querySelector(n.href);
  if (!el || (window.MM && window.MM.hasMenu())) return; // a custom menu has its own links
  ScrollTrigger.create({
    trigger: el, start: 'top center', end: 'bottom center',
    onToggle: (s) => s.isActive && nav.querySelectorAll('a').forEach((a, k) => a.classList.toggle('is-active', k === i)),
  });
});

// ---------- Instagram ----------
document.getElementById('instaTrack').innerHTML = INSTAGRAM.map((p) =>
  `<a class="insta__item"${window.MM ? '' : ' href="https://www.instagram.com/bustaniya_/" target="_blank" rel="noopener"'}><img src="${esc(img(p.img))}" alt="" loading="lazy"><p>${esc(p.text)}</p></a>`).join('');
gsap.from('.insta__item', { y: 90, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.insta', start: 'top 75%' } });

// ---------- Text reveals ----------
function splitChars(el) {
  el.innerHTML = [...el.childNodes].map((node) => {
    const wrap = (txt) => txt.split(' ').map((w) => (w ? `<span class="word">${[...w].map((c) => `<span class="mask"><span class="char">${esc(c)}</span></span>`).join('')}</span>` : '')).join(' ');
    return node.nodeType === 3 ? wrap(node.textContent) : `<${node.tagName.toLowerCase()}>${wrap(node.textContent)}</${node.tagName.toLowerCase()}>`;
  }).join('');
  return el.querySelectorAll('.char');
}
document.querySelectorAll('.split-chars').forEach((el) => {
  gsap.from(splitChars(el), { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: 0.022, scrollTrigger: { trigger: el, start: 'top 88%' } });
});
document.querySelectorAll('.split').forEach((el) => {
  el.innerHTML = `<span class="mask"><span class="line">${el.innerHTML}</span></span>`;
  gsap.from(el.querySelector('.line'), { yPercent: 110, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
});
gsap.utils.toArray('.fade-up').forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
gsap.from('.header > *', { y: -20, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 });
gsap.from('.scene__head .eyebrow', { y: 16, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.2 });
gsap.from('.scene__footer > *', { y: 20, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.8, stagger: 0.1 });
gsap.fromTo('.footer__big', { yPercent: 30 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });

// ---------- Sections ----------
initShop();
initSceneRail(lenis);
initOrbit();
initLookbook();
initRacks();
initLumina();

addEventListener('load', () => ScrollTrigger.refresh());
