/*
 * Draws the stand-in grass for the home page into public/home: hills_still.webp, hills_wind.mp4, card_hill.webp and
 * card_grass.webp. Everything sits on flat #0047FF, which the page removes (see components/home/grass.js).
 * To use other pictures, put them in public/home and change ASSETS in components/home/homeContent.js.
 *
 *   node scripts/render-home-grass.mjs            (needs ffmpeg for the clip)
 *   node scripts/render-home-grass.mjs --stills   (pictures only)
 */
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "home");
const BLUE = "#0047FF";
const ORANGE = ["#C4511F", "#D2622E", "#B24617"];
const PEACH = ["#F4D9CA", "#EFC9B4", "#FAE6DB"];

function random(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const n = (v) => v.toFixed(1);

// Sage from hollow (0) to sunlit ridge (1).
const RAMP = [[96, 112, 92], [126, 143, 120], [153, 170, 146], [176, 191, 168], [202, 213, 193]];
function sage(level) {
  const p = clamp(level) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(p));
  return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * (p - i))).join(",")})`;
}

/** Slow light and shade across a hill. */
const patch = (x, y, k) => 0.5 + 0.25 * Math.sin(x * 0.006 + y * 0.011 + k) + 0.25 * Math.sin(x * 0.0023 - y * 0.02 + k * 2.1);

function blades(hill, W, H) {
  const rnd = random(hill.seed);
  const rows = [];
  for (let depth = 0; ; depth += hill.step) {
    const row = [];
    let visible = false;
    for (let x = -30; x < W + 30; x += hill.gap) {
      const bx = x + (rnd() - 0.5) * hill.gap * 2;
      const by = hill.ridge(bx) + depth + (rnd() - 0.5) * hill.step;
      const seedA = rnd();
      const seedB = rnd();
      const flower = rnd();
      if (by > H + 40) continue;
      visible = true;
      const light = hill.light * (1 - 0.62 * smooth(0, hill.fall, depth)) + 0.24 * (patch(bx, by, hill.seed) - 0.5) + (seedA - 0.5) * 0.34;
      const len = hill.len * (0.65 + seedB * 0.7) * (1 + depth / 900);
      const chance = hill.flowers * (0.07 + 0.93 * (1 - smooth(0, hill.flowerFall, depth))) * (0.35 + 1.3 * patch(bx * 2.2, by, 4));
      row.push({ bx, by, len, light, phase: seedA * 6.283, bloom: flower < chance ? (seedB > 0.42 ? 1 : 2) : 0, seed: seedB });
    }
    rows.push(row);
    if (!visible) break;
  }
  return rows;
}

/** -1 = leaning left, 1 = leaning right. The gust front crosses the frame from left to right as t goes 0..1. */
function lean(x, W, t, phase) {
  const front = t * 1.62 - 0.31;
  const passed = smooth(-0.3, 0.3, front - x / W);
  const inGust = Math.exp(-((front - x / W) ** 2) / 0.03) * Math.sin(Math.PI * clamp(t));
  return -1 + 2 * passed + inGust * 0.3 * Math.sin(phase + t * 26) + 0.12 * Math.sin(phase * 3);
}

function hillsSvg(hills, W, H, t) {
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${BLUE}"/>`];
  for (const hill of hills) {
    let d = `M0 ${H}`;
    for (let x = 0; x <= W + 28; x += 14) d += `L${x} ${n(hill.ridge(x) + 4)}`;
    out.push(`<path d="${d}L${W + 28} ${H}Z" fill="${sage(hill.light * 0.45)}"/>`);
    for (const row of hill.rows) {
      const buckets = new Map();
      let blooms = "";
      for (const b of row) {
        const l = lean(b.bx, W, t, b.phase);
        const tall = b.bloom ? 1.5 : 1;
        const dx = l * b.len * 0.72 * tall;
        const top = b.by - b.len * tall * (1 - 0.18 * Math.abs(l));
        const w = hill.width * (0.7 + b.seed * 0.6);
        const key = Math.round(clamp(b.light) * 14);
        const mx = b.bx + dx * 0.28;
        const my = b.by - (b.by - top) * 0.62;
        buckets.set(key, `${buckets.get(key) || ""}M${n(b.bx - w)} ${n(b.by + 5)}Q${n(mx - w)} ${n(my)} ${n(b.bx + dx)} ${n(top)}Q${n(mx + w)} ${n(my)} ${n(b.bx + w)} ${n(b.by + 5)}Z`);
        if (b.bloom) {
          const set = b.bloom === 1 ? ORANGE : PEACH;
          const r = hill.bloom * (0.6 + b.seed * 0.6);
          // A soft spike of buds that follows the bend of its stem.
          for (let i = 6; i >= 0; i -= 1) {
            const u = 1 - i * 0.085;
            const px = (1 - u) ** 2 * b.bx + 2 * u * (1 - u) * mx + u * u * (b.bx + dx);
            const py = (1 - u) ** 2 * b.by + 2 * u * (1 - u) * my + u * u * top;
            const fat = r * (0.45 + 0.75 * Math.sin((Math.PI * (i + 1)) / 8));
            blooms += `<circle cx="${n(px + Math.sin(b.phase + i * 2.4) * fat * 0.5)}" cy="${n(py)}" r="${n(fat)}" fill="${set[(i + (b.seed * 9 | 0)) % 3]}"/>`;
          }
        }
      }
      for (const [key, path_] of buckets) out.push(`<path d="${path_}" fill="${sage(key / 14)}"/>`);
      out.push(blooms);
    }
  }
  out.push("</svg>");
  return Buffer.from(out.join(""));
}

function feathersSvg(W, H) {
  const rnd = random(77);
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${BLUE}"/>`];
  const COUNT = 1500;
  for (let i = 0; i < COUNT; i += 1) {
    const k = i / COUNT; // back to front
    const x = -500 + rnd() * (W + 620);
    const y = H + 30;
    const len = (560 - 330 * k) * (0.6 + rnd() * 0.65) * (0.72 + 0.4 * smooth(-200, W, x));
    const reach = len * (0.62 + rnd() * 0.42);
    const tx = x + reach;
    const ty = y - len;
    const cx = x + reach * 0.22;
    const cy = y - len * 0.72;
    const w = 2 + rnd() * 3.4;
    out.push(`<path d="M${n(x - w)} ${y}Q${n(cx - w)} ${n(cy)} ${n(tx)} ${n(ty)}Q${n(cx + w)} ${n(cy)} ${n(x + w)} ${y}Z" fill="${sage(0.2 + 0.55 * k * rnd() + 0.35 * rnd())}"/>`);
    if (rnd() < 0.2) {
      const set = rnd() < 0.55 ? ORANGE : PEACH;
      const hairs = 120;
      const plume = 70 + rnd() * 60;
      const strokes = ["", "", ""];
      for (let h = 0; h < hairs; h += 1) {
        const u = 1 - (h / hairs) * (plume / len) * 1.25;
        const px = (1 - u) ** 2 * x + 2 * u * (1 - u) * cx + u * u * tx;
        const py = (1 - u) ** 2 * y + 2 * u * (1 - u) * cy + u * u * ty;
        const side = h % 2 ? 1 : -1;
        const a = Math.atan2(2 * (1 - u) * (cy - y) + 2 * u * (ty - cy), 2 * (1 - u) * (cx - x) + 2 * u * (tx - cx)) + side * (0.15 + rnd() * 0.5);
        const l = (8 + rnd() * 20) * Math.sin(Math.PI * clamp(0.16 + (h / hairs) * 0.8));
        strokes[h % 3] += `M${n(px)} ${n(py)}q${n(Math.cos(a) * l * 0.6)} ${n(Math.sin(a) * l * 0.6)} ${n(Math.cos(a) * l)} ${n(Math.sin(a) * l + 2)}`;
      }
      strokes.forEach((d, s) => out.push(`<path d="${d}" stroke="${set[s]}" stroke-width="1.7" stroke-linecap="round" fill="none"/>`));
    }
  }
  out.push("</svg>");
  return Buffer.from(out.join(""));
}

const W = 2206;
const H = 946;
const HERO = [
  { seed: 11, light: 0.74, ridge: (x) => 520 - 125 * Math.exp(-(((x - 430) / 620) ** 2)) - 40 * Math.exp(-(((x - 1900) / 500) ** 2)), gap: 3.4, step: 9, len: 25, width: 1.3, fall: 190, flowers: 0.12, flowerFall: 24, bloom: 1.9 },
  { seed: 23, light: 0.84, ridge: (x) => 690 - 215 * Math.exp(-(((x - 1720) / 640) ** 2)), gap: 3.7, step: 10, len: 30, width: 1.5, fall: 240, flowers: 0.15, flowerFall: 32, bloom: 2.3 },
  { seed: 37, light: 0.95, ridge: (x) => 800 - 190 * Math.exp(-(((x - 820) / 760) ** 2)) - 20 * Math.sin(x / 260), gap: 4.2, step: 11, len: 38, width: 1.9, fall: 330, flowers: 0.2, flowerFall: 90, bloom: 2.9 },
].map((hill) => ({ ...hill, rows: blades(hill, W, H) }));

await mkdir(OUT, { recursive: true });
const webp = (svg, file, width) => sharp(svg).resize({ width }).webp({ quality: 84, smartSubsample: true, effort: 6 }).toFile(path.join(OUT, file));

await webp(hillsSvg(HERO, W, H, 0), "hills_still.webp", 1600);
const cardHill = { seed: 51, light: 0.92, ridge: (x) => 560 - 210 * Math.exp(-(((x - 920) / 760) ** 2)), gap: 4.2, step: 11, len: 38, width: 1.9, fall: 380, flowers: 0.24, flowerFall: 34, bloom: 3 };
cardHill.rows = blades(cardHill, 2100, 900);
await webp(hillsSvg([cardHill], 2100, 900, 0.62), "card_hill.webp", 1500);
await webp(feathersSvg(2100, 900), "card_grass.webp", 1500);
console.log("stills done");

if (!process.argv.includes("--stills")) {
  const FRAMES = 120;
  const dir = await mkdtemp(path.join(os.tmpdir(), "home-grass-"));
  let next = 0;
  const work = async () => {
    while (next < FRAMES) {
      const i = next++;
      // A held first and last moment, so the clip starts exactly on the still.
      await sharp(hillsSvg(HERO, W, H, smooth(0, 1, i / (FRAMES - 1)))).resize(1440, 618).png({ compressionLevel: 1 }).toFile(path.join(dir, `${String(i).padStart(3, "0")}.png`));
    }
  };
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 2) }, work));
  const args = ["-y", "-loglevel", "error", "-framerate", "24", "-i", path.join(dir, "%03d.png"), "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p",
    "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", path.join(OUT, "hills_wind.mp4")];
  await new Promise((resolve, reject) => spawn("ffmpeg", args, { stdio: "inherit" }).on("error", reject).on("close", (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve())));
  await rm(dir, { recursive: true, force: true });
  console.log("clip done");
}
