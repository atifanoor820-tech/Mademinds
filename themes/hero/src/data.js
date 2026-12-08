// All imagery lives in /public/assets (served at /assets/). To use your own
// photos, drop them in that folder and change the filenames below.
export const CDN = import.meta.env.BASE_URL + 'assets/'; // works at / and in a sub-folder
// `w` is kept so call sites stay unchanged; local files are served as-is.
export const img = (file, w) => (/^(https?:)?\/\//.test(file) || String(file).startsWith("/") ? file : `${CDN}${file}`);

// Running as a merchant storefront (MadeMinds): window.MM holds the real store and products.
const MM = typeof window !== "undefined" && window.MM && window.MM.hasProducts ? window.MM : null;
// A store product shaped like this theme's items (front/back/side views come from its photos).
const asItem = (p) => ({ name: p.name, price: p.price, img: p.images[0], front: p.images[0], back: p.images[1] || p.images[0], side: p.images[2] || p.images[0], sizes: p.sizes, mm: p });
const live = (n, i0 = 0) => Array.from({ length: n }, (_, i) => asItem(MM.pick(i0 + i)));
export const VENDOR = MM ? MM.store.name : "Nike";

export const LOGO = (MM && MM.store.logoUrl) || `${CDN}Logo_NIKE.svg`;

export const NAV = window.MM
  ? [
      { label: 'Home', href: '#top' },
      { label: 'Shop', href: '#rack' },
      { label: 'Looks', href: '#runway' },
      { label: 'Featured', href: '#orbit' },
    ]
  : [
      { label: 'Home', href: '#top' },
      { label: 'Nike Orbit', href: '#orbit' },
      { label: 'Hand Rail Pro', href: '#rack' },
      { label: 'Runway', href: '#runway' },
      { label: 'Shoe Atelier', href: '#lumina' },
    ];
// Texts and images the merchant changed in the store editor (slots are declared in index.html).
const text = (key, demo) => (window.MM && window.MM.text(key)) || demo;
const photo = (key, demo) => (window.MM && window.MM.image(key)) || demo;

export const STORIES = [
  'preview_images/078baadd4d4b41249d0d43d65e133d3b.thumbnail.0000000000.webp',
  'preview_images/9d44131c3a6844dfa5100dbd7847c0d4.thumbnail.0000000000.webp',
  'IMG_8813.webp',
  'IMG_8812.webp',
  '6.webp',
  'preview_images/9d44131c3a6844dfa5100dbd7847c0d4.thumbnail.0000000000.webp',
];

// Garments: each has a side, front and back view (hook included in the photo).
export const GARMENTS = {
  blazer: { name: 'Blazzer', price: 199, side: '2610071515248388.webp', front: '2610071514560224.webp', back: '2610071514492742.webp', sizes: ['S', 'M', 'L', 'XL'] },
  hoodie: { name: 'Hoodie', price: 199, side: '2610071514447647.webp', front: '2610071514403809.webp', back: '2610071514388245.webp', sizes: ['S', 'M', 'L', 'XL'] },
  hoodieBlack: { name: 'Hoodie Black', price: 199, side: '2610071101516777.webp', front: '2610071101472773.webp', back: '2610071101430110.webp', sizes: ['S', 'M', 'L', 'XL'] },
  sweatshirt: { name: 'Sweatshirt', price: 199, side: '2610071517384792.webp', front: '2610071517318112.webp', back: '2610071517292954.webp', sizes: ['S', 'M', 'L', 'XL'] },
  sweatshirtPlus: { name: 'Sweatshirt Plus', price: 199, side: '2610071517049148.webp', front: '2610071516592552.webp', back: '2610071517017451.webp', sizes: ['S', 'M', 'L', 'XL'] },
  tshirt: { name: 'Tshirt', price: 199, side: '2610071516549024.webp', front: '2610071515314737.webp', back: '2610071515554298.webp', sizes: ['S', 'M', 'L', 'XL'] },
};

export const BAGS = [
  { name: 'Verde Tote', price: 199, side: 'Untitled_design_-_25.webp', front: 'Untitled_design_-_20.webp', back: 'Untitled_design_-_18.webp', sizes: ['One size'] },
  { name: 'Ember Sling', price: 199, side: 'Untitled_design_-_23.webp', front: 'Untitled_design_-_22.webp', back: 'Untitled_design_-_19.webp', sizes: ['One size'] },
  { name: 'Mocha Hobo', price: 199, side: 'Untitled_design_-_24.webp', front: 'Untitled_design_-_14.webp', back: 'Untitled_design_-_14.webp', sizes: ['One size'] },
  { name: 'Olive Pouch', price: 199, side: 'Untitled_design_2.webp', front: 'Untitled_design_-_17.webp', back: 'Untitled_design_-_21.webp', sizes: ['One size'] },
];

const G = GARMENTS;
export const SCENE_RAIL = MM ? live(8) : [G.blazer, G.hoodie, G.hoodieBlack, G.sweatshirt, G.sweatshirtPlus, G.tshirt, G.sweatshirt, G.hoodieBlack];
export const RACK = MM ? live(10, 3) : [G.hoodieBlack, G.blazer, G.hoodie, G.sweatshirt, G.sweatshirtPlus, G.tshirt, G.hoodieBlack, G.hoodie, G.sweatshirt, G.tshirt];
export const BAG_RAIL = MM ? live(9, 6) : [BAGS[0], BAGS[1], BAGS[2], BAGS[0], BAGS[1], BAGS[3], BAGS[0], BAGS[1], BAGS[2]];

export const SHOES = {
  aj12: { name: 'Air Jordan 12 Retro', price: 149, img: '1_a7f51336-93eb-4078-b6c2-e14b721eaad0.webp', sizes: ['40', '41', '42', '43', '44', '45', '46'] },
  luka: { name: 'Luka 5', price: 149, img: '3_601e6b64-4e5b-4031-98cc-f63701e92f66.webp', sizes: ['40', '41', '42', '43', '44', '45', '46'] },
  tatum: { name: 'Tatum 5 Orbit', price: 149, img: '2_a571db77-d4b0-4689-8bd8-434c8e97bc65.webp', sizes: ['40', '41', '42', '43', '44', '45', '46'] },
};
const S = SHOES;
export const ORBIT = MM ? live(7, 1) : [
  { ...S.aj12, img: '1_a7f51336-93eb-4078-b6c2-e14b721eaad0.webp' },
  { ...S.luka, img: '3_601e6b64-4e5b-4031-98cc-f63701e92f66.webp' },
  { ...S.tatum, img: '2_a571db77-d4b0-4689-8bd8-434c8e97bc65.webp' },
  { ...S.aj12, img: '8_63fc2d79-acc2-4d8d-98c0-416f1c055cff.webp' },
  { ...S.luka, img: '4_7cbe61bc-b2b9-4f84-a58f-b9704d1996da.webp' },
  { ...S.tatum, img: '7_5273163c-5745-4e20-b9ad-09e0bbaa9ecd.webp' },
  { ...S.luka, img: '9_427d191d-5859-4a5e-9cfc-f4283fa83ea3.webp' },
];

// Pin positions are % of the model image (x, y).
const shoe = (p) => ({ ...p, thumb: p.img, kind: 'shoe', pin: [52, 93] });
const top = (g, pin = [50, 30]) => ({ ...g, thumb: g.front, kind: 'top', pin });
const DEMO_LOOKS = [
  { name: 'The City Edit', model: '1.webp', pieces: [shoe(S.aj12), top(G.tshirt, [46, 24]), top(G.sweatshirt, [60, 36])] },
  { name: 'Gallery Opening', model: '5.webp', pieces: [shoe(S.tatum), top(G.hoodieBlack, [50, 28]), top(G.tshirt, [44, 40])] },
  { name: 'Gallery Opening', model: '4.webp', pieces: [top(G.sweatshirtPlus, [50, 30]), shoe(S.tatum), top(G.tshirt, [58, 42])] },
  { name: 'Studio Day', model: '6.webp', pieces: [top(G.hoodieBlack, [50, 28]), shoe(S.aj12), top(G.tshirt, [42, 40])] },
  { name: 'Studio Day', model: '3.webp', pieces: [top(G.sweatshirt, [50, 30]), shoe(S.tatum), top(G.tshirt, [58, 40])] },
  { name: 'Studio Day', model: '2.webp', pieces: [top(G.hoodie, [50, 28]), shoe(S.luka), top(G.tshirt, [44, 40])] },
];

export const LUMINA = [
  { title: 'Lumina Slider', text: 'A soft, radiant light that illuminates the soul.', img: 'ChatGPT_Image_Oct_29_2026_03_11_22_PM.webp', mobile: 'ChatGPT_Image_Oct_29_2026_03_11_28_PM.webp' },
  { title: 'Rose Mirage', text: 'Lost in a desert of blooming dreams and endless horizons.', img: 'ChatGPT_Image_Oct_29_2026_03_13_43_PM.webp', mobile: 'ChatGPT_Image_Oct_29_2026_03_13_49_PM.webp' },
].map((s, i) => {
  const n = `slide${i + 1}`;
  return { title: text(`${n}Title`, s.title), text: text(`${n}Text`, s.text), img: photo(`${n}Image`, s.img), mobile: photo(`${n}Image`, s.mobile) };
});

export const CAROUSEL = [
  'ce96bd170625469.6461ae0c8fa2c.webp',
  'air-force-1.webp',
  'ChatGPT_Image_Oct_29_2026_03_13_49_PM.webp',
  'ChatGPT_Image_Oct_29_2026_03_11_28_PM.webp',
].map((file, i) => photo(`gallery${i + 1}`, file));

// Lookbook: same model photos and pin spots, the pinned pieces become store products.
export const LOOKS = MM
  ? DEMO_LOOKS.map((look, i) => ({ ...look, pieces: look.pieces.map((pc, j) => ({ ...asItem(MM.pick(i * 3 + j)), thumb: MM.pick(i * 3 + j).images[0], kind: pc.kind, pin: pc.pin })) }))
  : DEMO_LOOKS;

// Store data (names, photos, sizes...) is plain text: always pass it through esc() before it goes into HTML.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const money = (n) => (MM ? MM.money(n) : `$${n.toFixed(2)}`);
