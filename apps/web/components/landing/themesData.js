/*
 * Live demo stores (deployed on Vercel). `url` is the running store; `video`/`poster` are recorded
 * with `node scripts/record-theme-demos.mjs` (re-run after a store changes).
 */
export const THEMES = [
  {
    id: "nikey",
    name: "Nikey",
    url: "https://heros-kd3z.vercel.app/nikey/",
    domain: "heros-kd3z.vercel.app/nikey",
    category: "streetwear",
    blurb: "Hanging-rail hero, shop-the-look pins, a 3D sneaker wheel and editorial sliders.",
    tags: ["Hanging rail", "Shop the look", "3D wheel"],
    swatches: ["#111111", "#f2f2f2", "#e4371f"],
    palette: { background: "#ffffff", text: "#111111", accent: "#111111" },
  },
  {
    id: "bustaniya",
    name: "Bustaniya",
    url: "https://heros-kd3z.vercel.app/bustaniya/",
    domain: "heros-kd3z.vercel.app/bustaniya",
    category: "fashion",
    blurb: "Elegant kurti storefront with colour variants, lookbook gallery and quick-view cart.",
    tags: ["Colour variants", "Lookbook", "COD checkout"],
    swatches: ["#2c2420", "#efe6da", "#b8875a"],
    palette: { background: "#fcfaf5", text: "#183d29", accent: "#d81b60" },
  },
  {
    id: "vitrine",
    name: "Vitrine",
    url: "https://heros-kd3z.vercel.app/vitrine/",
    domain: "heros-kd3z.vercel.app/vitrine",
    category: "3d",
    blurb: "A walk-in virtual 3D boutique — drag to look around and shop straight off the rail.",
    tags: ["Virtual 3D store", "Drag to explore", "Spotlights"],
    swatches: ["#2d2c22", "#c9a46a", "#f5f1ea"],
    palette: { background: "#e8e1d6", text: "#111111", accent: "#111111" },
  },
  {
    id: "holey",
    name: "Holey",
    url: "https://heros-kd3z.vercel.app/donuts/",
    domain: "heros-kd3z.vercel.app/donuts",
    category: "food",
    blurb: "Playful bakery theme — build a box of six, pick a pickup slot and order ahead.",
    tags: ["Build-a-box", "Pickup slots", "Order ahead"],
    swatches: ["#2f3fe0", "#ffd23f", "#fff6e3"],
    palette: { background: "#2c3ce6", text: "#ffffff", accent: "#ffd23f" },
  },
  {
    id: "meva",
    name: "Meva",
    url: "https://heros-kd3z.vercel.app/meva/",
    domain: "heros-kd3z.vercel.app/meva",
    category: "food",
    blurb: "Dry-fruit house — weight variants, a build-your-own gift box and pack-date freshness labels.",
    tags: ["Gift box builder", "Weight variants", "Freshness dates"],
    swatches: ["#1c1b19", "#c0532d", "#f3eee5"],
    palette: { background: "#f3eee5", text: "#171614", accent: "#c4532d" },
  },
];

/* `palette` = each theme's own CSS colours (Original). Custom colours override them on the live store. */
/* Editable colour roles for a store theme (Online store → Themes). */
export const PALETTE_ROLES = [
  { key: "background", label: "Background", hint: "Page and section backgrounds" },
  { key: "text", label: "Text", hint: "Headings, body copy and icons" },
  { key: "accent", label: "Accent / buttons", hint: "Buttons, links, badges and the announcement bar" },
];

export const CATEGORIES = [
  { key: "all", label: "All themes" },
  { key: "fashion", label: "Fashion" },
  { key: "streetwear", label: "Streetwear" },
  { key: "3d", label: "3D & immersive" },
  { key: "food", label: "Food & grocery" },
];
export const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
