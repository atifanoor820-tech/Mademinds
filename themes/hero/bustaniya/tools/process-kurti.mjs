// Turns 3 white-background hanger photos (front / side / back) into
// transparent, hook-aligned cut-outs, plus colour variants.
//
// Usage:
//   node bustaniya/tools/process-kurti.mjs <sourceFolder> <slug> [--colors]
//   e.g. node bustaniya/tools/process-kurti.mjs bustaniya/source/kurti-01 firoza --colors
//
// The source folder must contain front.*, side.* and back.* images.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [, , srcDir, slug = 'kurti', flag] = process.argv;
if (!srcDir) { console.error('usage: process-kurti.mjs <sourceFolder> <slug> [--colors]'); process.exit(1); }
const outDir = path.resolve('bustaniya/public/assets/kurti');
fs.mkdirSync(outDir, { recursive: true });

// Colour variants: hue rotation of the base fabric (deg), saturation and
// lightness multipliers, and what happens to the lace trim.
export const VARIANTS = [
  { slug: 'firoza', name: 'Firoza', rot: 0, s: 1, l: 1, lace: 0 },
  { slug: 'gulabi', name: 'Gulabi', rot: 152, s: 0.85, l: 1.02, lace: 40, laceL: 0.62 },
  { slug: 'mustard', name: 'Mustard', rot: -142, s: 1.05, l: 1.0, lace: 30, laceL: 0.7 },
  { slug: 'pista', name: 'Pista', rot: -68, s: 0.62, l: 1.04, lace: 0 },
  { slug: 'lavender', name: 'Lavender', rot: 72, s: 0.55, l: 1.08, lace: -70, laceL: 0.55 },
  { slug: 'aatishi', name: 'Aatishi Coral', rot: -178, s: 0.95, l: 1.0, lace: 160, laceL: 0.5 },
  { slug: 'neela', name: 'Neela', rot: 36, s: 1.0, l: 0.6, lace: 0, laceL: 1.1 },
  { slug: 'zaitoon', name: 'Zaitoon', rot: -112, s: 0.55, l: 0.72, lace: 30, laceL: 0.6 },
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function hsl2rgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

// 1) white background -> transparent (flood fill from the borders)
function cutout(data, w, h) {
  const isBg = (i) => {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return mn > 214 && mx - mn < 28;
  };
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop();
    if (seen[p]) continue;
    if (!isBg(p * 4)) continue;
    seen[p] = 1;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  for (let p = 0; p < w * h; p++) {
    if (seen[p]) { data[p * 4 + 3] = 0; continue; }
    // soften edge pixels that touch the background
    const x = p % w, y = (p / w) | 0;
    let n = 0;
    if (x > 0 && seen[p - 1]) n++;
    if (x < w - 1 && seen[p + 1]) n++;
    if (y > 0 && seen[p - w]) n++;
    if (y < h - 1 && seen[p + w]) n++;
    if (n) {
      const i = p * 4, lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      data[i + 3] = Math.round(255 * clamp(1 - (lum - 170) / 85 * (n / 4) * 1.4, 0.15, 1));
    }
  }
}

// 2) crop so the hook tip is the top edge and sits horizontally centred
function cropBox(data, w, h) {
  const op = (x, y) => data[(y * w + x) * 4 + 3] > 60;
  let top = 0;
  for (let y = 0; y < h; y++) { let c = 0; for (let x = 0; x < w; x++) if (op(x, y)) c++; if (c >= 4) { top = y; break; } }
  let left = w, right = 0, bottom = 0;
  for (let y = top; y < h; y++) for (let x = 0; x < w; x++) if (op(x, y)) { if (x < left) left = x; if (x > right) right = x; bottom = y; }
  let sx = 0, c = 0; // hook centre from first rows
  for (let y = top; y < top + 12; y++) for (let x = 0; x < w; x++) if (op(x, y)) { sx += x; c++; }
  const hookX = c ? sx / c : (left + right) / 2;
  const half = Math.ceil(Math.max(hookX - left, right - hookX)) + 6;
  return { left: Math.round(hookX - half), top, width: half * 2, height: bottom - top + 8 };
}

// 3) recolour fabric, keeping wood hanger + metal hook untouched
function recolor(src, v) {
  const out = Buffer.from(src);
  for (let i = 0; i < out.length; i += 4) {
    if (!out[i + 3]) continue;
    const [h, s, l] = rgb2hsl(out[i], out[i + 1], out[i + 2]);
    if (s < 0.16 || (h > 12 && h < 52)) continue; // grey hook / beige wood
    const isLace = h > 285 && h < 345 && s > 0.3;
    let nh, ns, nl;
    if (isLace) { nh = h + (v.lace || 0); ns = s; nl = l * (v.laceL || 1); }
    else { nh = h + v.rot; ns = s * v.s; nl = l * v.l; }
    const [r, g, b] = hsl2rgb(nh, clamp(ns), clamp(nl));
    out[i] = r; out[i + 1] = g; out[i + 2] = b;
  }
  return out;
}

const pick = (face) => fs.readdirSync(srcDir).find((f) => f.toLowerCase().startsWith(face));
const variants = flag === '--colors' ? VARIANTS : [{ slug, rot: 0, s: 1, l: 1 }];

for (const face of ['front', 'side', 'back']) {
  const file = pick(face);
  if (!file) { console.warn(`missing ${face}`); continue; }
  const { data, info } = await sharp(path.join(srcDir, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  cutout(data, info.width, info.height);
  const box = cropBox(data, info.width, info.height);
  for (const v of variants) {
    const px = v.rot === 0 && !v.lace && v.s === 1 && v.l === 1 ? data : recolor(data, v);
    const name = flag === '--colors' ? `${slug}-${v.slug}-${face}.webp` : `${slug}-${face}.webp`;
    // pad first (sharp always extracts before extending in one pipeline)
    const P = 80;
    const padded = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } })
      .extend({ left: P, right: P, bottom: P, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .raw().toBuffer({ resolveWithObject: true });
    await sharp(padded.data, { raw: { width: padded.info.width, height: padded.info.height, channels: 4 } })
      .extract({ left: box.left + P, top: box.top, width: box.width, height: Math.min(box.height, padded.info.height - box.top) })
      .webp({ quality: 88, alphaQuality: 90 })
      .toFile(path.join(outDir, name));
    console.log('wrote', name, `${box.width}x${box.height}`);
  }
}
