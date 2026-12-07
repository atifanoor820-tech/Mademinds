/**
 * Prepares all boutique studio cutout assets into vitrine/public/assets/.
 * - Copies & optimizes garments (cleaning edges + creating curated boutique colourways while keeping natural oak hangers intact)
 * - Trims transparent shoe cutouts tightly to the sole bottom so shoes sit flush on floating shelves
 * - Cleans vertical chrome display rods above bag handles and creates curated colourways
 * - Synthesizes studio-lit, fabric-textured headwear cutouts (6-panel twill caps, corduroy cap, bucket hats, ribbed wool beanie)
 * - Copies editorial wall posters & corner figure
 * - Writes exact pixel dimensions to vitrine/src/asset-dims.json for accurate 3D aspect ratios
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve('public/assets');
const OUT = path.resolve('vitrine/public/assets');
fs.mkdirSync(OUT, { recursive: true });

const dims = {};
const clamp = (v, a = 0, b = 255) => Math.max(a, Math.min(b, v));

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hsl2rgb(h, s, l) {
  h = (((h % 360) + 360) % 360) / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

async function saveWebp(buf, width, height, name, quality = 88) {
  const outPath = path.join(OUT, name);
  await sharp(buf, { raw: { width, height, channels: 4 } })
    .webp({ quality, alphaQuality: 92 })
    .toFile(outPath);
  dims[name] = [width, height];
}

/**
 * Process a hanging garment: resize to target height ~900px, optionally tint fabric
 * while protecting the wooden hanger & metal hook at top, and blend away any small
 * corner sparkle mark on the lower-right cuff.
 */
async function processGarment(srcFile, outName, tint = null) {
  const img = sharp(path.join(SRC, srcFile)).resize({ height: 900, withoutEnlargement: true }).ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const out = Buffer.from(data);

  // Clean small bottom-right cuff sparkle if present by copying subtle neighborhood luminance
  const sparkX0 = Math.floor(w * 0.87), sparkY0 = Math.floor(h * 0.89);
  for (let y = sparkY0; y < h; y++) {
    for (let x = sparkX0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (out[idx + 3] < 200) continue;
      // Compare with pixel 28px to the left (same cuff material)
      const refIdx = (y * w + Math.max(0, x - 34)) * 4;
      if (out[refIdx + 3] < 200) continue;
      const lum = (out[idx] + out[idx + 1] + out[idx + 2]) / 3;
      const refLum = (out[refIdx] + out[refIdx + 1] + out[refIdx + 2]) / 3;
      if (lum - refLum > 22) {
        out[idx] = out[refIdx];
        out[idx + 1] = out[refIdx + 1];
        out[idx + 2] = out[refIdx + 2];
      }
    }
  }

  if (tint) {
    const hangerCutY = Math.floor(h * 0.195);
    const [th, ts, tlMul, lBias = 0] = tint;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (out[i + 3] < 8) continue;
        const r = out[i], g = out[i + 1], b = out[i + 2];
        const [oh, os, ol] = rgb2hsl(r, g, b);
        // Protect hanger wood & metal hook in top center region
        if (y < hangerCutY && x > w * 0.34 && x < w * 0.66) {
          const isWood = oh >= 5 && oh <= 55 && ol > 0.06;
          const isMetal = os < 0.18 && y < h * 0.14;
          if (isWood || isMetal) continue;
        }
        const nl = Math.max(0.04, Math.min(0.95, ol * tlMul + lBias));
        const ns = Math.max(0, Math.min(0.85, ts));
        const [nr, ng, nb] = hsl2rgb(th, ns, nl);
        out[i] = clamp(Math.round(nr));
        out[i + 1] = clamp(Math.round(ng));
        out[i + 2] = clamp(Math.round(nb));
      }
    }
  }

  // Defringe 1px light matte halo on semi-transparent silhouette edges
  // (erosion + alpha tightening on bright outer border pixels so dark walls show zero white rim)
  const alphaCopy = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) alphaCopy[p] = out[p * 4 + 3];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const a = alphaCopy[p];
      if (a === 0) continue;
      const minN = Math.min(alphaCopy[p - 1], alphaCopy[p + 1], alphaCopy[p - w], alphaCopy[p + w]);
      if (minN < 40) {
        const i = p * 4;
        const lum = (out[i] + out[i + 1] + out[i + 2]) / 3;
        if (a < 230 || lum > 150) {
          // Pull border pixel color from an inward opaque neighbor if available, or fade edge cleanly
          out[i + 3] = a < 160 ? 0 : Math.min(a, 140);
          if (lum > 150 && y > h * 0.14) {
            out[i] = Math.round(out[i] * 0.55);
            out[i + 1] = Math.round(out[i + 1] * 0.55);
            out[i + 2] = Math.round(out[i + 2] * 0.55);
          }
        }
      }
    }
  }

  // Tightly crop transparent horizontal margins while keeping top hook intact
  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pad = 6;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY);
  const cw = Math.min(w - left, maxX - left + 1 + pad);
  const ch = Math.min(h - top, maxY - top + 1 + pad);

  const cropped = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: cw, height: ch })
    .webp({ quality: 88, alphaQuality: 92 })
    .toFile(path.join(OUT, outName));

  dims[outName] = [cropped.width, cropped.height];
}

/**
 * Process a sneaker cutout: removes the soft floating shadow underneath the sole
 * (low-alpha pixels below the solid shoe body), trims tightly, and optionally recolors.
 */
async function processShoe(srcFile, outName, tint = null) {
  const { data, info } = await sharp(path.join(SRC, srcFile))
    .resize({ width: 820, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const out = Buffer.from(data);

  // Strip faint floating drop-shadow (alpha < 130) below the solid shoe silhouette
  // First find lowest solid pixel (alpha >= 190)
  let solidBottom = 0, solidTop = h, solidLeft = w, solidRight = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = out[(y * w + x) * 4 + 3];
      if (a >= 190) {
        if (y > solidBottom) solidBottom = y;
        if (y < solidTop) solidTop = y;
        if (x < solidLeft) solidLeft = x;
        if (x > solidRight) solidRight = x;
      }
    }
  }
  // Zero out floating shadow below solidBottom + 2
  for (let y = Math.min(h, solidBottom + 3); y < h; y++) {
    for (let x = 0; x < w; x++) {
      out[(y * w + x) * 4 + 3] = 0;
    }
  }

  if (tint) {
    const { mode, hShift = 0, sMul = 1, lMul = 1, targetH, targetS, keepLight = true } = tint;
    for (let i = 0; i < out.length; i += 4) {
      if (out[i + 3] < 10) continue;
      const [oh, os, ol] = rgb2hsl(out[i], out[i + 1], out[i + 2]);
      if (mode === 'shift') {
        if (os < 0.08 && keepLight) continue;
        const [nr, ng, nb] = hsl2rgb(oh + hShift, clamp(os * sMul, 0, 1), clamp(ol * lMul, 0.03, 0.96));
        out[i] = Math.round(nr); out[i + 1] = Math.round(ng); out[i + 2] = Math.round(nb);
      } else if (mode === 'upper') {
        // Recolor darker/mid leather panels while keeping crisp white/cream midsole bright
        if (ol > 0.78 && os < 0.14) continue;
        const nl = clamp(ol * lMul, 0.05, 0.92);
        const [nr, ng, nb] = hsl2rgb(targetH, targetS, nl);
        out[i] = Math.round(nr); out[i + 1] = Math.round(ng); out[i + 2] = Math.round(nb);
      }
    }
  }

  const left = Math.max(0, solidLeft - 8);
  const top = Math.max(0, solidTop - 8);
  const cw = Math.min(w - left, solidRight - left + 16);
  const ch = Math.min(h - top, solidBottom - top + 10);

  const res = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: cw, height: ch })
    .webp({ quality: 88, alphaQuality: 92 })
    .toFile(path.join(OUT, outName));

  dims[outName] = [res.width, res.height];
}

/**
 * Process a bag cutout: cleanly removes the vertical silver suspension rod at the top
 * center so the bag sits cleanly on a floating shelf, and optionally tints leather.
 */
async function processBag(srcFile, outName, rodCutFrac, tint = null) {
  const { data, info } = await sharp(path.join(SRC, srcFile))
    .resize({ height: 880, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const out = Buffer.from(data);

  // Erase only the vertical chrome rod (low saturation metallic pixels) above handle apex
  const rodY = Math.floor(h * rodCutFrac);
  const cx = Math.floor(w * 0.5);
  const rodHalf = Math.floor(w * 0.055);
  for (let y = 0; y < rodY; y++) {
    for (let x = cx - rodHalf; x <= cx + rodHalf; x++) {
      if (x < 0 || x >= w) continue;
      const idx = (y * w + x) * 4;
      if (out[idx + 3] < 5) continue;
      const [, os] = rgb2hsl(out[idx], out[idx + 1], out[idx + 2]);
      if (y < rodY * 0.86 || (os < 0.34 && Math.abs(x - cx) < w * 0.03)) out[idx + 3] = 0;
    }
  }

  if (tint) {
    const [th, ts, tlMul, lBias = 0] = tint;
    for (let i = 0; i < out.length; i += 4) {
      if (out[i + 3] < 10) continue;
      const [oh, os, ol] = rgb2hsl(out[i], out[i + 1], out[i + 2]);
      // Keep brass hardware / white stitching bright
      if (ol > 0.86 && os < 0.25) continue;
      if (oh >= 36 && oh <= 58 && os > 0.45 && ol > 0.45) continue;
      const nl = Math.max(0.05, Math.min(0.93, ol * tlMul + lBias));
      const [nr, ng, nb] = hsl2rgb(th, ts, nl);
      out[i] = clamp(Math.round(nr));
      out[i + 1] = clamp(Math.round(ng));
      out[i + 2] = clamp(Math.round(nb));
    }
  }

  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const left = Math.max(0, minX - 8);
  const top = Math.max(0, minY - 6);
  const cw = Math.min(w - left, maxX - left + 16);
  const ch = Math.min(h - top, maxY - top + 12);

  const res = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: cw, height: ch })
    .webp({ quality: 88, alphaQuality: 92 })
    .toFile(path.join(OUT, outName));

  dims[outName] = [res.width, res.height];
}

/**
 * Synthesize studio-lit headwear cutouts (6-panel cap, corduroy cap, bucket hat, ribbed wool beanie)
 * with realistic fabric weave grain, stitched seams, eyelets, curved visor depth, and soft studio lighting.
 */
async function buildHeadwear({ outName, style, baseHex, hiHex, midHex, darkHex, underHex, stitchHex, weave }) {
  const W = 560, H = 440;
  let svg = '';

  if (style === 'cap') {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 560 440">
      <defs>
        <radialGradient id="crownG" cx="38%" cy="28%" r="72%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="52%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${darkHex}"/>
        </radialGradient>
        <linearGradient id="frontPanelG" x1="15%" y1="10%" x2="85%" y2="95%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="55%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${midHex}"/>
        </linearGradient>
        <linearGradient id="brimTopG" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="48%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${darkHex}"/>
        </linearGradient>
        <linearGradient id="brimUnderG" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${underHex}"/>
          <stop offset="100%" stop-color="#0d0c0b"/>
        </linearGradient>
        <radialGradient id="aoCrown" cx="50%" cy="95%" r="55%">
          <stop offset="0%" stop-color="rgba(0,0,0,0.38)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
        <filter id="soft" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2"/>
        </filter>
      </defs>
      <!-- Subtle underside brim depth -->
      <path d="M 68 296 C 120 356, 250 374, 344 352 C 378 344, 412 325, 424 304 C 350 330, 178 334, 68 296 Z" fill="url(#brimUnderG)"/>
      <!-- Back/right crown dome -->
      <path d="M 164 252 C 150 132, 224 68, 322 72 C 422 76, 488 148, 482 266 C 478 298, 434 316, 372 316 L 176 290 Z" fill="url(#crownG)"/>
      <!-- Subtle crown shadow crease -->
      <path d="M 164 252 C 150 132, 224 68, 322 72 C 422 76, 488 148, 482 266 C 478 298, 434 316, 372 316 L 176 290 Z" fill="url(#aoCrown)"/>
      <!-- Front structured panels highlight -->
      <path d="M 166 258 C 164 148, 222 80, 312 73 C 282 130, 276 212, 286 286 L 170 278 Z" fill="url(#frontPanelG)" opacity="0.62"/>
      <!-- Panel seam lines -->
      <path d="M 314 74 C 266 128, 252 204, 256 282" fill="none" stroke="${darkHex}" stroke-width="2.4" opacity="0.55"/>
      <path d="M 316 74 C 269 128, 255 204, 259 282" fill="none" stroke="${stitchHex}" stroke-width="1" stroke-dasharray="3 3" opacity="0.48"/>
      <path d="M 326 74 C 376 126, 404 202, 404 304" fill="none" stroke="${darkHex}" stroke-width="2.2" opacity="0.48"/>
      <path d="M 324 74 C 373 126, 401 202, 401 304" fill="none" stroke="${stitchHex}" stroke-width="1" stroke-dasharray="3 3" opacity="0.42"/>
      <path d="M 320 74 C 414 114, 464 186, 468 278" fill="none" stroke="${darkHex}" stroke-width="1.8" opacity="0.35"/>
      <!-- Embroidered eyelets -->
      <g opacity="0.72">
        <ellipse cx="222" cy="154" rx="5.5" ry="6.5" fill="${darkHex}" stroke="${stitchHex}" stroke-width="1.5"/>
        <ellipse cx="322" cy="140" rx="6" ry="6.5" fill="${darkHex}" stroke="${stitchHex}" stroke-width="1.5"/>
        <ellipse cx="418" cy="166" rx="5" ry="6" fill="${darkHex}" stroke="${stitchHex}" stroke-width="1.4"/>
      </g>
      <!-- Top covered button -->
      <ellipse cx="320" cy="72" rx="15" ry="7.5" fill="${darkHex}"/>
      <ellipse cx="319" cy="70" rx="13.5" ry="6" fill="${hiHex}" opacity="0.9"/>
      <!-- Subtle brass back buckle peek on right -->
      <rect x="466" y="256" width="16" height="22" rx="4" fill="#b8955a" opacity="0.82"/>
      <rect x="470" y="260" width="8" height="14" rx="2" fill="${darkHex}" opacity="0.7"/>
      <!-- Cast shadow of crown onto brim -->
      <path d="M 152 264 C 212 292, 304 304, 386 294 C 370 314, 240 316, 156 286 Z" fill="rgba(0,0,0,0.28)" filter="url(#soft)"/>
      <!-- Curved visor brim -->
      <path d="M 164 252 C 110 258, 60 278, 66 297 C 74 322, 166 346, 272 342 C 344 339, 404 322, 424 302 C 350 312, 232 296, 164 252 Z" fill="url(#brimTopG)"/>
      <!-- Visor rim highlight -->
      <path d="M 70 296 C 114 326, 246 348, 418 304" fill="none" stroke="${hiHex}" stroke-width="2.4" opacity="0.45"/>
      <!-- Visor concentric top-stitching rows -->
      <path d="M 94 287 C 148 318, 258 332, 392 302" fill="none" stroke="${stitchHex}" stroke-width="1.1" stroke-dasharray="3.5 3.5" opacity="0.42"/>
      <path d="M 116 278 C 166 306, 266 318, 376 296" fill="none" stroke="${stitchHex}" stroke-width="1.1" stroke-dasharray="3.5 3.5" opacity="0.36"/>
      <path d="M 138 269 C 186 295, 274 306, 362 290" fill="none" stroke="${stitchHex}" stroke-width="1.1" stroke-dasharray="3.5 3.5" opacity="0.3"/>
      <!-- Crown-to-brim sweatband edge -->
      <path d="M 164 254 C 232 292, 358 308, 476 274" fill="none" stroke="${darkHex}" stroke-width="3" opacity="0.55"/>
    </svg>`;
  } else if (style === 'bucket') {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 560 440">
      <defs>
        <linearGradient id="bCrown" x1="15%" y1="15%" x2="88%" y2="85%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="48%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${darkHex}"/>
        </linearGradient>
        <linearGradient id="bTop" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="100%" stop-color="${midHex}"/>
        </linearGradient>
        <linearGradient id="bBrim" x1="10%" y1="10%" x2="90%" y2="90%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="52%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${darkHex}"/>
        </linearGradient>
        <linearGradient id="bUnder" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#090909"/>
          <stop offset="50%" stop-color="${underHex}"/>
          <stop offset="100%" stop-color="#090909"/>
        </linearGradient>
      </defs>
      <!-- Underside cavity -->
      <ellipse cx="280" cy="316" rx="188" ry="48" fill="url(#bUnder)"/>
      <!-- Sloped bucket brim -->
      <path d="M 142 230 C 102 262, 74 294, 72 318 C 122 360, 224 374, 280 374 C 336 374, 438 360, 488 318 C 486 294, 458 262, 418 230 C 378 262, 182 262, 142 230 Z" fill="url(#bBrim)"/>
      <!-- Bucket crown cylinder -->
      <path d="M 164 104 L 142 234 C 192 266, 368 266, 418 234 L 396 104 Z" fill="url(#bCrown)"/>
      <!-- Crown flat oval top -->
      <ellipse cx="280" cy="104" rx="116" ry="26" fill="url(#bTop)"/>
      <ellipse cx="280" cy="104" rx="112" ry="23" fill="none" stroke="${stitchHex}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.45"/>
      <!-- Subtle vertical nylon crease folds -->
      <path d="M 218 124 C 214 166, 208 206, 204 246" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6"/>
      <path d="M 352 124 C 356 168, 362 208, 366 244" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="7"/>
      <!-- Crown base seam & shadow -->
      <path d="M 142 234 C 194 268, 366 268, 418 234" fill="none" stroke="${darkHex}" stroke-width="4" opacity="0.65"/>
      <!-- Brim multi-row stitching -->
      <path d="M 118 268 C 176 306, 384 306, 442 268" fill="none" stroke="${stitchHex}" stroke-width="1.1" stroke-dasharray="3.5 3.5" opacity="0.4"/>
      <path d="M 98 292 C 166 334, 394 334, 462 292" fill="none" stroke="${stitchHex}" stroke-width="1.1" stroke-dasharray="3.5 3.5" opacity="0.38"/>
      <path d="M 80 314 C 156 358, 404 358, 480 314" fill="none" stroke="${stitchHex}" stroke-width="1.2" stroke-dasharray="3.5 3.5" opacity="0.42"/>
      <!-- Metal side eyelets -->
      <circle cx="196" cy="182" r="5" fill="${darkHex}" stroke="${stitchHex}" stroke-width="1.5" opacity="0.65"/>
      <circle cx="218" cy="186" r="5" fill="${darkHex}" stroke="${stitchHex}" stroke-width="1.5" opacity="0.65"/>
    </svg>`;
  } else {
    // Ribbed wool cuffed beanie
    const ribs = [];
    for (let x = 122; x <= 438; x += 14) {
      const t = (x - 280) / 160;
      const topY = 74 + t * t * 66;
      ribs.push(`<path d="M ${x} ${topY.toFixed(1)} Q ${(x + t * 14).toFixed(1)} 210 ${x} 354" fill="none" stroke="${darkHex}" stroke-width="4.2" opacity="0.32"/>`);
      ribs.push(`<path d="M ${(x + 4).toFixed(1)} ${topY.toFixed(1)} Q ${(x + 4 + t * 14).toFixed(1)} 210 ${(x + 4).toFixed(1)} 354" fill="none" stroke="${hiHex}" stroke-width="2.2" opacity="0.48"/>`);
    }
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 560 440">
      <defs>
        <radialGradient id="beanieCrown" cx="38%" cy="26%" r="72%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="56%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${darkHex}"/>
        </radialGradient>
        <linearGradient id="cuffG" x1="15%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stop-color="${hiHex}"/>
          <stop offset="50%" stop-color="${baseHex}"/>
          <stop offset="100%" stop-color="${darkHex}"/>
        </linearGradient>
        <clipPath id="bClip">
          <path d="M 128 242 C 122 126, 184 64, 280 64 C 376 64, 438 126, 432 242 L 444 338 C 444 366, 366 378, 280 378 C 194 378, 116 366, 116 338 Z"/>
        </clipPath>
      </defs>
      <g clip-path="url(#bClip)">
        <!-- Upper ribbed dome (overlaps smoothly under cuff) -->
        <path d="M 122 270 C 122 126, 184 64, 280 64 C 376 64, 438 126, 438 270 Z" fill="url(#beanieCrown)"/>
        <!-- Folded cuff -->
        <path d="M 122 238 C 192 258, 368 258, 438 238 L 444 340 C 444 368, 366 378, 280 378 C 194 378, 116 368, 116 340 Z" fill="url(#cuffG)"/>
        ${ribs.join('\n')}
        <!-- Fold shadow above cuff -->
        <path d="M 122 238 C 192 258, 368 258, 438 238" fill="none" stroke="${darkHex}" stroke-width="6" opacity="0.45"/>
        <path d="M 122 244 C 192 264, 368 264, 438 244" fill="none" stroke="${hiHex}" stroke-width="2.5" opacity="0.5"/>
        <!-- Subtle woven studio tab on cuff -->
        <rect x="330" y="290" width="38" height="20" rx="2" fill="${darkHex}" opacity="0.55"/>
        <rect x="333" y="293" width="32" height="14" rx="1" fill="${hiHex}" opacity="0.25"/>
      </g>
    </svg>`;
  }

  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const out = Buffer.from(data);

  // Add realistic micro-fabric weave texture inside opaque pixels
  let seed = outName.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 17);
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (out[i + 3] < 20) continue;
      let grain = (rand() - 0.5) * 11;
      if (weave === 'twill') {
        grain += (((x + y) % 4) === 0 ? 5 : -2.5);
      } else if (weave === 'corduroy') {
        grain += Math.sin(x * 0.9) * 10;
      } else if (weave === 'wool') {
        grain += (rand() - 0.5) * 18 + Math.sin(y * 1.1) * 4;
      } else if (weave === 'nylon') {
        grain += (((x ^ y) & 3) === 0 ? 3 : -1.5);
      }
      out[i] = clamp(Math.round(out[i] + grain));
      out[i + 1] = clamp(Math.round(out[i + 1] + grain));
      out[i + 2] = clamp(Math.round(out[i + 2] + grain));
    }
  }

  // Tightly crop transparent padding
  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const left = Math.max(0, minX - 6);
  const top = Math.max(0, minY - 6);
  const cw = Math.min(w - left, maxX - left + 12);
  const ch = Math.min(h - top, maxY - top + 12);

  const res = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: cw, height: ch })
    .webp({ quality: 90, alphaQuality: 92 })
    .toFile(path.join(OUT, outName));

  dims[outName] = [res.width, res.height];
}

async function copyImage(srcFile, outName, maxW = 1000) {
  const res = await sharp(path.join(SRC, srcFile))
    .resize({ width: maxW, withoutEnlargement: true })
    .webp({ quality: 88, alphaQuality: 92 })
    .toFile(path.join(OUT, outName));
  dims[outName] = [res.width, res.height];
}

console.log('Building Vitrine boutique assets...');

// 1. Garments (14 pieces on the brass clothing rail + live color-swap cutouts)
await Promise.all([
  processGarment('2610071517017451.webp', 'g1-forest.webp'),
  processGarment('2610071517292954.webp', 'g2-bone-crew.webp'),
  processGarment('2610071514560224.webp', 'g3-navy-blazer.webp'),
  processGarment('2610071101472773.webp', 'g4-charcoal-hoodie.webp'),
  processGarment('2610071514388245.webp', 'g5-ash-hoodie.webp'),
  processGarment('2610071515554298.webp', 'g6-black-tee.webp'),
  // Curated boutique colourways preserving oak hanger + natural fabric folds
  processGarment('2610071517017451.webp', 'g7-burgundy-hoodie.webp', [348, 0.44, 0.92, 0.0]),
  processGarment('2610071514560224.webp', 'g8-camel-blazer.webp', [33, 0.38, 2.45, 0.14]),
  processGarment('2610071517292954.webp', 'g9-sage-crew.webp', [128, 0.16, 0.86, -0.02]),
  processGarment('2610071517017451.webp', 'g10-navy-hoodie.webp', [218, 0.36, 0.86, 0.0]),
  processGarment('2610071517292954.webp', 'g11-espresso-crew.webp', [26, 0.28, 0.42, -0.04]),
  processGarment('2610071515554298.webp', 'g12-olive-tee.webp', [84, 0.22, 1.55, 0.07]),
  processGarment('2610071514388245.webp', 'g13-bone-hoodie.webp', [38, 0.18, 1.32, 0.08]),
  processGarment('2610071514560224.webp', 'g14-forest-blazer.webp', [148, 0.30, 1.35, 0.04]),
]);

// 2. Shoes (12 pieces on the right floating shoe wall)
await Promise.all([
  processShoe('1_a7f51336-93eb-4078-b6c2-e14b721eaad0.webp', 'shoe-1.webp'),
  processShoe('2_a571db77-d4b0-4689-8bd8-434c8e97bc65.webp', 'shoe-2.webp'),
  processShoe('3_601e6b64-4e5b-4031-98cc-f63701e92f66.webp', 'shoe-3.webp'),
  processShoe('4_7cbe61bc-b2b9-4f84-a58f-b9704d1996da.webp', 'shoe-4.webp'),
  processShoe('7_5273163c-5745-4e20-b9ad-09e0bbaa9ecd.webp', 'shoe-5.webp'),
  processShoe('8_63fc2d79-acc2-4d8d-98c0-416f1c055cff.webp', 'shoe-6.webp'),
  processShoe('9_427d191d-5859-4a5e-9cfc-f4283fa83ea3.webp', 'shoe-7.webp'),
  // Curated boutique colorway editions
  processShoe('9_427d191d-5859-4a5e-9cfc-f4283fa83ea3.webp', 'shoe-8.webp', { mode: 'shift', hShift: -82, sMul: 0.72, lMul: 0.85 }),
  processShoe('1_a7f51336-93eb-4078-b6c2-e14b721eaad0.webp', 'shoe-9.webp', { mode: 'shift', hShift: 28, sMul: 0.75, lMul: 1.0 }),
  processShoe('2_a571db77-d4b0-4689-8bd8-434c8e97bc65.webp', 'shoe-10.webp', { mode: 'upper', targetH: 96, targetS: 0.22, lMul: 0.92 }),
  processShoe('8_63fc2d79-acc2-4d8d-98c0-416f1c055cff.webp', 'shoe-11.webp', { mode: 'upper', targetH: 28, targetS: 0.34, lMul: 1.08 }),
  processShoe('3_601e6b64-4e5b-4031-98cc-f63701e92f66.webp', 'shoe-12.webp', { mode: 'upper', targetH: 348, targetS: 0.36, lMul: 0.95 }),
]);

// 3. Bags (6 luxury bags on the front floating wall — top chrome display rod removed)
await Promise.all([
  processBag('Untitled_design_-_20.webp', 'bag-1.webp', 0.305),
  processBag('Untitled_design_-_22.webp', 'bag-2.webp', 0.14),
  processBag('Untitled_design_-_14.webp', 'bag-3.webp', 0.165),
  processBag('Untitled_design_-_17.webp', 'bag-4.webp', 0.18),
  processBag('Untitled_design_-_20.webp', 'bag-5.webp', 0.305, [38, 0.24, 1.82, 0.18]),
  processBag('Untitled_design_-_14.webp', 'bag-6.webp', 0.165, [220, 0.08, 0.42, -0.02]),
]);

// 4. Caps & Headwear (9 studio-lit, fabric-textured cutouts on the left backlit birch pegboard)
await Promise.all([
  buildHeadwear({ outName: 'cap-1.webp', style: 'cap', baseHex: '#243248', hiHex: '#3c4f6e', midHex: '#1d293b', darkHex: '#131b28', underHex: '#161e2b', stitchHex: '#92a4bf', weave: 'twill' }),
  buildHeadwear({ outName: 'cap-2.webp', style: 'cap', baseHex: '#9b352c', hiHex: '#c24d42', midHex: '#822a22', darkHex: '#591a15', underHex: '#461511', stitchHex: '#e6a89e', weave: 'twill' }),
  buildHeadwear({ outName: 'cap-3.webp', style: 'cap', baseHex: '#dfd6c5', hiHex: '#f4eee2', midHex: '#cfc4b0', darkHex: '#a39782', underHex: '#7d7261', stitchHex: '#ffffff', weave: 'twill' }),
  buildHeadwear({ outName: 'cap-4.webp', style: 'cap', baseHex: '#274234', hiHex: '#3b614d', midHex: '#1e3529', darkHex: '#12221a', underHex: '#101d16', stitchHex: '#8eb39e', weave: 'twill' }),
  buildHeadwear({ outName: 'cap-5.webp', style: 'bucket', baseHex: '#252423', hiHex: '#42403d', midHex: '#1d1c1b', darkHex: '#111010', underHex: '#0d0c0c', stitchHex: '#7a7672', weave: 'nylon' }),
  buildHeadwear({ outName: 'cap-6.webp', style: 'cap', baseHex: '#b88c5d', hiHex: '#d9ae7e', midHex: '#9e7448', darkHex: '#704f2c', underHex: '#593d20', stitchHex: '#ebd1b0', weave: 'corduroy' }),
  buildHeadwear({ outName: 'cap-7.webp', style: 'beanie', baseHex: '#e4dac8', hiHex: '#f7f1e5', midHex: '#d1c5b0', darkHex: '#9c8f79', underHex: '#857865', stitchHex: '#fffcf5', weave: 'wool' }),
  buildHeadwear({ outName: 'cap-8.webp', style: 'cap', baseHex: '#6c859e', hiHex: '#91abc4', midHex: '#576f87', darkHex: '#3c4f63', underHex: '#2d3b4a', stitchHex: '#d1dfed', weave: 'twill' }),
  buildHeadwear({ outName: 'cap-9.webp', style: 'cap', baseHex: '#5e2330', hiHex: '#823747', midHex: '#4b1a25', darkHex: '#300f16', underHex: '#240b11', stitchHex: '#c78996', weave: 'wool' }),
]);

// 5. Corner figure & 4 framed editorial posters
await Promise.all([
  copyImage('1.webp', 'mannequin.webp', 800),
  copyImage('IMG_8813.webp', 'poster-1.webp', 800),
  copyImage('ChatGPT_Image_Oct_29_2026_03_11_28_PM.webp', 'poster-2.webp', 800),
  copyImage('ChatGPT_Image_Oct_29_2026_03_13_49_PM.webp', 'poster-3.webp', 800),
  copyImage('ce96bd170625469.6461ae0c8fa2c.webp', 'poster-4.webp', 900),
]);

fs.mkdirSync(path.resolve('vitrine/src'), { recursive: true });
fs.writeFileSync(path.resolve('vitrine/src/asset-dims.json'), JSON.stringify(dims, null, 2));
console.log(`Done! Generated ${Object.keys(dims).length} boutique assets in vitrine/public/assets/.`);
