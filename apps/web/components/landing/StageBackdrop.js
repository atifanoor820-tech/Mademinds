"use client";

import { useEffect, useRef } from "react";
import { whenIdle, whenNear } from "../../lib/whenIdle";

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform vec2 uCss;
uniform float uTime;
uniform float uOriginX;
uniform float uOriginY;
uniform float uProgress;
uniform vec3 uFloor;
uniform vec3 uBase;
uniform vec3 uMid;
uniform vec3 uGlow;
uniform vec3 uHaze;

out vec4 outColor;

vec2 hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash(cell), f);
  float b = dot(hash(cell + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash(cell + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash(cell + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

vec2 flow(vec2 p, float t) {
  return vec2(
    noise(p + vec2(0.0, -t * 0.21)) + 0.5 * noise(p * 2.03 + vec2(7.1, t * 0.16)),
    noise(p + vec2(31.7 + t * 0.17, 9.2)) + 0.5 * noise(p * 1.97 - vec2(t * 0.14, 3.3))
  );
}

float arc(vec2 px, vec2 center, float radius) {
  float edge = abs(length(px - center) - radius);
  return 1.0 - smoothstep(0.0, 1.3, edge);
}

void main() {
  vec2 px = gl_FragCoord.xy * (uCss / uRes);
  vec2 uv = px / uCss;
  float unit = uCss.y;
  vec2 origin = vec2(uOriginX, uCss.y - uOriginY);
  vec2 p = (px - origin) / unit;
  float t = uTime;
  float open = uProgress;

  float anchor = smoothstep(0.0, 0.55, length(p));
  vec2 q = p + flow(p * 1.05 + 2.3, t) * 0.5 * anchor;
  q += flow(q * 2.1 - 5.7, t * 1.35) * 0.12 * anchor;
  float r = length(q);
  float lift = q.y / (r + 0.0001);
  float up = smoothstep(-0.7, 0.5, lift);
  float angle = atan(q.x, q.y);
  float crown = 1.0 - open * 0.62 * exp(-pow(angle / 0.6, 2.0));

  float cone = mix(
    1.0,
    exp(-pow(angle / mix(0.74, 1.1, open), 2.0)),
    smoothstep(0.0, 0.34, r)
  );
  float reach = mix(0.58, 0.42, open);
  float bloom =
    exp(-pow(r / reach, 1.6)) * mix(0.25, 1.0, cone) * mix(0.8, 0.3, open);

  float phase =
    r * 2.3 - t * 0.3 - open * 1.3 +
    noise(q * 1.2 + vec2(0.0, -t * 0.1)) * 1.6;
  float band = 0.5 + 0.5 * sin(phase * 3.14159265);
  float veil =
    pow(band, 3.6) * exp(-r * 1.2) * up * crown * smoothstep(0.1, 0.46, r);

  float sway = noise(vec2(uv.x * 2.2 + t * 0.08, t * 0.06 + 1.7));
  float ceiling =
    smoothstep(
      0.7,
      1.14,
      uv.y + sway * 0.16 + abs(uv.x - 0.5) * 0.14 + (uv.x - 0.5) * 0.1
    ) * 0.9;

  float ray = noise(vec2(angle * 6.5, t * 0.2));
  ray =
    pow(clamp(ray * 1.5 + 0.3, 0.0, 1.0), 2.4) *
    exp(-r * 1.5) * smoothstep(0.05, 0.32, r) * up * 0.3;

  float light =
    1.0 -
    (1.0 - min(bloom, 0.95)) *
    (1.0 - min(veil * 0.95, 0.95)) *
    (1.0 - ceiling) *
    (1.0 - ray);
  light *= mix(0.94, 1.06, open);
  float corner =
    smoothstep(0.55, 0.0, uv.y) * smoothstep(0.16, 0.56, abs(uv.x - 0.5));
  light *= 1.0 - corner * 0.85;

  vec3 color = uBase;
  color = mix(color, uMid, smoothstep(0.0, 0.36, light));
  color = mix(color, uGlow, smoothstep(0.26, 0.7, light));
  color = mix(color, uHaze, smoothstep(0.68, 1.0, light) * 0.62);
  color = mix(uFloor, color, smoothstep(0.0, 0.2, uv.y));

  vec2 pivot = vec2(uCss.x * 1.08, uCss.y * 1.32);
  float lines =
    arc(px, pivot, unit * 0.62) * 0.5 +
    arc(px, pivot, unit * 0.86) * 0.75 +
    arc(px, vec2(uCss.x * -0.1, uCss.y * 1.6), unit * 0.98) * 0.4;
  color = mix(color, uHaze, lines * 0.1 * smoothstep(0.35, 1.0, uv.y));

  float dither = fract(
    52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))
  );
  color += (dither - 0.5) / 160.0;
  outColor = vec4(color, 1.0);
}`;

let colorProbeCtx = null;
export function parseCssColorToRgb01(value, out, offset = 0) {
  if (typeof document === "undefined") return;
  if (!colorProbeCtx) {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    colorProbeCtx = c.getContext("2d", { willReadFrequently: true });
  }
  if (!colorProbeCtx) return;
  colorProbeCtx.clearRect(0, 0, 1, 1);
  colorProbeCtx.fillStyle = "#000";
  colorProbeCtx.fillStyle = (value || "").trim() || "#000";
  colorProbeCtx.fillRect(0, 0, 1, 1);
  const d = colorProbeCtx.getImageData(0, 0, 1, 1).data;
  out[offset] = (d[0] ?? 0) / 255;
  out[offset + 1] = (d[1] ?? 0) / 255;
  out[offset + 2] = (d[2] ?? 0) / 255;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const COLOR_MAP = [
  ["uFloor", "--stage-floor"],
  ["uBase", "--stage-base"],
  ["uMid", "--stage-mid"],
  ["uGlow", "--stage-glow"],
  ["uHaze", "--stage-haze"],
];

let cachedGrainUrl = "";
function getGrainDataUrl() {
  if (cachedGrainUrl || typeof document === "undefined") return cachedGrainUrl;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(256, 256);
  let seed = 1447;
  const next = () => {
    seed = (1664525 * seed + 0x3c6ef35f) % 0x100000000;
    return seed / 0x100000000;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (next() + next() + next()) / 3 - 0.5;
    const lum = v > 0 ? 255 : 0;
    img.data[i] = lum;
    img.data[i + 1] = lum;
    img.data[i + 2] = lum;
    img.data[i + 3] = Math.round(255 * Math.min(2 * Math.abs(v) * 0.055, 1));
  }
  ctx.putImageData(img, 0, 0);
  cachedGrainUrl = c.toDataURL("image/png");
  return cachedGrainUrl;
}

export function StageGrain() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const url = getGrainDataUrl();
    if (!url) return;
    const size = 256 / Math.min(window.devicePixelRatio || 1, 2);
    el.style.backgroundImage = `url(${url})`;
    el.style.backgroundSize = `${size}px ${size}px`;
  }, []);
  return <div ref={ref} aria-hidden="true" className="mm-stage__grain" />;
}

/** Draws the moving light behind the laptop into `host`. Follows theme changes by itself. Returns a cleanup function. */
function mountBackdrop(host, linkRef, seed) {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");

  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const prog = gl.createProgram();
  const buf = gl.createBuffer();

  const destroy = () => {
    gl.deleteBuffer(buf);
    gl.deleteProgram(prog);
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };

  if (!vs || !fs || !prog) {
    destroy();
    return;
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    destroy();
    return;
  }

  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(prog, "aPosition");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "uRes");
  const uCss = gl.getUniformLocation(prog, "uCss");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uOriginX = gl.getUniformLocation(prog, "uOriginX");
  const uOriginY = gl.getUniformLocation(prog, "uOriginY");
  const uProgress = gl.getUniformLocation(prog, "uProgress");
  const colorLocs = COLOR_MAP.map(([name]) => gl.getUniformLocation(prog, name));

  const curColors = new Float32Array(COLOR_MAP.length * 3);
  const targetColors = new Float32Array(COLOR_MAP.length * 3);

  const readThemeColors = () => {
    const style = getComputedStyle(host);
    COLOR_MAP.forEach(([, cssVar], idx) => {
      parseCssColorToRgb01(style.getPropertyValue(cssVar), targetColors, idx * 3);
    });
  };

  let cssW = 1;
  let cssH = 1;
  let timeVal = seed;
  let rafId = 0;
  let lastFrame = 0;
  let lastStep = 0;
  let inView = true;
  const frameInterval = 1000 / 30;

  const draw = () => {
    const link = linkRef?.current;
    const ox = link && link.originX >= 0 ? link.originX : cssW * 0.5;
    const oy = link && link.originY >= 0 ? link.originY : cssH * 0.93;
    const progVal = link ? link.progress : 0;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uCss, cssW, cssH);
    gl.uniform1f(uTime, timeVal);
    gl.uniform1f(uOriginX, ox);
    gl.uniform1f(uOriginY, oy);
    gl.uniform1f(uProgress, progVal);

    for (let i = 0; i < colorLocs.length; i += 1) {
      const j = i * 3;
      gl.uniform3f(colorLocs[i], curColors[j], curColors[j + 1], curColors[j + 2]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const tick = (now) => {
    rafId = requestAnimationFrame(tick);
    const elapsed = now - lastFrame;
    if (elapsed < frameInterval - 1) return;
    lastFrame = now - Math.min(Math.max(elapsed - frameInterval, 0), frameInterval);
    const dt = Math.min(now - lastStep, 80);
    lastStep = now;

    const lerpFactor = 1 - Math.pow(0.9, dt / (1000 / 60));
    let colorMoving = false;
    for (let i = 0; i < curColors.length; i += 1) {
      const diff = targetColors[i] - curColors[i];
      if (Math.abs(diff) > 0.002) {
        curColors[i] += diff * lerpFactor;
        colorMoving = true;
      } else {
        curColors[i] = targetColors[i];
      }
    }

    if (reducedMotion) {
      if (colorMoving) draw();
      return;
    }
    timeVal += dt * 0.0007;
    draw();
  };

  const syncLoop = () => {
    if (inView && !document.hidden) {
      if (!rafId) {
        lastStep = lastFrame = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    } else {
      cancelAnimationFrame(rafId);
      rafId = 0;
      curColors.set(targetColors);
      draw();
    }
  };

  const resize = () => {
    // Soft light only, so a small canvas stretched by CSS looks the same for a fraction of the GPU work.
    const dpr = 0.6;
    cssW = Math.max(1, host.clientWidth);
    cssH = Math.max(1, host.clientHeight);
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      draw();
    }
  };

  readThemeColors();
  curColors.set(targetColors);
  host.append(canvas);
  resize();
  requestAnimationFrame(() => canvas.classList.add("is-ready"));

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
    { rootMargin: "160px" }
  );
  const rootNode = host.closest(".mm-landing") || document.documentElement;
  const mo = new MutationObserver(() => {
    readThemeColors();
    if (!rafId) {
      curColors.set(targetColors);
      draw();
    }
  });

  ro.observe(host);
  io.observe(host);
  mo.observe(rootNode, { attributes: true, attributeFilter: ["data-theme", "data-accent", "class", "style"] });
  document.addEventListener("visibilitychange", syncLoop);

  return () => {
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(resizeRaf);
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener("visibilitychange", syncLoop);
    destroy();
  };
}

export default function StageBackdrop({ linkRef, seed = 4.2 }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let unmount = null;
    let cancelIdle = () => {};
    // Until then the CSS gradient on .mm-stage__backdrop shows.
    const cancelNear = whenNear(host, () => {
      cancelIdle = whenIdle(() => {
        unmount = mountBackdrop(host, linkRef, seed);
      });
    });
    return () => {
      cancelNear();
      cancelIdle();
      unmount?.();
    };
  }, [linkRef, seed]);

  return <div ref={hostRef} aria-hidden="true" className="mm-stage__backdrop" />;
}
