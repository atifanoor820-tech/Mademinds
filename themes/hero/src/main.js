import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { NAV, LOGO, STORIES, CAROUSEL, esc, img } from './data.js';
import { initShop, setLenis } from './lib/shop.js';
import { initSceneRail } from './sections/sceneRail.js';
import { initRacks } from './sections/rack.js';
import { initRunway } from './sections/runway.js';
import { initOrbit } from './sections/orbit.js';
import { initLumina } from './sections/lumina.js';

gsap.registerPlugin(ScrollTrigger);

// ---------- Lenis smooth scroll, driven by GSAP's ticker ----------
const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
setLenis(lenis);
if (import.meta.env.DEV) window.lenis = lenis;

// ---------- Header ----------
document.getElementById('logo').src = LOGO;
if (window.MM) {
  // Merchant storefront: the store's name replaces the demo brand.
  document.title = window.MM.store.name;
  document.getElementById('logo').alt = window.MM.store.name;
  if (!window.MM.store.logoUrl) {
    const word = document.createElement('span');
    word.className = 'mm-wordmark';
    word.textContent = window.MM.store.name;
    document.getElementById('logo').replaceWith(word);
  }
  document.querySelectorAll('.qv__vendor').forEach((el) => { el.textContent = window.MM.store.name; });
}
const nav = document.getElementById('nav');
nav.innerHTML = NAV.map((n, i) => `<a href="${n.href}" class="${i ? '' : 'is-active'}">${n.label}</a>`).join('');
document.getElementById('mobileMenu').innerHTML = NAV.map((n) => `<a href="${n.href}">${n.label}</a>`).join('');

const header = document.getElementById('header');
lenis.on('scroll', ({ scroll, direction }) => {
  header.classList.toggle('is-hidden', direction === 1 && scroll > 200 && !menuOpen);
});

let menuOpen = false;
const menu = document.getElementById('mobileMenu');
document.getElementById('menuBtn').addEventListener('click', () => {
  menuOpen = !menuOpen;
  menu.classList.toggle('is-open', menuOpen);
  menuOpen ? lenis.stop() : lenis.start();
  if (menuOpen) gsap.from(menu.children, { y: 40, opacity: 0, stagger: 0.06, duration: 0.8, ease: 'expo.out', delay: 0.15 });
});

// smooth anchor links
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  if (menuOpen) document.getElementById('menuBtn').click();
  const id = a.getAttribute('href');
  lenis.scrollTo(id === '#top' ? 0 : id, { offset: -60, duration: 1.6 });
});

// active nav link per section
NAV.forEach((n, i) => {
  const el = n.href === '#top' ? document.getElementById('scene') : document.querySelector(n.href);
  if (!el || (window.MM && window.MM.hasMenu())) return; // a custom menu has its own links
  ScrollTrigger.create({
    trigger: el, start: 'top center', end: 'bottom center',
    onToggle: (s) => s.isActive && nav.querySelectorAll('a').forEach((a, k) => a.classList.toggle('is-active', k === i)),
  });
});

// ---------- Mobile stories ----------
const stories = document.getElementById('stories');
stories.innerHTML = STORIES.map((s, i) => `<button class="story" data-i="${i}"><span class="story__ring"><img src="${esc(img(s, 200))}" alt=""></span>New arrivals</button>`).join('');
const viewer = document.getElementById('storyViewer');
let storyTl;
function openStory(start) {
  viewer.classList.add('is-open');
  lenis.stop();
  const bars = document.getElementById('svBars');
  bars.innerHTML = STORIES.map(() => '<span><i></i></span>').join('');
  storyTl?.kill();
  storyTl = gsap.timeline({ onComplete: closeStory });
  STORIES.slice(start).forEach((s, k) => {
    const i = start + k;
    storyTl.add(() => { document.getElementById('svImg').src = img(s, 1080); });
    storyTl.to(bars.children[i].firstChild, { scaleX: 1, duration: 4, ease: 'none' });
  });
  bars.querySelectorAll('i').forEach((b, i) => i < start && gsap.set(b, { scaleX: 1 }));
}
function closeStory() { storyTl?.kill(); viewer.classList.remove('is-open'); lenis.start(); }
stories.addEventListener('click', (e) => { const s = e.target.closest('.story'); if (s) openStory(+s.dataset.i); });
viewer.querySelector('.sv__close').addEventListener('click', closeStory);
viewer.addEventListener('click', (e) => { if (!e.target.closest('.sv__close')) storyTl?.progress(Math.min(1, storyTl.progress() + 1 / STORIES.length)); });

// ---------- Carousel ----------
const track = document.getElementById('carouselTrack');
track.innerHTML = CAROUSEL.map((c) => `<div class="carousel__slide"><img src="${esc(img(c, 1200))}" alt="" loading="lazy"></div>`).join('');
const prev = document.querySelector('.carousel__arrow.prev');
const next = document.querySelector('.carousel__arrow.next');
const slideW = () => track.firstElementChild.offsetWidth + 12;
prev.addEventListener('click', () => track.scrollBy({ left: -slideW(), behavior: 'smooth' }));
next.addEventListener('click', () => track.scrollBy({ left: slideW(), behavior: 'smooth' }));
const arrows = () => { prev.disabled = track.scrollLeft < 5; next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 5; };
track.addEventListener('scroll', arrows, { passive: true });
arrows();
gsap.fromTo('.carousel__slide img', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.carousel', start: 'top bottom', end: 'bottom top', scrub: true } });
gsap.from('.carousel__slide', { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '.carousel', start: 'top 80%' } });

// ---------- Text reveals ----------
function splitChars(el) {
  el.innerHTML = el.textContent.split(' ').map((w) =>
    `<span class="word">${[...w].map((c) => `<span class="mask"><span class="char">${esc(c)}</span></span>`).join('')}</span>`).join(' ');
  return el.querySelectorAll('.char');
}
document.querySelectorAll('.split-chars').forEach((el) => {
  gsap.from(splitChars(el), { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.025, scrollTrigger: { trigger: el, start: 'top 85%' } });
});
document.querySelectorAll('.split').forEach((el) => {
  el.innerHTML = `<span class="mask"><span class="line">${esc(el.textContent)}</span></span>`;
  gsap.from(el.querySelector('.line'), { yPercent: 105, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
});
gsap.utils.toArray('.fade-up').forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
gsap.from('.eyebrow', { y: 14, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.15 });
gsap.from('.header > *', { y: -20, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 });
gsap.from('.runway__panel > *', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: '.runway', start: 'top 70%' } });

// ---------- Sections ----------
initShop();
initSceneRail(lenis);
initRunway();
initRacks();
initOrbit();
initLumina();

addEventListener('load', () => ScrollTrigger.refresh());
