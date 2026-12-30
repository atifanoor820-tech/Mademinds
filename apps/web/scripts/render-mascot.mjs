/*
 * Draws the MadeMinds mascot, a furry shopping bag, into public/home/mascot: body, arm and handle as separate
 * transparent pictures of the same size, so that components/home/Mascot.js can move them. The face is drawn there.
 *
 *   node scripts/render-mascot.mjs
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "home", "mascot");
const SIZE = 1200;
const HALF = 1.42; // the picture shows -HALF..HALF both ways

let seed = 11;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return mix(b, a, h) - k * h * (1 - h); };

const ellipsoid = (x, y, z, rx, ry, rz) => {
  const k = Math.hypot(x / rx, y / ry, z / rz);
  return (k - 1) * Math.min(rx, ry, rz);
};
const capsule = (x, y, z, a, b, r) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const p = [x - a[0], y - a[1], z - a[2]];
  const h = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
  return Math.hypot(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - mix(r * 0.86, r * 1.08, h);
};

// A soft bag: wider at the bottom, rounded all over, on two small feet.
function body(x, y, z) {
  const r = 0.4;
  const w = mix(0.86, 0.66, smooth(-0.95, 0.85, y)) + 0.03 * Math.cos(y * 2.2);
  const q = [Math.abs(x) - (w - r), Math.abs(y + 0.08) - (0.86 - r), Math.abs(z) - (0.58 - r)];
  const box = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r;
  const foot = ellipsoid(Math.abs(x) - 0.38, y + 0.98, z - 0.2, 0.3, 0.19, 0.34);
  return smin(box, foot, 0.1);
}
const arm = (x, y, z) => capsule(x, y, z, [-0.72, -0.1, 0.2], [-0.97, -0.42, 0.3], 0.165);

function surface(sdf, x, y) {
  let z = 1.3;
  for (let i = 0; i < 70; i++) {
    const d = sdf(x, y, z);
    if (d < 0.002) break;
    z -= d * 0.8;
    if (z < -0.6) return null;
  }
  const e = 0.004;
  const n = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)];
  const l = Math.hypot(...n) || 1;
  return { z, n: n.map((v) => v / l) };
}

// Peach at the top, brand orange in the middle, burnt orange at the feet.
const RAMP = [[-1.15, [190, 74, 28]], [-0.6, [214, 98, 44]], [-0.05, [234, 134, 82]], [0.45, [245, 178, 138]], [0.85, [251, 216, 194]]];
function fur(y) {
  for (let i = 1; i < RAMP.length; i++) {
    if (y > RAMP[i][0] && i < RAMP.length - 1) continue;
    const t = clamp((y - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0]));
    return RAMP[i - 1][1].map((c, k) => mix(c, RAMP[i][1][k], t));
  }
  return RAMP[0][1];
}
const LIGHT = [-0.42, 0.62, 0.66];
const wave = (x, y) => Math.sin(x * 5.1 + y * 2.3) * 0.5 + Math.sin(x * 2.7 - y * 6.3 + 1.7) * 0.5;

const px = (v) => ((v + HALF) / (2 * HALF)) * SIZE;
const f = (v) => v.toFixed(1);

function furry(sdf, count, shade = () => 1) {
  const strands = [];
  let tries = 0;
  while (strands.length < count && tries++ < count * 12) {
    const x = (rnd() * 2 - 1) * 1.3;
    const y = (rnd() * 2 - 1) * 1.3;
    const hit = surface(sdf, x, y);
    if (!hit) continue;
    const [nx, ny, nz] = hit.n;
    const w = wave(x, y);
    let dx = nx * 0.95 + w * 0.22 + (rnd() - 0.5) * 0.5;
    let dy = ny * 0.75 - 0.62 + (rnd() - 0.5) * 0.4;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    const len = mix(0.055, 0.105, rnd()) * mix(1, 0.72, nz);
    const diffuse = clamp(nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    // How open the surface is a little way out: folds between the feet and under the arms are darker.
    const open = clamp(sdf(x + nx * 0.16, y + ny * 0.16, hit.z + nz * 0.16) / 0.16);
    const rim = smooth(0.5, 0.05, nz) * mix(0.35, 1, clamp(0.5 + ny * 0.5 - nx * 0.25));
    const light = (0.72 + diffuse * 0.4) * mix(0.74, 1, open) * shade(x, y) * mix(0.92, 1.08, rnd());
    const base = fur(y + (rnd() - 0.5) * 0.12);
    const rgb = base.map((c, k) => clamp(mix(c * light, [255, 226, 205][k], rim * 0.42), 0, 255) | 0);
    strands.push({ key: hit.z * 0.35 + y * 0.5 + (rnd() - 0.5) * 0.12, x, y, dx, dy, len, rgb });
  }
  // Fur hangs down, so what is higher and nearer lies on top.
  strands.sort((a, b) => a.key - b.key);
  return strands.map(({ x, y, dx, dy, len, rgb }) => {
    const wide = 0.0042 + rnd() * 0.003;
    const bend = (rnd() - 0.5) * 0.35;
    const mx = x + dx * len * 0.55 - dy * len * bend;
    const my = y + dy * len * 0.55 + dx * len * bend;
    const tx = x + dx * len;
    const ty = y + dy * len - len * 0.12;
    const sx = -dy * wide;
    const sy = dx * wide;
    return `<path d="M${f(px(x + sx))} ${f(px(-y - sy))}Q${f(px(mx + sx))} ${f(px(-my - sy))} ${f(px(tx))} ${f(px(-ty))}Q${f(px(mx - sx))} ${f(px(-my + sy))} ${f(px(x - sx))} ${f(px(-y + sy))}Z" fill="rgb(${rgb})"/>`;
  }).join("");
}

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">${inner}</svg>`;

function handle() {
  const x = (v) => f(px(v));
  const y = (v) => f(px(-v));
  const d = `M${x(-0.36)} ${y(0.6)}C${x(-0.4)} ${y(1.34)} ${x(0.4)} ${y(1.34)} ${x(0.36)} ${y(0.6)}`;
  const line = (width, color, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
  return svg(`<defs><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>
    ${line(56, "#6f7f68")}${line(40, "#a9b8a2", 'filter="url(#b)" transform="translate(-3 -4)"')}${line(18, "#dfe7da", 'filter="url(#b)" transform="translate(-7 -9)"')}${line(5, "#ffffff", 'filter="url(#s)" opacity=".6" transform="translate(-9 -13)"')}`);
}

await mkdir(OUT, { recursive: true });
const armShadow = (x, y) => mix(0.82, 1, smooth(0.1, 0.36, Math.hypot((Math.abs(x) - 0.86) * 1.1, y + 0.36)));
const layers = { body: svg(furry(body, 150000, armShadow)), arm: svg(furry(arm, 24000)), handle: handle() };
for (const [name, source] of Object.entries(layers)) {
  const big = await sharp(Buffer.from(source), { unlimited: true, limitInputPixels: false }).png().toBuffer();
  for (const size of [800, 320]) {
    const { size: bytes } = await sharp(big).resize(size).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(OUT, `${name}-${size}.webp`));
    console.log(`${name}-${size}.webp ${(bytes / 1024) | 0} KB`);
  }
}
