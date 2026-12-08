// ------------------------------------------------------------------
// Bustaniya landing page content. Edit names, prices and images here.
// Images live in /public/assets (served at /assets/).
// ------------------------------------------------------------------
export const CDN = import.meta.env.BASE_URL + 'assets/'; // works at / and in a sub-folder
export const img = (file) => (/^(https?:)?\/\//.test(file) || String(file).startsWith('/') ? file : `${CDN}${file}`);

// Running as a merchant storefront (MadeMinds): window.MM holds the real store and products.
const MM = typeof window !== 'undefined' && window.MM && window.MM.hasProducts ? window.MM : null;
// Store data (names, photos, sizes...) is plain text: always pass it through esc() before it goes into HTML.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const money = (n) => (MM ? MM.money(n) : `Rs. ${n.toLocaleString('en-PK')}`);
export const BRAND = MM ? MM.store.name : 'Bustaniya';
const SWATCHES = ['#3fc1d0', '#d9628c', '#d9b43c', '#78c46a', '#9f8bd6', '#e3714d', '#2b46a8', '#6f8a3a'];
// A store product shaped like this theme's items.
const asItem = (p, i) => ({
  name: p.name,
  short: p.name,
  swatch: (p.colors[0] && p.colorHex[p.colors[0]]) || SWATCHES[i % SWATCHES.length],
  price: p.price,
  compare: p.compare || undefined,
  img: p.images[0],
  front: p.images[0],
  back: p.images[1] || p.images[0],
  side: p.images[2] || p.images[0],
  sizes: p.sizes,
  url: p.url,
  mm: p,
});
const live = (n, i0 = 0) => Array.from({ length: n }, (_, i) => asItem(MM.pick(i0 + i), i0 + i));

export const LOGO = (MM && MM.store.logoUrl) || `${CDN}logo.png`;
export const STORE = 'https://bustaniya.com';

export const NAV = window.MM
  ? [
      { label: 'Home', href: '#top' },
      { label: 'Featured', href: '#colours' },
      { label: 'Lookbook', href: '#coords' },
      { label: 'Shop', href: '#rack' },
    ]
  : [
      { label: 'Home', href: '#top' },
      { label: 'Kurtis', href: '#rail' },
      { label: 'Colours', href: '#colours' },
      { label: 'Co-ord Sets', href: '#coords' },
      { label: 'New Arrivals', href: '#rack' },
    ];
// Texts and images the merchant changed in the store editor (slots are declared in index.html).
const text = (key, demo) => (window.MM && window.MM.text(key)) || demo;
const photo = (key, demo) => (window.MM && window.MM.image(key)) || demo;

// Kurti colours made by tools/process-kurti.mjs  (kurti-<colour>-<view>.webp)
// NOTE: prices are placeholders — set the real kurti price before going live.
const KURTI_PRICE = 4899;
const KURTI_COMPARE = 5600;
const colour = (slug, name, swatch) => ({
  name: `Aylin Kurti — ${name}`,
  short: name,
  swatch,
  price: KURTI_PRICE,
  compare: KURTI_COMPARE,
  side: `kurti/kurti-${slug}-side.webp`,
  front: `kurti/kurti-${slug}-front.webp`,
  back: `kurti/kurti-${slug}-back.webp`,
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  url: `${STORE}/`,
});

export const KURTIS = MM ? live(8) : [
  colour('firoza', 'Firoza', '#3fc1d0'),
  colour('gulabi', 'Gulabi', '#d9628c'),
  colour('mustard', 'Mustard', '#d9b43c'),
  colour('pista', 'Pista', '#78c46a'),
  colour('lavender', 'Lavender', '#9f8bd6'),
  colour('aatishi', 'Aatishi Coral', '#e3714d'),
  colour('neela', 'Neela', '#2b46a8'),
  colour('zaitoon', 'Zaitoon', '#6f8a3a'),
];

// Hanging rail (hero) and straight rack
export const RAIL = KURTIS;
export const RACK = [KURTIS[6], KURTIS[1], KURTIS[0], KURTIS[2], KURTIS[4], KURTIS[3], KURTIS[5], KURTIS[7]];

// Co-ord sets from bustaniya.com (model photos)
const set = (name, file, price, compare) => ({ name, img: file, price, compare, sizes: ['XS', 'S', 'M', 'L', 'XL'], url: `${STORE}/` });
export const COORDS = MM ? live(12, 2) : [
  set('Aylin Co-ord Set', 'aylin-set.webp', 5199, 5700),
  set('Cosmos Set', 'cosmos-set.webp', 4899, 5600),
  set('Black Chunri Set', 'black-chunri-set.webp', 4899, 5600),
  set('Red Chunri Set', 'red-chunri-set.webp', 4899, 5600),
  set('Olive Noor Set', 'olive-noor-set.webp', 4799, 5300),
  set('Mustard Set', 'mustard-set.webp', 4999),
  set('Gulaab Set', 'gulaab-set.webp', 5199),
  set('Aqua Co-ord Set', 'aqua-set.webp', 4999, 5700),
  set('Pomegranate Set', 'pomegranate-set.webp', 4299),
  set('Gul-e-neel', 'gul-e-neel.webp', 6499, 7000),
  set('Koti Set', 'koti-set.webp', 4499),
  set('Ocean Blossom', 'ocean-blossom.webp', 4899, 5600),
];

export const SLIDES = [
  { title: 'Season ’26', text: 'Pure Pakistani cotton kurtis & co-ord sets, now live.', img: 'hero-desktop.webp', mobile: 'hero-mobile.webp' },
  { title: 'Aylin', text: 'Hand-finished lace on breathable cotton — made for every beautiful moment.', img: 'aylin-set.webp', mobile: 'aylin-set.webp' },
].map((s, i) => {
  const n = `slide${i + 1}`;
  return { title: text(`${n}Title`, s.title), text: text(`${n}Text`, s.text), img: photo(`${n}Image`, s.img), mobile: photo(`${n}Image`, s.mobile) };
});

export const INSTAGRAM = [
  { img: 'cosmos-set.webp', text: 'Crafted for every beautiful moment.' },
  { img: 'black-chunri-set.webp', text: 'Signature elegance in unstitched & prêt lawn.' },
  { img: 'olive-noor-set.webp', text: 'Thoughtfully designed silhouettes for everyday grace.' },
  { img: 'red-chunri-set.webp', text: 'Rooted in grace, crafted in Pakistan.' },
  { img: 'ocean-blossom.webp', text: 'New Season ’26 now live on website.' },
].map((p, i) => {
  const own = photo(`insta${i + 1}`, '');
  return own ? { img: own, text: '' } : p; // the demo caption belongs to the demo photo
});
