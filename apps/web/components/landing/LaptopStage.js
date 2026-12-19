"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import StageBackdrop, { StageGrain, parseCssColorToRgb01 } from "./StageBackdrop";

// ============================================================================
// Procedural Rounded Slab & Flat Rounded Plate Geometry Builders
// ============================================================================

class RoundedSlabBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.indices = [];
  }

  vertex(x, y, z, nx, ny, nz, u, v) {
    const len = Math.hypot(nx, ny, nz) || 1;
    this.positions.push(x, y, z);
    this.normals.push(nx / len, ny / len, nz / len);
    this.uvs.push(u, v);
    return this.positions.length / 3 - 1;
  }

  addSlab({
    width,
    depth,
    height,
    radius,
    bottomEdge,
    topEdge,
    x = 0,
    y = 0,
    z = 0,
    cornerSegments = 8,
    edgeSegments = 4,
  }) {
    const hw = width / 2;
    const hd = depth / 2;
    const profile = [];
    for (let i = 0; i <= edgeSegments; i += 1) {
      const a = (i / edgeSegments) * Math.PI * 0.5;
      profile.push({ inset: bottomEdge * (1 - Math.sin(a)), y: bottomEdge * (1 - Math.cos(a)) });
    }
    for (let i = 0; i <= edgeSegments; i += 1) {
      const a = (i / edgeSegments) * Math.PI * 0.5;
      profile.push({
        inset: topEdge * (1 - Math.cos(a)),
        y: height - topEdge + topEdge * Math.sin(a),
      });
    }

    const ringCount = 4 * (cornerSegments + 1);
    const corners = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ];

    const traceRing = (inset, cb) => {
      const r = Math.max(radius - inset, 1e-4);
      const cx = hw - inset - r;
      const cz = hd - inset - r;
      corners.forEach(([sx, sz], quad) => {
        for (let i = 0; i <= cornerSegments; i += 1) {
          const ang = (quad + i / cornerSegments) * Math.PI * 0.5;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          cb(sx * cx + cos * r, sz * cz + sin * r, cos, sin);
        }
      });
    };

    const ringStarts = [];
    profile.forEach((pt, idx) => {
      const prev = profile[Math.max(idx - 1, 0)] ?? pt;
      const next = profile[Math.min(idx + 1, profile.length - 1)] ?? pt;
      const dy = next.y - prev.y;
      const di = next.inset - prev.inset;
      ringStarts.push(this.positions.length / 3);
      traceRing(pt.inset, (px, pz, nx, nz) => {
        this.vertex(x + px, y + pt.y, z + pz, nx * dy, di, nz * dy, px / width + 0.5, pz / depth + 0.5);
      });
    });

    for (let r = 0; r < ringStarts.length - 1; r += 1) {
      const a0 = ringStarts[r];
      const b0 = ringStarts[r + 1];
      for (let i = 0; i < ringCount; i += 1) {
        const j = (i + 1) % ringCount;
        this.indices.push(a0 + i, b0 + i, a0 + j);
        this.indices.push(a0 + j, b0 + i, b0 + j);
      }
    }

    const addCap = (pt, dir) => {
      const center = this.vertex(x, y + pt.y, z, 0, dir, 0, 0.5, 0.5);
      const start = this.positions.length / 3;
      traceRing(pt.inset, (px, pz) => {
        this.vertex(x + px, y + pt.y, z + pz, 0, dir, 0, px / width + 0.5, pz / depth + 0.5);
      });
      for (let i = 0; i < ringCount; i += 1) {
        const j = (i + 1) % ringCount;
        if (dir === 1) this.indices.push(center, start + j, start + i);
        else this.indices.push(center, start + i, start + j);
      }
    };

    addCap(profile[0], -1);
    addCap(profile[profile.length - 1], 1);
    return this;
  }

  build() {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    geom.setIndex(this.indices);
    geom.computeBoundingSphere();
    return geom;
  }
}

function createRoundedPlateGeometry(width, depth, radius, segments = 10) {
  const pos = [0, 0, 0];
  const norm = [0, 1, 0];
  const uv = [0.5, 0.5];
  const idx = [];
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw, hd);
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  corners.forEach(([sx, sz], quad) => {
    for (let i = 0; i <= segments; i += 1) {
      const ang = (quad + i / segments) * Math.PI * 0.5;
      const px = sx * (hw - r) + Math.cos(ang) * r;
      const pz = sz * (hd - r) + Math.sin(ang) * r;
      pos.push(px, 0, pz);
      norm.push(0, 1, 0);
      uv.push(px / width + 0.5, pz / depth + 0.5);
    }
  });
  const total = 4 * (segments + 1);
  for (let i = 0; i < total; i += 1) {
    idx.push(0, 1 + ((i + 1) % total), 1 + i);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeBoundingSphere();
  return geom;
}

// ============================================================================
// Hardware Dimensions, Materials & Keyboard Layout
// ============================================================================

const DIMS = {
  width: 3.126,
  depth: 2.062,
  baseHeight: 0.108,
  lidHeight: 0.042,
  cornerRadius: 0.115,
  hingeInset: 0.012,
  hingeLift: 0.016,
  glassInset: 0.01,
  bezel: 0.046,
};

const KEY_UNIT = 2.72 / 14.5;
const KEY_WELL = { width: 2.76, depth: 1.15, back: 0.12, inset: 0.02, radius: 0.055 };

const FINISH_DARK = {
  body: 0x1a1c1f,
  pad: 0x191b1e,
  keys: 0x0a0a0c,
  well: 0x030304,
  legend: 0xffffff,
  legendOpacity: 0.3,
  roughness: 0.5,
  glare: 0.35,
  sheen: 1.0,
  mirror: 1.0,
};

const FINISH_LIGHT = {
  body: 0xb3b7bd,
  pad: 0xbcc0c5,
  keys: 0xc6cacf,
  well: 0x7c8288,
  legend: 0x23262a,
  legendOpacity: 0.72,
  roughness: 0.4,
  glare: 0.08,
  sheen: 0.55,
  mirror: 0.3,
};

const toKeys = (str) => [...str].map((ch) => [1, ch]);
const KEY_ROWS = [
  [[1.5, "esc"], ...Array.from({ length: 12 }, (_, i) => [1, `F${i + 1}`]), [1, ""]],
  [...toKeys("`1234567890-="), [1.5, "delete"]],
  [[1.5, "tab"], ...toKeys("QWERTYUIOP[]\\")],
  [[1.75, "caps lock"], ...toKeys("ASDFGHJKL;'"), [1.75, "return"]],
  [[2.25, "shift"], ...toKeys("ZXCVBNM,./"), [2.25, "shift"]],
  [[1, "fn"], [1, "control"], [1, "option"], [1.25, "command"], [5, ""], [1.25, "command"], [1, "option"]],
];

const SHADOW_VERT = `
varying vec2 vPoint;
void main() {
  vPoint = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SHADOW_FRAG = `
uniform float uOpacity;
uniform float uSpread;
uniform float uRadius;
uniform vec2 uHalf;
varying vec2 vPoint;
void main() {
  vec2 q = abs(vPoint) - (uHalf - uRadius);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float shade = 1.0 - smoothstep(-0.14, uSpread, d);
  gl_FragColor = vec4(0.0, 0.0, 0.0, shade * shade * uOpacity);
}`;

// ============================================================================
// Warp Light Streaks Shader (Radiating out when laptop opens)
// ============================================================================

const STREAK_VERT = `
attribute vec4 aSeed;
uniform float uTravel;
uniform float uLength;
uniform float uSize;
uniform float uTime;
uniform vec2 uAxis;
uniform vec2 uResolution;
varying vec2 vLocal;
varying float vSpan;
varying float vRadius;
varying float vFade;
varying float vTone;

const float NEAR = 1.6;
const float RANGE = 58.0;

void main() {
  float pace = 0.6 + aSeed.w * 0.8;
  float depth = NEAR + mod(aSeed.z * RANGE + uTravel * pace, RANGE);
  float trail = max(depth - uLength * pace, NEAR * 0.6);
  vec4 clipHead = projectionMatrix * vec4(aSeed.xy + uAxis * depth, -depth, 1.0);
  vec4 clipTail = projectionMatrix * vec4(aSeed.xy + uAxis * trail, -trail, 1.0);
  vec3 ndcHead = clipHead.xyz / clipHead.w;
  vec3 ndcTail = clipTail.xyz / clipTail.w;
  vec2 pixelHead = ndcHead.xy * uResolution * 0.5;
  vec2 pixelTail = ndcTail.xy * uResolution * 0.5;
  vec2 span = pixelHead - pixelTail;
  float extent = length(span);
  float reach = min(extent, uResolution.y * 0.3);
  vec2 along = extent > 0.001 ? span / extent : vec2(0.0, 1.0);
  vec2 across = vec2(-along.y, along.x);

  float radius = uSize * (0.5 + aSeed.w * 0.8) * clamp(9.0 / depth, 0.3, 1.3);
  float pad = radius * 2.6;
  float offset = mix(-pad, reach + pad, position.x);
  vec2 pixel = pixelHead - along * (reach - offset) + across * position.y * pad;
  float share = clamp(offset / max(reach, 0.001), 0.0, 1.0);
  gl_Position = vec4(pixel / (uResolution * 0.5), mix(ndcTail.z, ndcHead.z, share), 1.0);

  vLocal = vec2(offset, position.y * pad);
  vSpan = reach;
  vRadius = radius;
  float twinkle = 0.86 + 0.14 * sin(uTime * (1.1 + aSeed.w * 1.4) + aSeed.z * 31.4);
  float farFade = smoothstep(NEAR + RANGE, NEAR + RANGE * 0.58, depth);
  float nearFade = smoothstep(NEAR, NEAR + 3.2, depth);
  vFade = farFade * nearFade * twinkle;
  vTone = fract(aSeed.z * 7.31 + aSeed.w * 3.17);
}`;

const STREAK_FRAG = `
uniform vec3 uCore;
uniform vec3 uCool;
uniform vec3 uWarm;
uniform float uOpacity;
varying vec2 vLocal;
varying float vSpan;
varying float vRadius;
varying float vFade;
varying float vTone;

void main() {
  float clampedX = clamp(vLocal.x, 0.0, vSpan);
  float d = length(vec2(vLocal.x - clampedX, vLocal.y));
  float t = vSpan > 0.001 ? clamp(vLocal.x / vSpan, 0.0, 1.0) : 1.0;
  float core = exp(-pow(d / max(vRadius * 0.58, 0.35), 2.0));
  float glow = exp(-pow(d / max(vRadius * 1.85, 0.9), 1.6)) * 0.55;
  float tailFade = mix(0.2, 1.0, pow(t, 0.75));
  vec3 tint = mix(uCool, uWarm, smoothstep(0.62, 0.95, vTone));
  vec3 col = mix(tint, uCore, core * 0.75);
  float alpha = (core + glow) * tailFade * vFade * uOpacity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col * alpha, alpha);
}`;

function createStreaksField() {
  let seed = 71;
  const rand = () => {
    seed = (1664525 * seed + 0x3c6ef35f) % 0x100000000;
    return seed / 0x100000000;
  };
  const count = 210;
  const baseGeom = new THREE.BufferGeometry();
  baseGeom.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)
  );
  baseGeom.setIndex([0, 1, 2, 0, 2, 3]);

  const inst = new THREE.InstancedBufferGeometry();
  inst.index = baseGeom.index;
  inst.attributes.position = baseGeom.attributes.position;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const ang = rand() * Math.PI * 2;
    const rad = 1.6 + Math.pow(rand(), 0.75) * 14.5;
    seeds[i * 4] = Math.cos(ang) * rad;
    seeds[i * 4 + 1] = Math.sin(ang) * rad * 0.65;
    seeds[i * 4 + 2] = rand();
    seeds[i * 4 + 3] = rand();
  }
  inst.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  inst.instanceCount = count;
  baseGeom.dispose();

  const material = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERT,
    fragmentShader: STREAK_FRAG,
    uniforms: {
      uTravel: { value: 0 },
      uLength: { value: 0.4 },
      uSize: { value: 1.75 },
      uTime: { value: 0 },
      uAxis: { value: new THREE.Vector2(0, 0) },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uCore: { value: new THREE.Color(1, 1, 1) },
      uCool: { value: new THREE.Color(0.43, 0.94, 0.76) },
      uWarm: { value: new THREE.Color(1, 0.8, 0.62) },
      uOpacity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(inst, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;

  return {
    mesh,
    material,
    resize(w, h, dpr) {
      material.uniforms.uResolution.value.set(w, h);
      material.uniforms.uSize.value = 1.75 * dpr;
    },
    setColors(core, cool, warm) {
      material.uniforms.uCore.value.copy(core);
      material.uniforms.uCool.value.copy(cool);
      material.uniforms.uWarm.value.copy(warm);
    },
    dispose() {
      inst.dispose();
      material.dispose();
    },
  };
}

// ============================================================================
// Procedural MadeMinds CommerceOS Dashboard Screen Painter
// ============================================================================

const SCREEN_SIZE = { width: 1550, height: 1000 };
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

const mixRgb = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const rgba = (c, a = 1) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])} / ${a})`;

const DASH_NAV_ITEMS = [
  { label: "Home", active: true },
  { label: "Orders" },
  { label: "Products" },
  { label: "Customers" },
  { label: "Discounts" },
  { label: "Online Store" },
  { label: "Shipping" },
  { label: "Finances" },
  { label: "Analytics" },
  { label: "Settings" },
];

const DASH_KPIS = [
  { title: "DELIVERED SALES", val: "$14,820", badge: "+28.4%", hint: "Customer revenue fulfilled", good: true },
  { title: "STORE ORDERS", val: "142", unit: "orders", badge: "128 Delivered", hint: "14 awaiting dispatch", good: false },
  { title: "AVERAGE ORDER VALUE", val: "$104.30", badge: "+11.2%", hint: "Per fulfilled purchase", good: true },
];

const DASH_ORDERS = [
  { id: "#MM-4821", customer: "Amina Khalid · Lahore", courier: "PostEx COD", status: "Verified", amount: "$148" },
  { id: "#MM-4820", customer: "Tariq Al-Rashid · Jeddah", courier: "DHL Express", status: "Delivered", amount: "$220" },
  { id: "#MM-4819", customer: "Sana Mirza · London", courier: "Royal Mail", status: "Dispatched", amount: "$96" },
];

const ANALYTICS_REPORT_TABS = [
  "Sales Over Time",
  "Order Funnel",
  "COD & RTO by City",
  "SKU Performance",
  "Categories",
  "Inventory Valuation",
  "Customer Cohorts",
  "Courier SLA",
  "Meta Ads & ROAS",
  "Returns & Reasons",
  "P&L, Tax & Profit",
];

const ANALYTICS_KPIS = [
  { label: "GROSS SALES", val: "$84,620", delta: "+24.6% vs prior" },
  { label: "DELIVERED REV", val: "$78,190", delta: "+21.8% vs prior" },
  { label: "NET PROFIT", val: "$26,410", delta: "31.2% margin" },
  { label: "COD RTO RATE", val: "4.2%", delta: "-2.1% vs prior" },
];

const ANALYTICS_ROWS = [
  { date: "Dec 04", orders: "64", gross: "$6,840", delivered: "$6,410", net: "$2,190", margin: "32.0%" },
  { date: "Dec 03", orders: "58", gross: "$6,120", delivered: "$5,890", net: "$1,940", margin: "31.7%" },
  { date: "Dec 02", orders: "51", gross: "$5,480", delivered: "$5,190", net: "$1,680", margin: "30.6%" },
];

function paintCommerceScreen(canvas, palette, fontFamily, markImg = null, screenView = "overview") {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [128, 128, 128];

  const isAnalytics = screenView === "analytics";
  const { width, height } = SCREEN_SIZE;
  const scale = canvas.width / width;
  ctx.save();
  ctx.scale(scale, scale);

  // Desktop wallpaper gradient matching active accent palette
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, rgba(palette.base));
  bg.addColorStop(0.45, rgba(palette.mid));
  bg.addColorStop(1, rgba(mixRgb(palette.base, palette.glow, 0.72)));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Soft aurora orbs on desktop wallpaper
  const orb1 = ctx.createRadialGradient(width * 0.22, height * 0.18, 20, width * 0.22, height * 0.18, 620);
  orb1.addColorStop(0, rgba(palette.haze, 0.34));
  orb1.addColorStop(0.55, rgba(palette.glow, 0.14));
  orb1.addColorStop(1, rgba(palette.base, 0));
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(width * 0.84, height * 0.76, 20, width * 0.84, height * 0.76, 540);
  orb2.addColorStop(0, rgba(palette.accent, 0.26));
  orb2.addColorStop(1, rgba(palette.base, 0));
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // Floating MadeMinds Workspace Window (Centered & Crisp)
  const win = { x: 165, y: 92, w: 1220, h: 760, r: 26 };
  const floorBg = mixRgb([5, 8, 7], palette.base, 0.55);
  const railBg = mixRgb([8, 13, 11], palette.base, 0.45);
  const cardBg = mixRgb([14, 20, 18], palette.base, 0.35);
  const accentLit = mixRgb(palette.accent, WHITE, 0.12);
  const accentSoft = mixRgb(palette.base, palette.accent, 0.18);

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 70;
  ctx.shadowOffsetY = 28;
  ctx.fillStyle = rgba(floorBg, 0.96);
  ctx.beginPath();
  ctx.roundRect(win.x, win.y, win.w, win.h, win.r);
  ctx.fill();
  ctx.restore();

  // Clip all interior drawing inside rounded window
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(win.x, win.y, win.w, win.h, win.r);
  ctx.clip();

  // Subtle top aurora wash inside main dashboard canvas
  const dashWash = ctx.createRadialGradient(win.x + 700, win.y + 40, 20, win.x + 700, win.y + 40, 520);
  dashWash.addColorStop(0, rgba(palette.glow, 0.26));
  dashWash.addColorStop(1, rgba(floorBg, 0));
  ctx.fillStyle = dashWash;
  ctx.fillRect(win.x, win.y, win.w, win.h);

  const drawText = (text, x, y, opts = {}) => {
    const { size = 14, weight = 400, color = rgba(WHITE, 0.9), align = "left" } = opts;
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x, y);
    return ctx.measureText(text).width;
  };

  // ---- Left Sidebar Rail ----
  const railW = 204;
  ctx.fillStyle = rgba(railBg, 0.98);
  ctx.fillRect(win.x, win.y, railW, win.h);
  ctx.fillStyle = rgba(WHITE, 0.08);
  ctx.fillRect(win.x + railW, win.y, 1, win.h);

  // macOS window dots + MadeMinds Logo Mark ONLY
  [0, 15, 30].forEach((dx) => {
    ctx.fillStyle = rgba(WHITE, 0.18);
    ctx.beginPath();
    ctx.arc(win.x + 22 + dx, win.y + 24, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  if (markImg && markImg.complete && markImg.naturalWidth > 0) {
    const ratio = markImg.naturalWidth / markImg.naturalHeight;
    const mh = 22;
    const mw = mh * ratio;
    ctx.drawImage(markImg, win.x + 20, win.y + 48, mw, mh);
  } else {
    ctx.fillStyle = rgba([196, 81, 31]);
    ctx.beginPath();
    ctx.arc(win.x + 30, win.y + 58, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = rgba(WHITE, 0.07);
  ctx.fillRect(win.x, win.y + 84, railW, 1);

  // Sidebar Nav Items
  DASH_NAV_ITEMS.forEach((item, idx) => {
    const ny = win.y + 102 + idx * 38;
    const isItemActive = isAnalytics ? item.label === "Analytics" : item.label === "Home";
    if (isItemActive) {
      ctx.fillStyle = rgba(accentSoft, 0.95);
      ctx.beginPath();
      ctx.roundRect(win.x + 12, ny, railW - 24, 32, 10);
      ctx.fill();
      ctx.strokeStyle = rgba(accentLit, 0.34);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(win.x + 12.5, ny + 0.5, railW - 25, 31, 10);
      ctx.stroke();
    }
    ctx.fillStyle = isItemActive ? rgba(accentLit) : rgba(WHITE, 0.34);
    ctx.beginPath();
    ctx.roundRect(win.x + 24, ny + 11, 10, 10, 3);
    ctx.fill();
    drawText(item.label, win.x + 44, ny + 21, {
      size: 13.5,
      weight: isItemActive ? 600 : 400,
      color: isItemActive ? rgba(accentLit, 0.98) : rgba(WHITE, 0.58),
    });
  });

  // Sidebar Bottom Store Switcher Card
  const footY = win.y + win.h - 68;
  ctx.fillStyle = rgba(cardBg, 0.95);
  ctx.beginPath();
  ctx.roundRect(win.x + 12, footY, railW - 24, 52, 14);
  ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.08);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(win.x + 12.5, footY + 0.5, railW - 25, 51, 14);
  ctx.stroke();

  ctx.fillStyle = rgba(accentSoft);
  ctx.beginPath();
  ctx.roundRect(win.x + 22, footY + 11, 30, 30, 8);
  ctx.fill();
  drawText("M", win.x + 37, footY + 31, { size: 13, weight: 700, color: rgba(accentLit), align: "center" });
  drawText("MadeMinds", win.x + 60, footY + 25, { size: 12.5, weight: 600, color: rgba(WHITE, 0.9) });
  drawText("All 7 Stores", win.x + 60, footY + 41, { size: 11, color: rgba(WHITE, 0.45) });

  // ---- Main Right Area: Topbar ----
  const mainX = win.x + railW;
  const mainW = win.w - railW;
  const topH = 56;
  ctx.fillStyle = rgba(floorBg, 0.78);
  ctx.fillRect(mainX, win.y, mainW, topH);
  ctx.fillStyle = rgba(WHITE, 0.07);
  ctx.fillRect(mainX, win.y + topH, mainW, 1);

  drawText("MadeMinds  ›", mainX + 26, win.y + 33, { size: 13, color: rgba(WHITE, 0.46) });
  drawText(isAnalytics ? "Analytics" : "Home", mainX + 112, win.y + 33, {
    size: 13.5,
    weight: 600,
    color: rgba(WHITE, 0.95),
  });

  // Live store pill
  const liveX = isAnalytics ? mainX + 190 : mainX + 168;
  ctx.fillStyle = rgba(cardBg, 0.95);
  ctx.beginPath();
  ctx.roundRect(liveX, win.y + 14, 126, 28, 14);
  ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.09);
  ctx.beginPath();
  ctx.roundRect(liveX + 0.5, win.y + 14.5, 125, 27, 14);
  ctx.stroke();
  ctx.fillStyle = rgba(accentLit);
  ctx.beginPath();
  ctx.arc(liveX + 15, win.y + 28, 3.8, 0, Math.PI * 2);
  ctx.fill();
  drawText("7 Markets · Live", liveX + 26, win.y + 32, { size: 11.5, weight: 500, color: rgba(WHITE, 0.82) });

  // Command Search Pill
  const searchX = mainX + 344;
  ctx.fillStyle = rgba(cardBg, 0.95);
  ctx.beginPath();
  ctx.roundRect(searchX, win.y + 12, 300, 32, 16);
  ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.09);
  ctx.beginPath();
  ctx.roundRect(searchX + 0.5, win.y + 12.5, 299, 31, 16);
  ctx.stroke();
  drawText("Search orders, products, customers…", searchX + 16, win.y + 32, { size: 12, color: rgba(WHITE, 0.4) });
  drawText("⌘K", searchX + 276, win.y + 32, { size: 11, weight: 600, color: rgba(WHITE, 0.5), align: "right" });

  // Topbar Right Actions (Channels, Avatar)
  const rightEnd = mainX + mainW - 22;
  ctx.fillStyle = rgba(cardBg, 0.95);
  ctx.beginPath();
  ctx.roundRect(rightEnd - 220, win.y + 13, 88, 30, 15);
  ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.09);
  ctx.stroke();
  drawText("Channels", rightEnd - 176, win.y + 32, { size: 11.5, weight: 500, color: rgba(WHITE, 0.8), align: "center" });

  ctx.fillStyle = rgba(cardBg, 0.95);
  ctx.beginPath();
  ctx.roundRect(rightEnd - 122, win.y + 13, 122, 30, 15);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba(accentSoft);
  ctx.beginPath();
  ctx.arc(rightEnd - 106, win.y + 28, 10, 0, Math.PI * 2);
  ctx.fill();
  drawText("MM", rightEnd - 106, win.y + 31.5, { size: 9, weight: 700, color: rgba(accentLit), align: "center" });
  drawText("Workspace", rightEnd - 88, win.y + 32, { size: 11.5, weight: 500, color: rgba(WHITE, 0.88) });

  const padX = mainX + 28;
  const contentW = mainW - 56;
  const headY = win.y + topH + 38;

  if (isAnalytics) {
    // ========================================================================
    // ANALYTICS & REPORTS PAGE (Exact Dashboard AnalyticsSuiteWorkspace)
    // ========================================================================
    drawText("Analytics & Reports", padX, headY, { size: 22, weight: 600, color: rgba(WHITE, 0.96) });
    drawText("Multi-currency revenue, cohort retention, courier SLA, and order-level P&L.", padX, headY + 20, {
      size: 12,
      color: rgba(WHITE, 0.48),
    });

    // Top-right view tabs: Reports | Meta Ads & ROAS | Payments, Tax & FX
    const topTabs = [
      { label: "Reports", w: 82, active: true },
      { label: "Meta Ads & ROAS", w: 132, active: false },
      { label: "Payments, Tax & FX", w: 142, active: false },
    ];
    const totalTabW = 82 + 132 + 142 + 12;
    const tStartX = padX + contentW - totalTabW;
    ctx.fillStyle = rgba(cardBg, 0.95);
    ctx.beginPath();
    ctx.roundRect(tStartX - 4, headY - 19, totalTabW + 8, 34, 17);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    let curTx = tStartX;
    topTabs.forEach((tb) => {
      if (tb.active) {
        ctx.fillStyle = rgba(WHITE, 0.94);
        ctx.beginPath();
        ctx.roundRect(curTx, headY - 15, tb.w, 26, 13);
        ctx.fill();
      }
      drawText(tb.label, curTx + tb.w / 2, headY + 2, {
        size: 11.5,
        weight: tb.active ? 600 : 500,
        color: tb.active ? rgba(floorBg) : rgba(WHITE, 0.56),
        align: "center",
      });
      curTx += tb.w + 4;
    });

    // Controls Strip (Period + Currency + Export)
    const ctrlY = headY + 36;
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(padX, ctrlY, contentW, 44, 14);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    const pChips = ["Today", "7D", "30D", "90D", "All"];
    pChips.forEach((p, pi) => {
      const px = padX + 10 + pi * 52;
      const sel = pi === 2;
      if (sel) {
        ctx.fillStyle = rgba(WHITE, 0.94);
        ctx.beginPath();
        ctx.roundRect(px, ctrlY + 9, 46, 26, 13);
        ctx.fill();
      }
      drawText(p, px + 23, ctrlY + 26, {
        size: 11.5,
        weight: sel ? 600 : 500,
        color: sel ? rgba(floorBg) : rgba(WHITE, 0.55),
        align: "center",
      });
    });

    // Right controls: USD | Export
    ctx.fillStyle = rgba(floorBg, 0.9);
    ctx.beginPath();
    ctx.roundRect(padX + contentW - 184, ctrlY + 8, 72, 28, 14);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.09);
    ctx.stroke();
    drawText("USD ▾", padX + contentW - 148, ctrlY + 26, { size: 11.5, weight: 600, color: rgba(WHITE, 0.85), align: "center" });

    ctx.fillStyle = rgba(accentSoft, 0.95);
    ctx.beginPath();
    ctx.roundRect(padX + contentW - 102, ctrlY + 8, 92, 28, 14);
    ctx.fill();
    ctx.strokeStyle = rgba(accentLit, 0.32);
    ctx.stroke();
    drawText("Export CSV", padX + contentW - 56, ctrlY + 26, {
      size: 11.5,
      weight: 600,
      color: rgba(accentLit),
      align: "center",
    });

    // 2-Column Reports Studio (Left 11-Report Rail + Right Report Canvas)
    const studioY = ctrlY + 58;
    const studioH = win.y + win.h - studioY - 18;
    const reportRailW = 192;

    // Left Reports Rail
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(padX, studioY, reportRailW, studioH, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    drawText("REPORTS", padX + 16, studioY + 28, { size: 10, weight: 700, color: rgba(WHITE, 0.4) });
    ANALYTICS_REPORT_TABS.forEach((tab, ti) => {
      const ty = studioY + 40 + ti * 38;
      if (ty + 30 > studioY + studioH - 8) return;
      const isAct = ti === 0;
      if (isAct) {
        ctx.fillStyle = rgba(accentSoft, 0.95);
        ctx.beginPath();
        ctx.roundRect(padX + 8, ty, reportRailW - 16, 31, 10);
        ctx.fill();
      }
      drawText(tab, padX + 18, ty + 20, {
        size: 12,
        weight: isAct ? 600 : 400,
        color: isAct ? rgba(accentLit) : rgba(WHITE, 0.6),
      });
    });

    // Right Analytics Canvas
    const canvasX = padX + reportRailW + 16;
    const canvasW = contentW - reportRailW - 16;

    // 4 Analytics KPI Cards
    const aGap = 12;
    const aKpiW = (canvasW - aGap * 3) / 4;
    const aKpiH = 98;
    ANALYTICS_KPIS.forEach((k, ki) => {
      const kx = canvasX + ki * (aKpiW + aGap);
      ctx.fillStyle = rgba(cardBg, 0.96);
      ctx.beginPath();
      ctx.roundRect(kx, studioY, aKpiW, aKpiH, 16);
      ctx.fill();
      ctx.strokeStyle = rgba(WHITE, 0.08);
      ctx.stroke();

      const hl = ctx.createLinearGradient(kx + 18, studioY, kx + aKpiW - 18, studioY);
      hl.addColorStop(0, rgba(accentLit, 0));
      hl.addColorStop(0.5, rgba(accentLit, 0.6));
      hl.addColorStop(1, rgba(accentLit, 0));
      ctx.fillStyle = hl;
      ctx.fillRect(kx + 18, studioY, aKpiW - 36, 1.5);

      drawText(k.label, kx + 14, studioY + 24, { size: 9.5, weight: 600, color: rgba(WHITE, 0.46) });
      drawText(k.val, kx + 14, studioY + 56, { size: 22, weight: 600, color: rgba(WHITE, 0.96) });

      ctx.fillStyle = rgba(accentSoft, 0.95);
      ctx.beginPath();
      ctx.roundRect(kx + 14, studioY + 67, aKpiW - 28, 20, 10);
      ctx.fill();
      drawText(k.delta, kx + aKpiW / 2, studioY + 80.5, {
        size: 10,
        weight: 600,
        color: rgba(accentLit),
        align: "center",
      });
    });

    // Sales Over Time Dual Bar + Trend Chart Card
    const chY = studioY + aKpiH + 14;
    const chH = 228;
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(canvasX, chY, canvasW, chH, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    drawText("Sales Over Time · 30D Consolidated (USD)", canvasX + 18, chY + 28, {
      size: 13.5,
      weight: 600,
      color: rgba(WHITE, 0.94),
    });
    drawText("Gross sales bars + delivered net trend", canvasX + 18, chY + 45, {
      size: 11,
      color: rgba(WHITE, 0.45),
    });

    const bgx = canvasX + 20;
    const bgy = chY + 64;
    const bgw = canvasW - 40;
    const bgh = 128;
    for (let i = 0; i <= 3; i += 1) {
      const ly = bgy + (i / 3) * bgh;
      ctx.strokeStyle = rgba(WHITE, 0.06);
      ctx.beginPath();
      ctx.moveTo(bgx, ly);
      ctx.lineTo(bgx + bgw, ly);
      ctx.stroke();
    }

    const barVals = [0.34, 0.42, 0.38, 0.54, 0.48, 0.62, 0.58, 0.72, 0.66, 0.81, 0.76, 0.88, 0.84, 0.96];
    const barSlot = bgw / barVals.length;
    const trendPts = [];
    barVals.forEach((v, bi) => {
      const bx = bgx + bi * barSlot + barSlot * 0.22;
      const bw = barSlot * 0.56;
      const bh = v * bgh;
      ctx.fillStyle = bi >= 11 ? rgba(accentLit, 0.75) : rgba(accentLit, 0.28);
      ctx.beginPath();
      ctx.roundRect(bx, bgy + bgh - bh, bw, bh, 5);
      ctx.fill();
      trendPts.push({ x: bx + bw / 2, y: bgy + bgh - bh * 0.88 });
    });

    ctx.beginPath();
    ctx.moveTo(trendPts[0].x, trendPts[0].y);
    for (let i = 0; i < trendPts.length - 1; i += 1) {
      const cx = (trendPts[i].x + trendPts[i + 1].x) / 2;
      ctx.bezierCurveTo(cx, trendPts[i].y, cx, trendPts[i + 1].y, trendPts[i + 1].x, trendPts[i + 1].y);
    }
    ctx.strokeStyle = rgba(WHITE, 0.9);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const lastPt = trendPts[trendPts.length - 1];
    ctx.fillStyle = rgba(accentLit);
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    drawText("Nov 21", bgx, bgy + bgh + 20, { size: 10, color: rgba(WHITE, 0.42) });
    drawText("Nov 28", bgx + bgw * 0.5, bgy + bgh + 20, { size: 10, color: rgba(WHITE, 0.42), align: "center" });
    drawText("Dec 04", bgx + bgw, bgy + bgh + 20, { size: 10, color: rgba(WHITE, 0.42), align: "right" });

    // Bottom Daily Breakdown Table
    const atY = chY + chH + 14;
    const atH = studioY + studioH - atY;
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(canvasX, atY, canvasW, atH, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    const cols = [
      { label: "DATE", x: canvasX + 18, align: "left" },
      { label: "ORDERS", x: canvasX + 135, align: "left" },
      { label: "GROSS SALES", x: canvasX + 250, align: "left" },
      { label: "DELIVERED", x: canvasX + 395, align: "left" },
      { label: "NET PROFIT", x: canvasX + 535, align: "left" },
      { label: "MARGIN", x: canvasX + canvasW - 18, align: "right" },
    ];
    cols.forEach((c) => {
      drawText(c.label, c.x, atY + 26, { size: 10, weight: 700, color: rgba(WHITE, 0.42), align: c.align });
    });

    ANALYTICS_ROWS.forEach((row, ri) => {
      const ry = atY + 42 + ri * 38;
      if (ry + 22 > atY + atH) return;
      ctx.fillStyle = rgba(WHITE, 0.05);
      ctx.fillRect(canvasX + 14, ry - 8, canvasW - 28, 1);

      drawText(row.date, cols[0].x, ry + 14, { size: 12, weight: 600, color: rgba(WHITE, 0.9) });
      drawText(row.orders, cols[1].x, ry + 14, { size: 12, color: rgba(WHITE, 0.72) });
      drawText(row.gross, cols[2].x, ry + 14, { size: 12, weight: 500, color: rgba(WHITE, 0.92) });
      drawText(row.delivered, cols[3].x, ry + 14, { size: 12, color: rgba(WHITE, 0.78) });
      drawText(row.net, cols[4].x, ry + 14, { size: 12, weight: 600, color: rgba(accentLit) });
      drawText(row.margin, cols[5].x, ry + 14, { size: 12, weight: 600, color: rgba(accentLit), align: "right" });
    });
  } else {
    // ========================================================================
    // DASHBOARD OVERVIEW PAGE (Hero Screen)
    // ========================================================================
    drawText("Good afternoon, Founder", padX, headY, { size: 22, weight: 600, color: rgba(WHITE, 0.96) });
    drawText("Live store performance & multi-warehouse operations", padX, headY + 20, {
      size: 12.5,
      color: rgba(WHITE, 0.48),
    });

    // Right Period Tabs + "+ Add Product" Primary Pill
    const ctaW = 128;
    const ctaX = padX + contentW - ctaW;
    ctx.fillStyle = rgba(accentLit);
    ctx.beginPath();
    ctx.roundRect(ctaX, headY - 18, ctaW, 34, 17);
    ctx.fill();
    drawText("+ Add Product", ctaX + ctaW / 2, headY + 3, {
      size: 12.5,
      weight: 600,
      color: rgba(mixRgb(palette.base, BLACK, 0.6)),
      align: "center",
    });

    const tabsW = 248;
    const tabsX = ctaX - tabsW - 12;
    ctx.fillStyle = rgba(cardBg, 0.95);
    ctx.beginPath();
    ctx.roundRect(tabsX, headY - 18, tabsW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    const periods = ["Today", "7 Days", "30 Days", "All"];
    periods.forEach((p, pi) => {
      const pw = 58;
      const px = tabsX + 6 + pi * 60;
      const isSel = pi === 1;
      if (isSel) {
        ctx.fillStyle = rgba(WHITE, 0.94);
        ctx.beginPath();
        ctx.roundRect(px, headY - 14, pw, 26, 13);
        ctx.fill();
      }
      drawText(p, px + pw / 2, headY + 3, {
        size: 11.5,
        weight: isSel ? 600 : 500,
        color: isSel ? rgba(floorBg) : rgba(WHITE, 0.56),
        align: "center",
      });
    });

    // ---- Row 1: 3 Executive KPI Cards ----
    const kpiY = headY + 42;
    const kpiGap = 16;
    const kpiW = (contentW - kpiGap * 2) / 3;
    const kpiH = 132;

    DASH_KPIS.forEach((kpi, idx) => {
      const kx = padX + idx * (kpiW + kpiGap);
      ctx.fillStyle = rgba(cardBg, 0.96);
      ctx.beginPath();
      ctx.roundRect(kx, kpiY, kpiW, kpiH, 18);
      ctx.fill();
      ctx.strokeStyle = rgba(WHITE, 0.08);
      ctx.lineWidth = 1;
      ctx.stroke();

      // Signature hairline top accent glow
      const hl = ctx.createLinearGradient(kx + 24, kpiY, kx + kpiW - 24, kpiY);
      hl.addColorStop(0, rgba(accentLit, 0));
      hl.addColorStop(0.5, rgba(accentLit, 0.65));
      hl.addColorStop(1, rgba(accentLit, 0));
      ctx.fillStyle = hl;
      ctx.fillRect(kx + 24, kpiY, kpiW - 48, 1.5);

      drawText(kpi.title, kx + 20, kpiY + 30, { size: 10.5, weight: 600, color: rgba(WHITE, 0.48) });

      // Top-right soft icon badge
      ctx.fillStyle = rgba(accentSoft, 0.9);
      ctx.beginPath();
      ctx.roundRect(kx + kpiW - 46, kpiY + 14, 30, 30, 9);
      ctx.fill();
      ctx.strokeStyle = rgba(accentLit, 0.3);
      ctx.stroke();
      ctx.fillStyle = rgba(accentLit);
      ctx.beginPath();
      ctx.arc(kx + kpiW - 31, kpiY + 29, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Big metric value
      const vw = drawText(kpi.val, kx + 20, kpiY + 74, { size: 30, weight: 600, color: rgba(WHITE, 0.97) });
      if (kpi.unit) {
        drawText(kpi.unit, kx + 27 + vw, kpiY + 74, { size: 13.5, color: rgba(WHITE, 0.48) });
      }

      // Bottom pill + hint
      ctx.fillStyle = kpi.good ? rgba(accentSoft, 0.95) : rgba(WHITE, 0.07);
      ctx.beginPath();
      ctx.roundRect(kx + 20, kpiY + 94, kpi.good ? 62 : 84, 22, 11);
      ctx.fill();
      drawText(kpi.badge, kx + (kpi.good ? 51 : 62), kpiY + 109, {
        size: 11,
        weight: 600,
        color: kpi.good ? rgba(accentLit) : rgba(WHITE, 0.72),
        align: "center",
      });
      drawText(kpi.hint, kx + (kpi.good ? 90 : 112), kpiY + 109, { size: 11, color: rgba(WHITE, 0.44) });
    });

    // ---- Row 2: Sales Area Chart (Left) + Fulfilment Donut (Right) ----
    const midY = kpiY + kpiH + 18;
    const midH = 250;
    const chartW = Math.round(contentW * 0.62);
    const donutX = padX + chartW + 16;
    const donutW = contentW - chartW - 16;

    // Sales Area Chart Card
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(padX, midY, chartW, midH, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    const chl = ctx.createLinearGradient(padX + 28, midY, padX + chartW - 28, midY);
    chl.addColorStop(0, rgba(accentLit, 0));
    chl.addColorStop(0.5, rgba(accentLit, 0.55));
    chl.addColorStop(1, rgba(accentLit, 0));
    ctx.fillStyle = chl;
    ctx.fillRect(padX + 28, midY, chartW - 56, 1.5);

    drawText("Revenue & Order Velocity", padX + 22, midY + 32, { size: 14.5, weight: 600, color: rgba(WHITE, 0.94) });
    drawText("7-day delivered volume across all storefronts", padX + 22, midY + 50, {
      size: 11.5,
      color: rgba(WHITE, 0.45),
    });

    const gx = padX + 24;
    const gy = midY + 74;
    const gw = chartW - 48;
    const gh = 132;
    for (let i = 0; i <= 3; i += 1) {
      const ly = gy + (i / 3) * gh;
      ctx.strokeStyle = rgba(WHITE, 0.06);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, ly);
      ctx.lineTo(gx + gw, ly);
      ctx.stroke();
    }

    const series = [0.28, 0.44, 0.36, 0.64, 0.58, 0.86, 0.78, 0.96];
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Today"];
    const pts = series.map((v, i) => ({
      x: gx + (i / (series.length - 1)) * gw,
      y: gy + (1 - v) * gh,
    }));

    const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
    areaGrad.addColorStop(0, rgba(accentLit, 0.32));
    areaGrad.addColorStop(1, rgba(accentLit, 0.01));

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i += 1) {
      const cx = (pts[i].x + pts[i + 1].x) / 2;
      ctx.bezierCurveTo(cx, pts[i].y, cx, pts[i + 1].y, pts[i + 1].x, pts[i + 1].y);
    }
    ctx.lineTo(pts[pts.length - 1].x, gy + gh);
    ctx.lineTo(pts[0].x, gy + gh);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i += 1) {
      const cx = (pts[i].x + pts[i + 1].x) / 2;
      ctx.bezierCurveTo(cx, pts[i].y, cx, pts[i + 1].y, pts[i + 1].x, pts[i + 1].y);
    }
    ctx.strokeStyle = rgba(accentLit, 0.96);
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const peak = pts[5];
    ctx.fillStyle = rgba(accentSoft);
    ctx.beginPath();
    ctx.arc(peak.x, peak.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(accentLit);
    ctx.beginPath();
    ctx.arc(peak.x, peak.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba(floorBg, 0.94);
    ctx.beginPath();
    ctx.roundRect(peak.x - 42, peak.y - 34, 84, 24, 12);
    ctx.fill();
    ctx.strokeStyle = rgba(accentLit, 0.4);
    ctx.lineWidth = 1;
    ctx.stroke();
    drawText("$3,420", peak.x, peak.y - 18, { size: 11.5, weight: 600, color: rgba(WHITE, 0.95), align: "center" });

    days.forEach((d, i) => {
      drawText(d, pts[i].x, gy + gh + 22, { size: 10.5, color: rgba(WHITE, 0.42), align: "center" });
    });

    // Fulfilment Pipeline Donut Card (Right)
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(donutX, midY, donutW, midH, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    drawText("Fulfilment Health", donutX + 20, midY + 32, { size: 14.5, weight: 600, color: rgba(WHITE, 0.94) });
    drawText("Live courier & COD pipeline", donutX + 20, midY + 50, { size: 11.5, color: rgba(WHITE, 0.45) });

    const dcx = donutX + 94;
    const dcy = midY + 148;
    const dr = 56;
    ctx.lineWidth = 13;
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.beginPath();
    ctx.arc(dcx, dcy, dr, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rgba(accentLit, 0.95);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(dcx, dcy, dr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.88);
    ctx.stroke();

    drawText("92%", dcx, dcy + 5, { size: 22, weight: 700, color: rgba(WHITE, 0.96), align: "center" });
    drawText("Delivered", dcx, dcy + 21, { size: 10.5, color: rgba(WHITE, 0.46), align: "center" });

    const legX = donutX + 178;
    [
      { label: "Delivered", val: "128", col: accentLit },
      { label: "In Transit", val: "10", col: palette.haze },
      { label: "Awaiting", val: "4", col: [150, 160, 156] },
    ].forEach((row, ri) => {
      const ry = midY + 114 + ri * 34;
      ctx.fillStyle = rgba(row.col);
      ctx.beginPath();
      ctx.arc(legX, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
      drawText(row.label, legX + 14, ry + 4, { size: 12, color: rgba(WHITE, 0.64) });
      drawText(row.val, donutX + donutW - 22, ry + 4, {
        size: 12.5,
        weight: 600,
        color: rgba(WHITE, 0.94),
        align: "right",
      });
    });

    // ---- Row 3: Recent Orders Compact Table ----
    const tblY = midY + midH + 18;
    const tblH = win.y + win.h - tblY - 18;
    ctx.fillStyle = rgba(cardBg, 0.96);
    ctx.beginPath();
    ctx.roundRect(padX, tblY, contentW, tblH, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.08);
    ctx.stroke();

    drawText("Recent Orders", padX + 20, tblY + 28, { size: 13.5, weight: 600, color: rgba(WHITE, 0.94) });
    drawText("Auto-synced with couriers", padX + contentW - 20, tblY + 28, {
      size: 11.5,
      color: rgba(accentLit, 0.9),
      align: "right",
    });

    DASH_ORDERS.forEach((ord, oi) => {
      const ry = tblY + 46 + oi * 40;
      ctx.fillStyle = rgba(WHITE, 0.05);
      ctx.fillRect(padX + 16, ry - 8, contentW - 32, 1);

      drawText(ord.id, padX + 20, ry + 16, { size: 12.5, weight: 600, color: rgba(accentLit) });
      drawText(ord.customer, padX + 126, ry + 16, { size: 12.5, color: rgba(WHITE, 0.86) });
      drawText(ord.courier, padX + 430, ry + 16, { size: 12, color: rgba(WHITE, 0.48) });

      ctx.fillStyle = rgba(accentSoft, 0.95);
      ctx.beginPath();
      ctx.roundRect(padX + 610, ry + 1, 78, 22, 11);
      ctx.fill();
      drawText(ord.status, padX + 649, ry + 16, { size: 11, weight: 600, color: rgba(accentLit), align: "center" });

      drawText(ord.amount, padX + contentW - 20, ry + 16, {
        size: 13,
        weight: 600,
        color: rgba(WHITE, 0.96),
        align: "right",
      });
    });
  }

  ctx.restore(); // end window clip

  // Outer window hairline border
  ctx.strokeStyle = rgba(WHITE, 0.12);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(win.x + 0.5, win.y + 0.5, win.w - 1, win.h - 1, win.r);
  ctx.stroke();

  // Bottom macOS-like Dock Bar
  const dockY = height - 58;
  ctx.fillStyle = rgba(mixRgb([10, 11, 12], palette.base, 0.4), 0.64);
  ctx.fillRect(0, dockY, width, 58);
  ctx.fillStyle = rgba(WHITE, 0.06);
  ctx.fillRect(0, dockY, width, 1);

  const dockStart = width / 2 - 145;
  for (let i = 0; i < 6; i += 1) {
    const ix = dockStart + i * 51;
    const isActive = i === 3;
    ctx.fillStyle = isActive ? rgba(accentLit) : rgba(WHITE, 0.11);
    ctx.beginPath();
    ctx.roundRect(ix, dockY + 11, 36, 36, 10);
    ctx.fill();
    if (isActive) {
      ctx.fillStyle = rgba(WHITE, 0.88);
      ctx.beginPath();
      ctx.roundRect(ix + 14, dockY + 51, 8, 2.5, 1.25);
      ctx.fill();
    }
  }
  drawText("Live · 7 Markets", 30, dockY + 26, { size: 12.5, weight: 500, color: rgba(WHITE, 0.85) });
  drawText("Zero revenue share", 30, dockY + 43, { size: 12, color: rgba(WHITE, 0.48) });
  drawText("2:42 PM", width - 30, dockY + 26, { size: 12.5, weight: 500, color: rgba(WHITE, 0.85), align: "right" });
  drawText("MadeMinds OS", width - 30, dockY + 43, { size: 12, color: rgba(WHITE, 0.48), align: "right" });

  ctx.restore();

  // Sample average screen color for RectAreaLight tint
  const probe = document.createElement("canvas");
  probe.width = 8;
  probe.height = 8;
  const pCtx = probe.getContext("2d", { willReadFrequently: true });
  if (!pCtx) return [128, 128, 128];
  pCtx.drawImage(canvas, 0, 0, 8, 8);
  const data = pCtx.getImageData(0, 0, 8, 8).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    sum[0] += data[i];
    sum[1] += data[i + 1];
    sum[2] += data[i + 2];
  }
  const n = data.length / 4;
  return [sum[0] / n, sum[1] / n, sum[2] / n];
}

// ============================================================================
// Three.js 3D Laptop Assembly
// ============================================================================

function buildProceduralLaptop(screenTexture) {
  const { width, depth, baseHeight, lidHeight, cornerRadius, bezel } = DIMS;
  const lidDepth = depth - DIMS.hingeInset;
  const screenW = width - 2 * bezel;
  const screenH = lidDepth - 2 * bezel;
  const screenCenterZ = lidDepth / 2;

  const geometries = [];
  const materials = [];
  const trackGeom = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };

  const lidInverse = new THREE.Matrix4();
  const displayRect = new THREE.Vector4(0, screenCenterZ, screenW / 2, screenH / 2);
  const mirrorRefs = [];

  // Custom shader injection: reflects glowing screen image onto aluminum deck & keycaps
  const withScreenMirror = (mat, intensity) => {
    const strength = 0.4 * intensity;
    const mirrorUniform = new THREE.Vector4(strength, 2.4, 1.9, 0.7);
    mirrorRefs.push({ vector: mirrorUniform, strength });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uScreenMap = { value: screenTexture };
      shader.uniforms.uLidInverse = { value: lidInverse };
      shader.uniforms.uDisplayRect = { value: displayRect };
      shader.uniforms.uMirror = { value: mirrorUniform };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vMirrorPosition;")
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvMirrorPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;"
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 vMirrorPosition;
uniform sampler2D uScreenMap;
uniform mat4 uLidInverse;
uniform vec4 uDisplayRect;
uniform vec4 uMirror;`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
{
  vec3 surface = inverseTransformDirection(normal, viewMatrix);
  vec3 gaze = normalize(vMirrorPosition - cameraPosition);
  vec3 bounce = reflect(gaze, surface);
  vec3 from = (uLidInverse * vec4(vMirrorPosition, 1.0)).xyz;
  vec3 along = (uLidInverse * vec4(bounce, 0.0)).xyz;
  if (along.y > 0.0001 && from.y < 0.0) {
    float reach = -from.y / along.y;
    vec2 hit = (from.xz + along.xz * reach - uDisplayRect.xy) / uDisplayRect.zw;
    vec2 edge = smoothstep(vec2(1.04), vec2(0.8), abs(hit));
    float inside = edge.x * edge.y;
    if (inside > 0.0) {
      float soft = uMirror.y + reach * uMirror.z + roughnessFactor * 3.0;
      vec3 image = textureLod(uScreenMap, hit * 0.5 + 0.5, soft).rgb;
      float grazing = pow(1.0 - max(dot(-gaze, surface), 0.0), 2.4);
      float amount = uMirror.x * mix(0.1, 1.0, grazing) * inside;
      totalEmissiveRadiance += image * amount / (1.0 + reach * reach * uMirror.w);
    }
  }
}`
        );
    };
    return mat;
  };

  const bodyMat = trackMat(
    withScreenMirror(new THREE.MeshStandardMaterial({ color: FINISH_DARK.body, metalness: 0.78, roughness: 0.5 }), 1)
  );
  const keyMat = trackMat(
    withScreenMirror(new THREE.MeshStandardMaterial({ color: FINISH_DARK.keys, metalness: 0, roughness: 0.58 }), 0.7)
  );
  const wellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: FINISH_DARK.well,
      metalness: 0,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x020203,
      metalness: 0,
      roughness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
    })
  );
  const padMat = trackMat(
    withScreenMirror(
      new THREE.MeshStandardMaterial({
        color: FINISH_DARK.pad,
        metalness: 0.7,
        roughness: 0.4,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -16,
      }),
      1.15
    )
  );
  const camMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f18,
      metalness: 0.4,
      roughness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -24,
    })
  );
  const screenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      metalness: 0,
      roughness: 0.16,
      emissive: 0xffffff,
      emissiveMap: screenTexture,
      emissiveIntensity: 1,
      envMapIntensity: 0.35,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -16,
    })
  );

  const group = new THREE.Group();

  // Aluminum Bottom Base
  const baseMesh = new THREE.Mesh(
    trackGeom(
      new RoundedSlabBuilder()
        .addSlab({
          width,
          depth,
          height: baseHeight,
          radius: cornerRadius,
          bottomEdge: 0.038,
          topEdge: 0.005,
          cornerSegments: 14,
          edgeSegments: 6,
        })
        .build()
    ),
    bodyMat
  );
  group.add(baseMesh);

  // Recessed Keyboard Well
  const wellCenterZ = -depth / 2 + KEY_WELL.back + KEY_WELL.depth / 2;
  const wellMesh = new THREE.Mesh(
    trackGeom(createRoundedPlateGeometry(KEY_WELL.width, KEY_WELL.depth, KEY_WELL.radius)),
    wellMat
  );
  wellMesh.position.set(0, baseHeight + 0.0005, wellCenterZ);
  group.add(wellMesh);

  // Sculpted 6-Row Keys
  const keyDefs = [];
  const startX = -(14.5 * KEY_UNIT) / 2;
  const startZ = -DIMS.depth / 2 + KEY_WELL.back + KEY_WELL.inset;
  const halfArrowH = (0.159 - 0.018) / 2;
  KEY_ROWS.forEach((row, rIdx) => {
    const zPos = startZ + 0.185 * (rIdx + 0.5);
    let xCur = startX;
    row.forEach(([units, label]) => {
      const kw = units * KEY_UNIT;
      keyDefs.push({ x: xCur + kw / 2, z: zPos, width: kw - 0.026, depth: 0.159, label });
      xCur += kw;
    });
    if (rIdx === KEY_ROWS.length - 1) {
      const botZ = zPos + 0.0795 - halfArrowH / 2;
      const topZ = zPos - 0.0795 + halfArrowH / 2;
      const aw = KEY_UNIT - 0.026;
      keyDefs.push({ x: xCur + KEY_UNIT * 0.5, z: botZ, width: aw, depth: halfArrowH, label: "left" });
      keyDefs.push({ x: xCur + KEY_UNIT * 1.5, z: topZ, width: aw, depth: halfArrowH, label: "up" });
      keyDefs.push({ x: xCur + KEY_UNIT * 1.5, z: botZ, width: aw, depth: halfArrowH, label: "down" });
      keyDefs.push({ x: xCur + KEY_UNIT * 2.5, z: botZ, width: aw, depth: halfArrowH, label: "right" });
    }
  });

  const keysBuilder = new RoundedSlabBuilder();
  keyDefs.forEach((k) => {
    keysBuilder.addSlab({
      width: k.width,
      depth: k.depth,
      height: 0.012,
      radius: 0.022,
      bottomEdge: 0.0002,
      topEdge: 0.0035,
      x: k.x,
      y: baseHeight + 0.0005,
      z: k.z,
      cornerSegments: 3,
      edgeSegments: 2,
    });
  });
  group.add(new THREE.Mesh(trackGeom(keysBuilder.build()), keyMat));

  // Painted Key Legends Overlay
  const legendCanvas = document.createElement("canvas");
  legendCanvas.width = Math.round(760 * KEY_WELL.width);
  legendCanvas.height = Math.round(760 * KEY_WELL.depth);
  const legendTex = new THREE.CanvasTexture(legendCanvas);
  legendTex.colorSpace = THREE.SRGBColorSpace;
  legendTex.flipY = false;
  legendTex.minFilter = THREE.LinearMipmapLinearFilter;
  legendTex.generateMipmaps = true;
  legendTex.anisotropy = screenTexture.anisotropy;

  const legendMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: legendTex,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -16,
    })
  );
  const legendMesh = new THREE.Mesh(
    trackGeom(createRoundedPlateGeometry(KEY_WELL.width, KEY_WELL.depth, KEY_WELL.radius)),
    legendMat
  );
  legendMesh.position.set(0, baseHeight + 0.0131, wellCenterZ);
  legendMesh.renderOrder = 2;
  group.add(legendMesh);

  // Trackpad
  const padZ = depth / 2 - 0.06 - 0.35;
  const padBorder = new THREE.Mesh(trackGeom(createRoundedPlateGeometry(1.3, 0.7, 0.05)), wellMat);
  padBorder.position.set(0, baseHeight + 0.0004, padZ);
  group.add(padBorder);
  const padMesh = new THREE.Mesh(trackGeom(createRoundedPlateGeometry(1.292, 0.692, 0.046)), padMat);
  padMesh.position.set(0, baseHeight + 0.0008, padZ);
  group.add(padMesh);

  // Hinge & Lid Pivot
  const hinge = new THREE.Vector3(0, baseHeight + DIMS.hingeLift, -depth / 2 + DIMS.hingeInset);
  const hingeBarrel = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.03, 0.03, width - 0.5, 28, 1)), wellMat);
  hingeBarrel.rotation.z = Math.PI / 2;
  hingeBarrel.position.set(0, hinge.y - 0.006, hinge.z + 0.006);
  group.add(hingeBarrel);

  const lid = new THREE.Group();
  lid.position.copy(hinge);
  group.add(lid);

  const lidSlab = new THREE.Mesh(
    trackGeom(
      new RoundedSlabBuilder()
        .addSlab({
          width,
          depth: lidDepth,
          height: lidHeight,
          radius: cornerRadius,
          bottomEdge: 0.004,
          topEdge: 0.016,
          z: lidDepth / 2,
          cornerSegments: 14,
          edgeSegments: 6,
        })
        .build()
    ),
    bodyMat
  );
  lid.add(lidSlab);

  const glassMesh = new THREE.Mesh(
    trackGeom(
      createRoundedPlateGeometry(
        width - 2 * DIMS.glassInset,
        lidDepth - 2 * DIMS.glassInset,
        cornerRadius - DIMS.glassInset,
        16
      )
    ),
    glassMat
  );
  glassMesh.rotation.z = Math.PI;
  glassMesh.position.set(0, -0.0004, lidDepth / 2);
  lid.add(glassMesh);

  const screenGeom = trackGeom(createRoundedPlateGeometry(screenW, screenH, cornerRadius - bezel, 16));
  const uvAttr = screenGeom.getAttribute("uv");
  for (let i = 0; i < uvAttr.count; i += 1) {
    uvAttr.setX(i, 1 - uvAttr.getX(i));
  }
  const screenMesh = new THREE.Mesh(screenGeom, screenMat);
  screenMesh.rotation.z = Math.PI;
  screenMesh.position.set(0, -0.0009, screenCenterZ);
  lid.add(screenMesh);

  const cameraDot = new THREE.Mesh(trackGeom(new THREE.CircleGeometry(0.009, 24)), camMat);
  cameraDot.rotation.x = Math.PI / 2;
  cameraDot.position.set(0, -0.0012, lidDepth - bezel / 2);
  lid.add(cameraDot);

  // Screen Area Light casting glow onto keyboard
  const screenLight = new THREE.RectAreaLight(0xffffff, 1, screenW, screenH);
  screenLight.position.set(0, -0.004, screenCenterZ);
  screenLight.rotation.x = -Math.PI / 2;
  lid.add(screenLight);

  // Ground Shadow Shader Plane
  const shadowMat = trackMat(
    new THREE.ShaderMaterial({
      vertexShader: SHADOW_VERT,
      fragmentShader: SHADOW_FRAG,
      uniforms: {
        uOpacity: { value: 0 },
        uSpread: { value: 0.85 },
        uRadius: { value: cornerRadius },
        uHalf: { value: new THREE.Vector2(width / 2, depth / 2) },
      },
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const shadowMesh = new THREE.Mesh(trackGeom(createRoundedPlateGeometry(width + 2.2, depth + 2.2, 1.1)), shadowMat);
  shadowMesh.position.y = 0.0005;
  shadowMesh.renderOrder = -1;

  const paintLegends = (fontFamily) => {
    const ctx = legendCanvas.getContext("2d");
    if (!ctx) return;
    const scale = legendCanvas.width / KEY_WELL.width;
    const halfW = KEY_WELL.width / 2;
    const topZ = wellCenterZ - KEY_WELL.depth / 2;
    const arrowDir = { left: Math.PI, up: -Math.PI / 2, down: Math.PI / 2, right: 0 };

    ctx.clearRect(0, 0, legendCanvas.width, legendCanvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "alphabetic";

    keyDefs.forEach(({ x, z, width: kw, depth: kd, label }) => {
      if (!label) return;
      const cx = (x + halfW) * scale;
      const cy = (z - topZ) * scale;
      const pw = kw * scale;
      const ph = kd * scale;
      if (arrowDir[label] !== undefined) {
        const s = 0.2 * Math.min(pw, ph);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(arrowDir[label]);
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(-0.7 * s, -0.85 * s);
        ctx.lineTo(-0.7 * s, 0.85 * s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }
      if (label.length === 1) {
        ctx.font = `500 ${0.36 * ph}px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillText(label, cx, cy + 0.13 * ph);
        return;
      }
      const isFn = /^F\d+$/.test(label);
      ctx.font = `500 ${ph * (isFn ? 0.2 : 0.19)}px ${fontFamily}`;
      if (isFn) {
        ctx.textAlign = "center";
        ctx.fillText(label, cx, cy + 0.34 * ph);
        return;
      }
      const pad = 0.15 * ph;
      ctx.textAlign = x < 0 ? "left" : "right";
      ctx.fillText(label, x < 0 ? cx - pw / 2 + pad : cx + pw / 2 - pad, cy + 0.34 * ph);
    });
    legendTex.needsUpdate = true;
  };

  return {
    group,
    shadow: shadowMesh,
    lid,
    light: screenLight,
    hinge,
    lidTop: new THREE.Vector3(0, lidHeight / 2, lidDepth),
    deckCenter: new THREE.Vector3(0, baseHeight, wellCenterZ + 0.12),
    setAngle(rad) {
      lid.rotation.x = -rad;
      group.updateMatrixWorld(true);
      lidInverse.copy(lid.matrixWorld).invert();
    },
    setFinish(isDay) {
      const f = isDay ? FINISH_LIGHT : FINISH_DARK;
      bodyMat.color.setHex(f.body);
      bodyMat.roughness = f.roughness;
      padMat.color.setHex(f.pad);
      keyMat.color.setHex(f.keys);
      keyMat.envMapIntensity = f.sheen;
      wellMat.color.setHex(f.well);
      glassMat.envMapIntensity = f.sheen;
      screenMat.envMapIntensity = f.glare;
      legendMat.color.setHex(f.legend);
      legendMat.opacity = f.legendOpacity;
      mirrorRefs.forEach(({ vector, strength }) => {
        vector.x = strength * f.mirror;
      });
    },
    setShadow(op) {
      shadowMat.uniforms.uOpacity.value = op;
    },
    paintLegends,
    dispose() {
      legendTex.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

function buildStudioEnvironment(renderer, { ambient, key, fill }) {
  const envScene = new THREE.Scene();
  const disposables = [];
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.MeshBasicMaterial({ color: ambient, side: THREE.BackSide })
  );
  envScene.add(dome);
  disposables.push(dome.geometry, dome.material);

  const panels = [
    { position: [0, 34, -8], size: [70, 46], color: key, power: 1.5 },
    { position: [0, 16, -44], size: [90, 30], color: fill, power: 2.4 },
    { position: [-42, 8, 6], size: [26, 34], color: key, power: 0.9 },
    { position: [42, 8, 6], size: [26, 34], color: key, power: 0.9 },
    { position: [0, 10, 46], size: [60, 20], color: key, power: 0.35 },
  ];
  panels.forEach(({ position, size, color, power }) => {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(power), toneMapped: false })
    );
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    envScene.add(panel);
    disposables.push(panel.geometry, panel.material);
  });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envScene, 0.05).texture;
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return envTex;
}

// ============================================================================
// Math Utilities & React Component
// ============================================================================

const deg = (d) => (d * Math.PI) / 180;
const clamp = (v, min = 0, max = 1) => Math.min(Math.max(v, min), max);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

let rectAreaLightInitialized = false;

export default function LaptopStage({
  id,
  labelledBy,
  mode = "open",
  screenView = "overview",
  brandWord = "MadeMinds",
  action = null,
  themeKey = "",
  children,
}) {
  const sectionRef = useRef(null);
  const canvasHostRef = useRef(null);
  const linkRef = useRef({ originX: -1, originY: -1, progress: mode === "close" ? 1 : 0 });

  useEffect(() => {
    const section = sectionRef.current;
    const host = canvasHostRef.current;
    if (!section || !host) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });

    if (!gl) {
      section.dataset.scene = "unavailable";
      return;
    }

    if (!rectAreaLightInitialized) {
      RectAreaLightUniformsLib.init();
      rectAreaLightInitialized = true;
    }

    const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;

    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 240);

    // Offscreen dashboard texture
    const screenCanvas = document.createElement("canvas");
    const texScale = host.clientWidth < 640 ? 1 : 1.4;
    screenCanvas.width = Math.round(SCREEN_SIZE.width * texScale);
    screenCanvas.height = Math.round(SCREEN_SIZE.height * texScale);

    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    screenTexture.minFilter = THREE.LinearMipmapLinearFilter;
    screenTexture.generateMipmaps = true;

    const laptop = buildProceduralLaptop(screenTexture);
    scene.add(laptop.group);
    scene.add(laptop.shadow);

    const streaks = createStreaksField();
    scene.add(streaks.mesh);

    const LIGHTING_DARK = { environment: 0.5, light: 1.0, streaks: 1.0, shadow: 0 };
    const LIGHTING_LIGHT = { environment: 0.85, light: 0.3, streaks: 0.85, shadow: 0.42 };
    let lighting = LIGHTING_DARK;
    let envTexture = null;

    const readThreeColor = (style, cssVar) => {
      const rgb = [0, 0, 0];
      parseCssColorToRgb01(style.getPropertyValue(cssVar), rgb, 0);
      return new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    };

    const readRgb255 = (style, cssVar) => {
      const rgb = [0, 0, 0];
      parseCssColorToRgb01(style.getPropertyValue(cssVar), rgb, 0);
      return [Math.round(rgb[0] * 255), Math.round(rgb[1] * 255), Math.round(rgb[2] * 255)];
    };

    let needsRender = true;
    let brandMarkImg = null;

    const syncTheme = () => {
      const style = getComputedStyle(host);
      const font = style.fontFamily || "Inter, system-ui, sans-serif";
      const screenPalette = {
        accent: readRgb255(style, "--night-accent"),
        base: readRgb255(style, "--night-base"),
        mid: readRgb255(style, "--night-mid"),
        glow: readRgb255(style, "--night-glow"),
        haze: readRgb255(style, "--night-haze"),
      };
      const avgRgb = paintCommerceScreen(screenCanvas, screenPalette, font, brandMarkImg, screenView);
      screenTexture.needsUpdate = true;
      laptop.paintLegends(font);
      laptop.light.color.setRGB(avgRgb[0] / 255, avgRgb[1] / 255, avgRgb[2] / 255, THREE.SRGBColorSpace);

      const isDay = style.getPropertyValue("--stage-day").trim() === "1";
      lighting = isDay ? LIGHTING_LIGHT : LIGHTING_DARK;
      laptop.setFinish(isDay);
      laptop.setShadow(lighting.shadow);

      const hazeCol = readThreeColor(style, "--stage-haze");
      const glowCol = readThreeColor(style, "--stage-glow");
      envTexture?.dispose();
      envTexture = buildStudioEnvironment(
        renderer,
        isDay
          ? {
              ambient: new THREE.Color(0.46, 0.47, 0.47),
              key: new THREE.Color(1, 1, 1),
              fill: new THREE.Color(1, 1, 1).lerp(glowCol, 0.35),
            }
          : {
              ambient: hazeCol.clone().multiplyScalar(0.035),
              key: hazeCol,
              fill: glowCol,
            }
      );
      scene.environment = envTexture;
      scene.environmentIntensity = lighting.environment;

      const streakCol = readThreeColor(style, "--stage-streak");
      streaks.setColors(
        readThreeColor(style, "--stage-core"),
        streakCol,
        isDay ? streakCol : new THREE.Color().setRGB(1, 0.8, 0.62)
      );
      needsRender = true;
    };

    const pivotPoint = new THREE.Vector3(0, DIMS.baseHeight, -DIMS.depth / 2);
    const lidDepth = DIMS.depth - DIMS.hingeInset;
    const tmpProj = new THREE.Vector3();
    const tmpWorld = new THREE.Vector3();

    let viewW = 1;
    let viewH = 1;
    let camDist = 8;
    let camTargetY = 0.765;
    let targetProgress = reducedMotion ? 1 : 0;
    let curProgress = targetProgress;
    let scrollScreens = 0;
    let openAmount = 0;
    let prevOpen = 0;
    let velocity = 0;
    let rotY = 0;
    let rotX = 0;
    let targetRotY = 0;
    let targetRotX = 0;
    let rafId = 0;
    let lastTime = 0;
    let inView = true;
    let firstFrameDone = false;

    const resize = () => {
      viewW = Math.max(host.clientWidth, 1);
      viewH = Math.max(host.clientHeight, 1);
      const dpr = clamp(Math.sqrt(6e6 / (viewW * viewH)), 1, Math.min(window.devicePixelRatio || 1, 2));
      renderer.setPixelRatio(dpr);
      renderer.setSize(viewW, viewH, false);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      streaks.resize(viewW * dpr, viewH * dpr, dpr);

      const widthShare = lerp(0.9, 0.437, clamp((viewW - 480) / 800));
      const aspectRatio = lidDepth / DIMS.width;
      const fit = Math.min(widthShare, (0.53 * viewH) / (aspectRatio * viewW));
      camDist = DIMS.width / (2 * fit * Math.tan(deg(15.5)) * camera.aspect);
      camTargetY = 0.51 + (0.5 * fit * viewW * aspectRatio) / viewH;
      needsRender = true;
    };

    const toScreen = (worldVec, out) => {
      out.copy(worldVec).project(camera);
      out.x = (0.5 * out.x + 0.5) * viewW;
      out.y = (0.5 - 0.5 * out.y) * viewH;
      return out;
    };

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;

      if (!reducedMotion) {
        const rect = section.getBoundingClientRect();
        const scrollable = Math.max(section.offsetHeight - viewH, 1);
        const scrolled = clamp(-rect.top, 0, scrollable);
        targetProgress = scrolled / scrollable;
        const screens = scrolled / viewH;
        if (screens !== scrollScreens) {
          scrollScreens = screens;
          needsRender = true;
        }
      }

      if (Math.abs(targetProgress - curProgress) > 0.00015) {
        curProgress += (targetProgress - curProgress) * (1 - Math.exp(-dt / 80));
        needsRender = true;
      } else if (curProgress !== targetProgress) {
        curProgress = targetProgress;
        needsRender = true;
      }

      if (Math.abs(targetRotY - rotY) > 0.002 || Math.abs(targetRotX - rotX) > 0.002) {
        const k = 1 - Math.exp(-dt / 320);
        rotY += (targetRotY - rotY) * k;
        rotX += (targetRotX - rotX) * k;
        needsRender = true;
      }

      const speedSample = clamp((Math.abs(openAmount - prevOpen) / Math.max(dt, 1)) * 900);
      prevOpen = openAmount;
      velocity += (speedSample - velocity) * (1 - Math.exp(-dt / 260));

      const warpDrive = reducedMotion ? 1 : smoothstep(0.24, 0.96, openAmount);
      const streakAlpha = reducedMotion
        ? mode === "close"
          ? 0.35
          : 0.85
        : smoothstep(0.16, 0.78, openAmount);
      const travelSpeed = reducedMotion ? 0 : lerp(0.7, 6, warpDrive * warpDrive) + 9 * velocity;
      const u = streaks.material.uniforms;

      if (streakAlpha > 0.001) {
        u.uTravel.value += travelSpeed * dt * 0.001;
        u.uTime.value += dt * 0.001;
        u.uLength.value = 2.3 * lerp(0.1, 1, warpDrive) + 1.4 * velocity;
        needsRender = needsRender || !reducedMotion;
      }
      u.uOpacity.value = streakAlpha * lighting.streaks;

      if (!needsRender) return;
      needsRender = false;

      openAmount =
        mode === "close"
          ? 1 - smoothstep(0.06, 0.8, curProgress)
          : smoothstep(0, 0.68, curProgress);

      laptop.group.rotation.set(deg(rotX), deg(rotY), 0);
      laptop.setAngle(deg(lerp(5.4, 93, openAmount)));
      laptop.light.intensity = 8 * lerp(1.8, 0.6, openAmount) * lighting.light;

      const elev = deg(lerp(4.3, 17.5, openAmount));
      const dist = camDist * lerp(1.25, 1, openAmount);
      const aimY = lerp(0.935, camTargetY, openAmount);
      camera.position.set(0, pivotPoint.y + Math.sin(elev) * dist, pivotPoint.z + Math.cos(elev) * dist);
      camera.near = Math.max(0.1, 0.0125 * dist);
      camera.updateProjectionMatrix();
      const pitchOffset = Math.atan((aimY - 0.5) * 2 * Math.tan(deg(15.5)));
      camera.rotation.set(pitchOffset - elev, 0, 0);
      camera.updateMatrixWorld();

      const lidTopScr = toScreen(laptop.lid.localToWorld(tmpWorld.copy(laptop.lidTop)), tmpProj);
      const lidX = lidTopScr.x;
      const lidY = lidTopScr.y;
      const lidEdgeScr = toScreen(
        laptop.lid.localToWorld(tmpWorld.set(DIMS.width / 2, laptop.lidTop.y, laptop.lidTop.z)),
        tmpProj
      );
      const lidW = 2 * Math.abs(lidEdgeScr.x - lidX);
      const hingeY = toScreen(laptop.group.localToWorld(tmpWorld.copy(laptop.hinge)), tmpProj).y;
      const deckScrY = toScreen(laptop.group.localToWorld(tmpWorld.copy(laptop.deckCenter)), tmpProj).y;

      const sampleBaseY = (t) =>
        toScreen(laptop.group.localToWorld(tmpWorld.set(0, DIMS.baseHeight, DIMS.depth * (t - 0.5))), tmpProj).y;
      const fadeFrom = sampleBaseY(0.3);
      const fadeSpan = Math.max(sampleBaseY(0.72), fadeFrom + 1) - fadeFrom;

      linkRef.current.progress = openAmount;
      linkRef.current.originX = lidX;
      linkRef.current.originY = lerp(hingeY, lidY, 0.5);

      const st = section.style;
      st.setProperty("--p", curProgress.toFixed(4));
      st.setProperty("--open", openAmount.toFixed(4));
      st.setProperty("--lid-x", `${lidX.toFixed(1)}px`);
      st.setProperty("--lid-y", `${lidY.toFixed(1)}px`);
      st.setProperty("--lid-w", `${lidW.toFixed(1)}px`);
      st.setProperty("--deck-y", `${deckScrY.toFixed(1)}px`);
      st.setProperty("--fade-from", `${fadeFrom.toFixed(1)}px`);
      st.setProperty("--fade-span", `${fadeSpan.toFixed(1)}px`);
      st.setProperty("--fade", smoothstep(0.18, 0.62, openAmount).toFixed(3));
      st.setProperty("--word", smoothstep(0.06, 0.52, openAmount).toFixed(3));
      st.setProperty("--word-sink", lerp(0.46, 0.235, openAmount).toFixed(3));

      const isOpenMode = mode === "open";
      st.setProperty("--watch", (isOpenMode ? smoothstep(0.66, 0.8, curProgress) : 0).toFixed(3));
      section.toggleAttribute("data-open", isOpenMode && curProgress > 0.66);
      if (!isOpenMode) {
        section.dataset.copy = curProgress > 0.5 ? "shown" : "hidden";
      }
      st.setProperty(
        "--copy",
        (isOpenMode ? 1 - smoothstep(0.08, 0.44, scrollScreens) : smoothstep(0.56, 0.86, curProgress)).toFixed(3)
      );
      st.setProperty("--hint", (1 - smoothstep(0, 0.07, scrollScreens)).toFixed(3));

      const halfTan = Math.tan(deg(15.5));
      u.uAxis.value.set(
        ((linkRef.current.originX / viewW) * 2 - 1) * halfTan * camera.aspect,
        (1 - (linkRef.current.originY / viewH) * 2) * halfTan
      );

      renderer.render(scene, camera);
      if (!firstFrameDone) {
        firstFrameDone = true;
        canvas.classList.add("is-ready");
        section.dataset.scene = "ready";
      }
    };

    const syncLoop = () => {
      if (inView && !document.hidden) {
        if (!rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      } else {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onPointerMove = (e) => {
      if (e.pointerType !== "mouse") return;
      targetRotY = (e.clientX / window.innerWidth - 0.5) * 4.8;
      targetRotX = (e.clientY / window.innerHeight - 0.5) * 2.2;
    };

    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry?.isIntersecting ?? false;
        syncLoop();
      },
      { rootMargin: "120px" }
    );
    const rootNode = section.closest(".mm-landing") || document.documentElement;
    const mo = new MutationObserver(syncTheme);

    resize();
    syncTheme();
    const markLoader = new Image();
    markLoader.decoding = "async";
    markLoader.onload = () => {
      brandMarkImg = markLoader;
      syncTheme();
    };
    markLoader.src = "/mark.png";
    document.fonts?.ready?.then(() => {
      if (rafId || inView) syncTheme();
    });

    ro.observe(host);
    io.observe(section);
    mo.observe(rootNode, { attributes: true, attributeFilter: ["data-theme", "data-accent", "class"] });
    document.addEventListener("visibilitychange", syncLoop);
    if (!reducedMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }
    syncLoop();

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", syncLoop);
      window.removeEventListener("pointermove", onPointerMove);
      envTexture?.dispose();
      screenTexture.dispose();
      laptop.dispose();
      streaks.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      delete section.dataset.scene;
      delete section.dataset.copy;
    };
  }, [mode, screenView, themeKey]);

  const isOpen = mode === "open";

  return (
    <section
      ref={sectionRef}
      id={id}
      data-stage="true"
      aria-labelledby={labelledBy}
      className={`mm-stage ${isOpen ? "mm-stage--open" : "mm-stage--close"}`}
    >
      <div className="mm-stage__sticky">
        <StageBackdrop linkRef={linkRef} seed={isOpen ? 4.2 : 9.6} themeKey={themeKey} />
        <div aria-hidden="true" className="mm-stage__wordmark">
          {brandWord}
        </div>
        <StageGrain />
        <div ref={canvasHostRef} className="mm-stage__canvas-wrap" />
        <div aria-hidden="true" className="mm-stage__floor-fade" />
        {action ? <div className="mm-stage__watch-wrap">{action}</div> : null}
        {!isOpen ? <div className="mm-stage__copy">{children}</div> : null}
      </div>
      {isOpen ? <div className="mm-stage__copy">{children}</div> : null}
    </section>
  );
}


/** Shared 3D laptop building blocks (used by the /themes showcase). */
export function ensureRectAreaLights() {
  if (!rectAreaLightInitialized) {
    RectAreaLightUniformsLib.init();
    rectAreaLightInitialized = true;
  }
}

export { buildProceduralLaptop, buildStudioEnvironment, DIMS };
