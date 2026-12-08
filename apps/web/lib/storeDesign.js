/*
 * Look of a merchant storefront: colours, fonts and button shape chosen in the store editor, turned into CSS.
 * Used by the theme route (server), the default storefront and the editor's live preview, so all three match.
 */

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHex = (v) => HEX.test(v || "");

/** Black or white, whichever reads better on `hex`. */
export function onColour(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.62 ? "#111111" : "#ffffff";
}

/** WCAG contrast of two hex colours, 1 to 21. */
export function contrast(a, b) {
  const light = (hex) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

export const FONTS = [
  { id: "inter", label: "Inter (clean)", stack: '"Inter", system-ui, sans-serif', google: "Inter:wght@400;500;600;700;800" },
  { id: "poppins", label: "Poppins (friendly)", stack: '"Poppins", system-ui, sans-serif', google: "Poppins:wght@400;500;600;700" },
  { id: "manrope", label: "Manrope (modern)", stack: '"Manrope", system-ui, sans-serif', google: "Manrope:wght@400;500;600;700;800" },
  { id: "dm-sans", label: "DM Sans (simple)", stack: '"DM Sans", system-ui, sans-serif', google: "DM+Sans:wght@400;500;600;700" },
  { id: "playfair", label: "Playfair Display (luxury)", stack: '"Playfair Display", Georgia, serif', google: "Playfair+Display:ital,wght@0,400;0,600;0,700;1,400" },
  { id: "cormorant", label: "Cormorant Garamond (elegant)", stack: '"Cormorant Garamond", Georgia, serif', google: "Cormorant+Garamond:ital,wght@0,400;0,600;1,400" },
  { id: "bebas", label: "Bebas Neue (bold)", stack: '"Bebas Neue", Impact, sans-serif', google: "Bebas+Neue" },
  { id: "nastaliq", label: "Noto Nastaliq Urdu (اردو)", stack: '"Noto Nastaliq Urdu", serif', google: "Noto+Nastaliq+Urdu:wght@400;600;700" },
];
const FONT_BY_ID = Object.fromEntries(FONTS.map((f) => [f.id, f]));

export const BUTTON_SHAPES = [
  { id: "square", label: "Square", radius: "0px" },
  { id: "rounded", label: "Rounded", radius: "10px" },
  { id: "pill", label: "Pill", radius: "999px" },
];
const SHAPE_BY_ID = Object.fromEntries(BUTTON_SHAPES.map((s) => [s.id, s]));

/* Where each theme keeps its fonts and buttons. */
const THEME_PARTS = {
  nikey: { head: "--mm-unused", body: "--font", headCss: "h1,h2,h3,.lumina__content h2", defaultHead: "var(--font)", buttons: ".btn-pill,.btn-black" },
  bustaniya: { head: "--serif", body: "--sans", defaultHead: "var(--serif)", buttons: ".btn-pill,.btn-dark,.newsletter__form button" },
  vitrine: { head: "--vs-logo", body: "--vs-sans", defaultHead: "var(--vs-sans)", buttons: ".vs-add,.vs-drawer-checkout,.vs-cart-btn" },
  holey: { head: "--display", body: "--sans", defaultHead: "var(--display)", buttons: ".btn" },
  meva: { head: "--serif", body: "--sans", defaultHead: "var(--serif)", buttons: ".btn-main" },
};

/** CSS that recolours a theme. Only roles the merchant changed from the theme's own palette are touched. */
function themeColourCss(themeId, colors, palette) {
  const changed = (k) => isHex(colors?.[k]) && colors[k].toLowerCase() !== palette[k].toLowerCase();
  const bg = changed("background") ? colors.background : null;
  const text = changed("text") ? colors.text : null;
  const acc = changed("accent") ? colors.accent : null;
  const on = acc ? onColour(acc) : null;
  const css = [];
  if (themeId === "nikey") {
    if (bg) css.push(`body{background:${bg}}`, `.header{background:${bg}f5}`);
    if (text) css.push(`:root{--ink:${text}}`);
    if (acc)
      css.push(
        `.btn-black,.cart-count,.scene__progress span,.orbit__bar i{background:${acc}!important;color:${on}!important}`,
        `.card__add:hover,.btn-pill:hover,.orbit__sizes button.is-active,.orbit__sizes button:hover,.qv__sizes button.is-active{background:${acc}!important;border-color:${acc}!important;color:${on}!important}`,
      );
  } else if (themeId === "bustaniya") {
    const v = [];
    if (bg) v.push(`--cream:${bg}`);
    if (text) v.push(`--green:${text}`);
    if (acc) v.push(`--pink:${acc}`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
  } else if (themeId === "vitrine") {
    const v = [];
    if (bg) v.push(`--vs-wall:${bg}`);
    if (text) v.push(`--vs-ink:${text}`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
    if (acc)
      css.push(
        `.vs-add,.vs-menu button[aria-current="true"],.vs-vals button.is-on{background:${acc}!important;border-color:${acc}!important;color:${on}!important}`,
      );
  } else if (themeId === "holey") {
    const v = [];
    if (bg) v.push(`--blue:${bg};--blue-deep:color-mix(in srgb,${bg} 78%,#000)`);
    if (acc) v.push(`--yellow:${acc}`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
    if (text) css.push(`body{color:${text}}`);
  } else if (themeId === "meva") {
    const v = [];
    if (bg) v.push(`--paper:${bg};--card:color-mix(in srgb,${bg},#fff 45%)`);
    if (text) v.push(`--ink:${text}`);
    if (acc) v.push(`--terra:${acc};--terra-d:color-mix(in srgb,${acc} 80%,#000)`);
    if (v.length) css.push(`:root{${v.join(";")}}`);
  }
  return css.join("\n");
}

/* Each theme's own fonts, for the pages outside the theme (products, cart, checkout…). */
const INTER = FONT_BY_ID.inter;
const INSTRUMENT = { stack: '"Instrument Serif", Georgia, serif', google: "Instrument+Serif:ital@0;1" };
const THEME_FONTS = {
  nikey: { head: INTER, body: INTER },
  bustaniya: { head: FONT_BY_ID.cormorant, body: FONT_BY_ID.manrope, weight: 600 },
  vitrine: { head: INTER, body: INTER },
  holey: {
    head: { stack: '"Bagel Fat One", system-ui, sans-serif', google: "Bagel+Fat+One" },
    body: { stack: '"Figtree", system-ui, sans-serif', google: "Figtree:wght@400;500;600;700;800" },
    weight: 400,
  },
  meva: { head: INSTRUMENT, body: FONT_BY_ID.manrope, weight: 400 },
};

/** Google Fonts stylesheet for the chosen fonts, or "" when the design keeps its own. */
export function fontsHref(design) {
  return googleHref([FONT_BY_ID[design?.headingFont], FONT_BY_ID[design?.bodyFont]]);
}
function googleHref(fonts) {
  const families = [...new Set(fonts.map((f) => f?.google).filter(Boolean))];
  return families.length ? `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join("&")}&display=swap` : "";
}

/** Everything a theme page needs: { css, fontHref }. `theme` is an entry of THEMES. */
export function themeDesign(theme, colors, design) {
  const parts = THEME_PARTS[theme.id];
  const c = Object.fromEntries(["background", "text", "accent"].map((k) => [k, isHex(colors?.[k]) ? colors[k] : theme.palette[k]]));
  const head = FONT_BY_ID[design?.headingFont]?.stack;
  const body = FONT_BY_ID[design?.bodyFont]?.stack;
  const radius = SHAPE_BY_ID[design?.buttonShape]?.radius;
  const vars = [
    `--mm-bg:${c.background}`,
    `--mm-ink:${c.text}`,
    `--mm-accent:${c.accent}`,
    `--mm-on-accent:${onColour(c.accent)}`,
    `--mm-head:${head || parts.defaultHead}`,
    `--mm-radius:${radius || "10px"}`,
  ];
  if (head) vars.push(`${parts.head}:${head}`);
  if (body) vars.push(`${parts.body}:${body}`);
  const css = [themeColourCss(theme.id, colors, theme.palette), `:root{${vars.join(";")}}`];
  if (head && parts.headCss) css.push(`${parts.headCss}{font-family:${head}}`);
  if (radius) css.push(`${parts.buttons}{border-radius:${radius}!important}`);
  return { css: css.filter(Boolean).join("\n"), fontHref: fontsHref(design) };
}

/** Fonts and button radius for the storefront pages outside a theme. They follow the theme unless the merchant chose others. */
export function shellDesign(design, themeId) {
  const own = THEME_FONTS[themeId];
  const head = FONT_BY_ID[design?.headingFont] || own?.head;
  const body = FONT_BY_ID[design?.bodyFont] || own?.body;
  return {
    headingFont: head?.stack || "",
    headingWeight: head && head === own?.head ? own.weight || 0 : 0,
    bodyFont: body?.stack || "",
    buttonRadius: SHAPE_BY_ID[design?.buttonShape]?.radius || (own ? "999px" : ""),
    fontHref: googleHref([head, body]),
  };
}
