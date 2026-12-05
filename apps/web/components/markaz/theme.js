/* Site theme engine: one brand colour → every tint the page uses. */

export const PALETTE = [
  { key: "terracotta", hex: "#C8582A" },
  { key: "crimson", hex: "#C0392B" },
  { key: "rose", hex: "#D63F6C" },
  { key: "magenta", hex: "#B83280" },
  { key: "plum", hex: "#7B3FA0" },
  { key: "indigo", hex: "#4F46E5" },
  { key: "royal", hex: "#2563EB" },
  { key: "ocean", hex: "#0E7490" },
  { key: "teal", hex: "#0F9488" },
  { key: "emerald", hex: "#16A34A" },
  { key: "olive", hex: "#6B7A2A" },
  { key: "mustard", hex: "#C58A0B" },
  { key: "amber", hex: "#D97706" },
  { key: "cocoa", hex: "#7C4A2D" },
  { key: "charcoal", hex: "#374151" },
];

export const DEFAULT_THEME = "terracotta";
export const THEME_KEY = "mm-theme";

const toRgb = (hex) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
/* t = share of `b` in the mix */
const mix = (a, b, t) => {
  const A = toRgb(a);
  const B = toRgb(b);
  return toHex(A.map((v, i) => v * (1 - t) + B[i] * t));
};

export function themeVars(hex) {
  const peach = mix(hex, "#ffffff", 0.8);
  const peach2 = mix(hex, "#ffffff", 0.45);
  return {
    "--brand": hex,
    "--brand-rgb": toRgb(hex).join(" "),
    "--brand-dark": mix(hex, "#000000", 0.18),
    "--peach": peach,
    "--peach-rgb": toRgb(peach).join(" "),
    "--peach-2": peach2,
    "--peach-2-rgb": toRgb(peach2).join(" "),
    "--tint": mix(hex, "#faf5ec", 0.87),
    "--wash-1": mix(hex, "#ffffff", 0.95),
    "--wash-2": mix(hex, "#ffffff", 0.85),
    "--stage": mix(hex, "#faf5ec", 0.86),
  };
}

export function applyTheme(key) {
  const entry = PALETTE.find((p) => p.key === key) || PALETTE[0];
  const vars = themeVars(entry.hex);
  const root = document.documentElement;
  if (entry.key === DEFAULT_THEME) {
    Object.keys(vars).forEach((k) => root.style.removeProperty(k));
  } else {
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  }
  try {
    if (entry.key === DEFAULT_THEME) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, JSON.stringify({ key: entry.key, vars }));
  } catch {}
  // also kept in a first-party cookie (1 year) so the server can read the choice later
  document.cookie = `${THEME_KEY}=${entry.key}; path=/; max-age=31536000; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent("mm-theme-change", { detail: entry.key }));
  return entry.key;
}

export function savedTheme() {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw ? JSON.parse(raw).key : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}
