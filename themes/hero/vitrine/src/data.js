import dims from './asset-dims.json';

const A = (file) => `${import.meta.env.BASE_URL}assets/${file}`; // works at / and in a sub-folder
const pxOf = (file) => dims[file] || [600, 880];

export const STORE_CONFIG = {
  brand: 'Vitrine',
  subtitle: 'Virtual store',
  slogan: 'Made to be worn · since 2026',
  mannequin: A('mannequin.webp'),
  posters: [
    A('poster-1.webp'),
    A('poster-2.webp'),
    A('poster-3.webp'),
    A('poster-4.webp'),
  ],
  categories: [
    { id: 'store', label: 'Store' },
    { id: 'clothing', label: 'Clothing' },
    { id: 'caps', label: 'Caps' },
    { id: 'bags', label: 'Bags' },
    { id: 'shoes', label: 'Shoes' },
  ],
  catLabels: {
    clothing: 'Clothing',
    caps: 'Caps',
    bags: 'Bags',
    shoes: 'Shoes',
  },
  labels: {
    add: 'Add to Cart',
    added: 'Added to cart',
    soldOut: 'Sold out',
    unavailable: 'Unavailable',
    oneTime: 'One-time purchase',
  },
};

let nextPid = 3000;
let nextVid = 8000;
let nextImgId = 91000;

function sizeVariants(price, sizes, soldOut = [], was = '') {
  return sizes.map((sz) => ({
    id: ++nextVid,
    options: [sz],
    available: !soldOut.includes(sz),
    price,
    was,
    min: 1,
    step: 1,
    max: 0,
    img: null,
  }));
}

function makeSimpleItem({ cat, title, kind, file, price, was = '', sizes = null, soldOut = [], plans = [], min = 1, step = 1, max = 0, extraGallery = [] }) {
  const pid = ++nextPid;
  const mainImgId = ++nextImgId;
  const images = [
    { id: mainImgId, src: A(file), thumb: A(file), alt: title },
    ...extraGallery.map((f) => ({ id: ++nextImgId, src: A(f), thumb: A(f), alt: title })),
  ];
  const single = !sizes;
  const variants = single
    ? [{ id: ++nextVid, options: ['Default Title'], available: true, price, was, min, step, max, img: mainImgId }]
    : sizeVariants(price, sizes, soldOut, was).map((v) => ({ ...v, img: mainImgId }));
  const firstAvail = variants.find((v) => v.available) || variants[0];

  return {
    cat,
    title,
    kind,
    swap: false,
    image: A(file),
    thumb: A(file),
    px: pxOf(file),
    product: {
      id: pid,
      url: '#details',
      price,
      options: single ? ['Title'] : ['Size'],
      values: single ? [['Default Title']] : [sizes],
      swatches: single ? [[null]] : [sizes.map(() => null)],
      images,
      single,
      plans,
      needsPlan: false,
      selected: firstAvail.id,
      variants,
    },
  };
}

function makeColorItem({ cat, title, kind, colors, sizes, extraGallery = [] }) {
  const pid = ++nextPid;
  const images = [];
  const variants = [];
  const colorSwatches = [];

  colors.forEach((c) => {
    const imgId = ++nextImgId;
    images.push({ id: imgId, src: A(c.file), thumb: A(c.file), alt: `${title} – ${c.name}` });
    colorSwatches.push({ color: c.hex });
    sizes.forEach((sz) => {
      variants.push({
        id: ++nextVid,
        options: [c.name, sz],
        available: !(c.soldOut || []).includes(sz),
        price: c.price,
        was: c.was || '',
        min: 1,
        step: 1,
        max: 0,
        img: imgId,
        cut: A(c.file),
        cpx: pxOf(c.file),
      });
    });
  });

  extraGallery.forEach((f) => {
    images.push({ id: ++nextImgId, src: A(f), thumb: A(f), alt: title });
  });

  const first = colors[0];
  const firstAvail = variants.find((v) => v.available) || variants[0];

  return {
    cat,
    title,
    kind,
    swap: true,
    image: A(first.file),
    thumb: A(first.file),
    px: pxOf(first.file),
    product: {
      id: pid,
      url: '#details',
      price: first.price,
      options: ['Color', 'Size'],
      values: [colors.map((c) => c.name), sizes],
      swatches: [colorSwatches, sizes.map(() => null)],
      images,
      single: false,
      plans: [],
      needsPlan: false,
      selected: firstAvail.id,
      variants,
    },
  };
}

const APPAREL_SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const SHOE_SIZES = ['40', '41', '42', '43', '44', '45'];

export const ITEMS = [
  // ── CLOTHING RAIL (14 pieces on the brass rail against the forest feature wall) ──
  makeColorItem({
    cat: 'clothing',
    title: 'Heavyweight Hoodie',
    kind: '480gsm combed cotton',
    sizes: APPAREL_SIZES,
    colors: [
      { name: 'Forest', hex: '#264334', file: 'g1-forest.webp', price: '$98.00' },
      { name: 'Bone', hex: '#dfd7c8', file: 'g13-bone-hoodie.webp', price: '$98.00' },
      { name: 'Burgundy', hex: '#642531', file: 'g7-burgundy-hoodie.webp', price: '$104.00', soldOut: ['XL'] },
    ],
    extraGallery: ['poster-1.webp', 'poster-2.webp'],
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Bone Crewneck',
    kind: 'Loopback French terry',
    file: 'g2-bone-crew.webp',
    price: '$92.00',
    sizes: APPAREL_SIZES,
    soldOut: ['XS'],
  }),
  makeColorItem({
    cat: 'clothing',
    title: 'Tailored Wool Blazer',
    kind: 'Double-breasted Italian wool',
    sizes: APPAREL_SIZES,
    colors: [
      { name: 'Navy', hex: '#1d2433', file: 'g3-navy-blazer.webp', price: '$240.00', was: '$285.00' },
      { name: 'Camel', hex: '#a98254', file: 'g8-camel-blazer.webp', price: '$248.00' },
      { name: 'Forest', hex: '#253c30', file: 'g14-forest-blazer.webp', price: '$240.00', soldOut: ['XS'] },
    ],
    extraGallery: ['poster-3.webp'],
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Celestis Graphic Hoodie',
    kind: 'Washed charcoal fleece',
    file: 'g4-charcoal-hoodie.webp',
    price: '$118.00',
    sizes: APPAREL_SIZES,
    soldOut: ['XL'],
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Heather Ash Hoodie',
    kind: 'Brushed cotton fleece',
    file: 'g5-ash-hoodie.webp',
    price: '$96.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Boxy Heavyweight Tee',
    kind: '300gsm organic jersey',
    file: 'g6-black-tee.webp',
    price: '$54.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Burgundy Hoodie',
    kind: 'Garment-dyed heavyweight',
    file: 'g7-burgundy-hoodie.webp',
    price: '$104.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Camel Wool Coat',
    kind: 'Structured camel melton',
    file: 'g8-camel-blazer.webp',
    price: '$265.00',
    was: '$310.00',
    sizes: APPAREL_SIZES,
    soldOut: ['XS'],
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Sage Crewneck',
    kind: 'Washed sage cotton',
    file: 'g9-sage-crew.webp',
    price: '$92.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Navy Heavy Hoodie',
    kind: 'Deep navy fleece',
    file: 'g10-navy-hoodie.webp',
    price: '$98.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Espresso Crewneck',
    kind: 'Pigment-dyed terry',
    file: 'g11-espresso-crew.webp',
    price: '$94.00',
    sizes: APPAREL_SIZES,
    soldOut: ['XL'],
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Olive Boxy Tee',
    kind: 'Garment-dyed jersey',
    file: 'g12-olive-tee.webp',
    price: '$54.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Bone Heavy Hoodie',
    kind: 'Unbleached loopback fleece',
    file: 'g13-bone-hoodie.webp',
    price: '$98.00',
    sizes: APPAREL_SIZES,
  }),
  makeSimpleItem({
    cat: 'clothing',
    title: 'Forest Wool Blazer',
    kind: 'Tailored forest wool',
    file: 'g14-forest-blazer.webp',
    price: '$245.00',
    sizes: APPAREL_SIZES,
  }),

  // ── CAPS & HEADWEAR (9 pieces on the left backlit birch pegboard) ──
  makeSimpleItem({ cat: 'caps', title: 'Navy Cap', kind: 'Navy cotton twill', file: 'cap-1.webp', price: '$34.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Crimson Cap', kind: 'Washed red twill', file: 'cap-2.webp', price: '$34.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Bone Cap', kind: 'Off-white cotton twill', file: 'cap-3.webp', price: '$34.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Forest Cap', kind: 'Forest green twill', file: 'cap-4.webp', price: '$36.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Black Bucket Hat', kind: 'Crinkled matte nylon', file: 'cap-5.webp', price: '$42.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Corduroy Cap', kind: 'Tan wide-wale corduroy', file: 'cap-6.webp', price: '$38.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Rib Beanie', kind: 'Cream ribbed merino wool', file: 'cap-7.webp', price: '$36.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Washed Denim Cap', kind: 'Light-wash selvedge denim', file: 'cap-8.webp', price: '$38.00' }),
  makeSimpleItem({ cat: 'caps', title: 'Burgundy Wool Cap', kind: 'Brushed burgundy wool', file: 'cap-9.webp', price: '$42.00' }),

  // ── SHOES (12 pieces on the right floating shoe wall) ──
  makeSimpleItem({ cat: 'shoes', title: 'Heritage Court III', kind: 'White leather / crimson', file: 'shoe-1.webp', price: '$185.00', sizes: SHOE_SIZES, soldOut: ['45'] }),
  makeSimpleItem({ cat: 'shoes', title: 'Tatum Orbit Low', kind: 'Stone suede / mesh', file: 'shoe-2.webp', price: '$162.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Trail Mesh Runner', kind: 'Olive suede / black mesh', file: 'shoe-3.webp', price: '$154.00', sizes: SHOE_SIZES, soldOut: ['40'] }),
  makeSimpleItem({ cat: 'shoes', title: 'Night Court Low', kind: 'Tumbled black / bone sole', file: 'shoe-4.webp', price: '$168.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Stealth Wave Low', kind: 'Triple black nubuck', file: 'shoe-5.webp', price: '$158.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Split Court Low', kind: 'White / obsidian leather', file: 'shoe-6.webp', price: '$148.00', was: '$175.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Royal High Retro', kind: 'Cobalt / black leather', file: 'shoe-7.webp', price: '$195.00', sizes: SHOE_SIZES, soldOut: ['40', '45'] }),
  makeSimpleItem({ cat: 'shoes', title: 'Pine High Retro', kind: 'Forest green / black leather', file: 'shoe-8.webp', price: '$195.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Amber Court III', kind: 'White / terracotta sole', file: 'shoe-9.webp', price: '$185.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Sage Orbit Low', kind: 'Washed sage suede', file: 'shoe-10.webp', price: '$164.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Chestnut Court Low', kind: 'Warm tan / cream leather', file: 'shoe-11.webp', price: '$152.00', sizes: SHOE_SIZES }),
  makeSimpleItem({ cat: 'shoes', title: 'Burgundy Trail', kind: 'Deep wine suede / mesh', file: 'shoe-12.webp', price: '$158.00', sizes: SHOE_SIZES }),

  // ── BAGS (6 pieces on the front floating bag wall) ──
  makeSimpleItem({
    cat: 'bags',
    title: 'Verde Pebble Tote',
    kind: 'Forest full-grain leather',
    file: 'bag-1.webp',
    price: '$198.00',
    plans: [
      { id: 501, name: 'Leather care plan · save 10%' },
      { id: 502, name: 'Gift wrap & monogram · +$0' },
    ],
  }),
  makeSimpleItem({ cat: 'bags', title: 'Ember Crescent Bag', kind: 'Terracotta pebble leather', file: 'bag-2.webp', price: '$164.00' }),
  makeSimpleItem({ cat: 'bags', title: 'Mocha Suede Hobo', kind: 'Chestnut brushed suede', file: 'bag-3.webp', price: '$218.00', was: '$250.00' }),
  makeSimpleItem({ cat: 'bags', title: 'Olive Shoulder Bag', kind: 'Moss crossgrain leather', file: 'bag-4.webp', price: '$148.00' }),
  makeSimpleItem({ cat: 'bags', title: 'Bone Pebble Tote', kind: 'Warm cream leather', file: 'bag-5.webp', price: '$198.00', min: 1, step: 1, max: 5 }),
  makeSimpleItem({ cat: 'bags', title: 'Noir Suede Hobo', kind: 'Charcoal brushed suede', file: 'bag-6.webp', price: '$218.00' }),
];

// ── Merchant storefront (MadeMinds) ─────────────────────────────────────────────
// window.MM holds the real store. Every spot in the room keeps its place and size (`cat`, `px`);
// only what hangs there changes to the store's products, with their real sizes, colours and prices.
const MM = typeof window !== 'undefined' && window.MM && window.MM.hasProducts ? window.MM : null;

function liveItem(demo, p) {
  const pid = ++nextPid;
  const images = p.images.map((src) => ({ id: ++nextImgId, src, thumb: src, alt: p.name }));
  const colors = p.colors.length ? p.colors : [null];
  const sizes = p.sizes;
  const vars = Array.isArray(p.raw.variants) ? p.raw.variants : [];
  const price = MM.money(p.price);
  const was = p.compare ? MM.money(p.compare) : '';
  const variants = [];
  colors.forEach((color, ci) => {
    sizes.forEach((size) => {
      const match = vars.find((v) => (!color || !v.color || v.color === color) && (size === 'One size' || !v.size || v.size === size));
      const amount = Number(match?.price) || p.price;
      variants.push({
        id: ++nextVid,
        options: color ? [color, size] : [size],
        available: match ? match.inStock !== false && Number(match.availableStock) !== 0 : p.inStock,
        price: MM.money(amount),
        amount,
        was,
        min: 1,
        step: 1,
        max: match && Number(match.availableStock) > 0 ? Number(match.availableStock) : 0,
        img: (images[ci] || images[0]).id,
        mmSize: size,
        mmColor: color,
      });
    });
  });
  const single = sizes.length === 1 && sizes[0] === 'One size' && colors[0] === null;
  const firstAvail = variants.find((v) => v.available) || variants[0];
  return {
    cat: demo.cat,
    title: p.name,
    kind: p.category || demo.kind,
    swap: false,
    image: p.images[0],
    thumb: p.images[0],
    px: demo.px,
    mm: p,
    product: {
      id: pid,
      url: '#details',
      price,
      options: colors[0] ? ['Color', 'Size'] : ['Size'],
      values: colors[0] ? [colors, sizes] : [sizes],
      swatches: colors[0] ? [colors.map((c) => ({ color: p.colorHex[c] || null })), sizes.map(() => null)] : [sizes.map(() => null)],
      images,
      single,
      plans: [],
      needsPlan: false,
      selected: firstAvail.id,
      variants,
    },
  };
}

if (MM) {
  const live = ITEMS.map((demo, i) => liveItem(demo, MM.pick(i)));
  ITEMS.splice(0, ITEMS.length, ...live);
  STORE_CONFIG.brand = MM.store.name;
  STORE_CONFIG.subtitle = 'Virtual store';
}
