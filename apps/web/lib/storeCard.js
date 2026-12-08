/*
 * The merchant's own product card: { mode: "draw" | "code", draw: { h, bg, radius, border, shadow, layers }, html, css }.
 * Made in StoreCardDesigner.js and rendered by themes/mm-components.js (fillCard). A drawn card is CARD_WIDTH units wide
 * and grows or shrinks with its column; layers are listed from back to front. Null means the standard card.
 */
export const CARD_WIDTH = 300;
export const MAX_LAYERS = 150;
export const MAX_CODE = 30000;
const MAX_POINTS = 400;

export const hasOwnCard = (card) => Boolean(card && ((card.mode === "draw" && card.draw) || (card.mode === "code" && String(card.html || "").trim())));

const TEXT = { color: "#111111", size: 15, align: "left" };
/** What can be placed on a card: name and starting values. */
export const LAYER_TYPES = {
  photo: { label: "Product photo", make: { w: 300, h: 260, round: 0, fit: "cover" } },
  name: { label: "Product name", make: { ...TEXT, w: 268, h: 40, bold: true } },
  price: { label: "Price", make: { ...TEXT, w: 130, h: 24, size: 17, bold: true } },
  oldPrice: { label: "Old price", make: { ...TEXT, w: 110, h: 20, size: 13, color: "#6b7280" } },
  badge: { label: "Sale badge", make: { w: 64, h: 26, size: 13, bold: true, color: "#ffffff", fill: "#dc2626", round: 13, text: "-{n}%" } },
  category: { label: "Category", make: { ...TEXT, w: 180, h: 18, size: 12, color: "#6b7280" } },
  stock: { label: "Stock", make: { ...TEXT, w: 110, h: 18, size: 12, color: "#15803d" } },
  button: { label: "Button", make: { w: 268, h: 42, size: 14, bold: true, color: "#ffffff", fill: "#111111", round: 10, text: "View product" } },
  picture: { label: "Own picture", make: { w: 90, h: 90, round: 0, fit: "contain", src: "" } },
  text: { label: "Text", make: { ...TEXT, w: 180, h: 24, size: 18, text: "Your text" } },
  rect: { label: "Rectangle", make: { w: 100, h: 70, fill: "#111111", color: "#111111", line: 0, round: 0 } },
  ellipse: { label: "Circle", make: { w: 80, h: 80, fill: "#111111", color: "#111111", line: 0 } },
  line: { label: "Line", make: { w: 100, h: 1, color: "#111111", line: 4, points: [0, 0, 1000, 0] } },
  draw: { label: "Brush stroke", make: { w: 1, h: 1, color: "#111111", line: 6, points: [0, 0] } },
};
export const PRODUCT_PARTS = ["photo", "name", "price", "oldPrice", "badge", "category", "stock", "button"];
const FILLED = new Set(["rect", "ellipse", "badge", "button"]);

let count = 0;
export const newLayer = (type, values = {}) => ({ id: `l${Date.now().toString(36)}${(count++).toString(36)}`, type, x: 16, y: 16, opacity: 100, ...LAYER_TYPES[type].make, ...values });

/** The property that the paint palette and the fill tool change. Null for photos. */
export const paintKey = (type) => (FILLED.has(type) ? "fill" : type === "photo" || type === "picture" ? null : "color");

/** Box and points (0 to 1000 inside it) of a line through `path` ([[x, y], …] in card units). */
export function strokeShape(path) {
  let points = path.filter((p, i) => !i || i === path.length - 1 || Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) >= 1);
  while (points.length > MAX_POINTS) points = points.filter((_, i) => i % 2 === 0 || i === points.length - 1);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const w = Math.max(1, Math.max(...xs) - x);
  const h = Math.max(1, Math.max(...ys) - y);
  const round = (n) => Math.round(n * 10) / 10;
  return { x: round(x), y: round(y), w: round(w), h: round(h), points: points.flatMap((p) => [Math.round(((p[0] - x) / w) * 1000), Math.round(((p[1] - y) / h) * 1000)]) };
}

function distance(px, py, ax, ay, bx, by) {
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length)) : 0;
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
}

/** The front layer under a point. Lines and strokes are hit on the line itself, everything else on its box. */
export function layerAt(layers, x, y) {
  return [...layers].reverse().find((l) => {
    if (l.type !== "line" && l.type !== "draw") return x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h;
    const reach = Math.max(6, l.line / 2 + 3);
    const at = (i) => [l.x + (l.points[i] * l.w) / 1000, l.y + (l.points[i + 1] * l.h) / 1000];
    if (l.points.length < 4) return Math.hypot(x - at(0)[0], y - at(0)[1]) <= reach;
    for (let i = 0; i + 3 < l.points.length; i += 2) if (distance(x, y, ...at(i), ...at(i + 2)) <= reach) return true;
    return false;
  });
}

/** `box` with the side or corner `handle` ("n", "se"…) moved by dx, dy. Never smaller than 4 units. */
export function resizeBox(box, handle, dx, dy) {
  let { x, y, w, h } = box;
  if (handle.includes("e")) w = Math.max(4, w + dx);
  if (handle.includes("s")) h = Math.max(4, h + dy);
  if (handle.includes("w")) {
    const next = Math.max(4, w - dx);
    x += w - next;
    w = next;
  }
  if (handle.includes("n")) {
    const next = Math.max(4, h - dy);
    y += h - next;
    h = next;
  }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

const at = (type, x, y, values) => [type, { x, y, ...values }];
const START = [
  {
    id: "classic",
    label: "Classic",
    card: { h: 420, bg: "#ffffff", radius: 14, border: "#e5e7eb", shadow: false },
    layers: [at("photo", 0, 0, { h: 300 }), at("badge", 12, 12), at("name", 16, 314), at("price", 16, 376), at("oldPrice", 150, 379)],
  },
  {
    id: "poster",
    label: "Photo poster",
    card: { h: 400, bg: "#111111", radius: 18, border: "", shadow: false },
    layers: [
      at("photo", 0, 0, { h: 400 }),
      at("rect", 0, 290, { w: 300, h: 110, fill: "#111111", opacity: 78 }),
      at("badge", 12, 12, { fill: "#ffffff", color: "#111111" }),
      at("name", 18, 306, { w: 264, color: "#ffffff", size: 17, h: 43 }),
      at("price", 18, 358, { color: "#ffffff" }),
      at("oldPrice", 160, 361, { color: "#d1d5db" }),
    ],
  },
  {
    id: "framed",
    label: "With button",
    card: { h: 470, bg: "#f7f3ec", radius: 22, border: "", shadow: false },
    layers: [
      at("photo", 14, 14, { w: 272, h: 270, round: 14 }),
      at("badge", 24, 24),
      at("name", 16, 298, { align: "center" }),
      at("price", 16, 352, { w: 268, align: "center" }),
      at("oldPrice", 16, 377, { w: 268, align: "center" }),
      at("button", 16, 412, { round: 21 }),
    ],
  },
  { id: "empty", label: "Empty", card: { h: 400, bg: "#ffffff", radius: 14, border: "#e5e7eb", shadow: false }, layers: [] },
];
export const CARD_STARTS = START.map(({ id, label }) => ({ id, label }));
export function startDrawing(id = "classic") {
  const start = START.find((s) => s.id === id);
  return { ...start.card, layers: start.layers.map(([type, values]) => newLayer(type, values)) };
}

/** What {{…}} can hold in a card made with HTML. */
export const CODE_WORDS = ["name", "price", "old_price", "discount", "image", "image2", "category", "description", "stock"];
export const START_HTML = `<div class="card">
  <div class="photo">
    <img src="{{image}}" alt="">
    <span class="sale" data-if="discount">-{{discount}}</span>
  </div>
  <h3>{{name}}</h3>
  <p><b>{{price}}</b> <s data-if="old_price">{{old_price}}</s></p>
  <button>View product</button>
</div>`;
export const START_CSS = `.card { display: flex; flex-direction: column; height: 100%; padding: 12px; border-radius: 16px; background: #fff; color: #111; }
.photo { position: relative; overflow: hidden; border-radius: 10px; }
.photo img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; transition: transform .4s; }
.card:hover .photo img { transform: scale(1.05); }
.sale { position: absolute; top: 8px; left: 8px; padding: 3px 9px; border-radius: 99px; background: #dc2626; color: #fff; font-size: 12px; font-weight: 700; }
h3 { margin: 12px 0 4px; font-size: 15px; }
p { margin: 0 0 12px; }
s { color: #6b7280; font-size: 13px; }
button { margin-top: auto; padding: 11px; border: 0; border-radius: 10px; background: #111; color: #fff; font: inherit; font-weight: 600; }`;

/** A card ready for the designer, with a starting point for whatever the merchant has not made yet. */
export const editableCard = (card, mode) => ({
  mode,
  draw: card?.draw ? { ...card.draw, layers: (card.draw.layers || []).map((l) => (l.id ? l : newLayer(l.type, l))) } : startDrawing(),
  html: card?.html || START_HTML,
  css: card?.html ? card.css || "" : START_CSS,
});
