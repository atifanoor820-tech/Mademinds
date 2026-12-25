#!/usr/bin/env node
/**
 * Records a short looping video of each demo theme store while it scrolls
 * (real animations, real hovers), for the 3D laptop screens on /themes.
 *
 *   node scripts/record-theme-demos.mjs            # all themes
 *   node scripts/record-theme-demos.mjs nikey      # one theme
 *
 * Output: public/themes/<id>.webm + public/themes/<id>.jpg (poster)
 * Needs: Google Chrome (or CHROME_PATH) and ffmpeg with libvpx-vp9
 * (FFMPEG_PATH, else `ffmpeg` on PATH, else Playwright's bundled copy).
 */
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, writeFile, rm, mkdtemp } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
// OUT_DIR=public/home/demos records for the public /themes page only and leaves the dashboard's pictures alone.
const outDir = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.resolve(here, "../public/themes");

export const THEMES = [
  { id: "nikey", url: "https://heros-kd3z.vercel.app/nikey/" },
  { id: "bustaniya", url: "https://heros-kd3z.vercel.app/bustaniya/" },
  { id: "vitrine", url: "https://heros-kd3z.vercel.app/vitrine/", mode: "drag" },
  { id: "holey", url: "https://heros-kd3z.vercel.app/donuts/" },
  { id: "meva", url: "http://localhost:3000/theme-runtime/meva/index.html" } /* start the site first */,
];

// Viewport matches the hero laptop screen aspect (1550 x 1000).
const WIDTH = 1440;
const HEIGHT = 930;
const FPS = 25;
// With a real GPU the screencast runs ~25-30 fps; raise SLOW if it drops (interactions run SLOW× slower
// and the timeline is compressed by SLOW× when encoding (smooth ~20 fps result).
const SLOW = 1;
const PORT = Number(process.env.PORT) || 9334;

const CHROME =
  process.env.CHROME_PATH ||
  (process.platform === "win32"
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
    : process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : "google-chrome");

function findFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const pw = path.join(homedir(), "AppData/Local/ms-playwright");
  if (existsSync(pw)) {
    const dir = readdirSync(pw).find((d) => d.startsWith("ffmpeg"));
    if (dir) {
      const exe = readdirSync(path.join(pw, dir)).find((f) => f.startsWith("ffmpeg"));
      if (exe) return path.join(pw, dir, exe);
    }
  }
  return "ffmpeg";
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      return (await res.json()).webSocketDebuggerUrl;
    } catch {
      await sleep(200);
    }
  }
  throw new Error("Chrome did not start");
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      listeners.forEach((fn) => fn(msg));
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return new Promise((resolve) => {
    ws.onopen = () =>
      resolve({
        ws,
        send,
        on: (fn) => {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
      });
  });
}

async function record(cdp, theme, ffmpeg) {
  // Never overwrite a good video with an error page: the store must be up.
  const alive = await fetch(theme.url, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok).catch(() => false);
  if (!alive) throw new Error(`${theme.url} is not running (start the store first)`);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const withTimeout = (p, ms, what) =>
    Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} timed out`)), ms))]);
  // Every call times out, so a hung page fails the take instead of stalling forever.
  const s = (m, p) => withTimeout(cdp.send(m, p, sessionId), 20000, m);
  const evalJs = async (expression, ms = 15000) =>
    (await withTimeout(s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }), ms, "evaluate")).result.value;
  const log = (msg) => console.log(`  · ${theme.id}: ${msg}`);

  await s("Page.enable");
  // Auto-dismiss alert/confirm dialogs so they never block the page.
  const offDialog = cdp.on((msg) => {
    if (msg.sessionId === sessionId && msg.method === "Page.javascriptDialogOpening") {
      s("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
    }
  });
  await s("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  await s("Page.navigate", { url: theme.url });
  await sleep(4000);
  log("loaded");

  // Warm up lazy images, then return to top before recording.
  await evalJs(`(async () => {
    const w = (ms) => new Promise(r => setTimeout(r, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await w(90); }
    window.scrollTo(0, 0); await w(1200); return true;
  })()`, 60000);
  log("warmed up");

  const frames = [];
  const off = cdp.on((msg) => {
    if (msg.sessionId !== sessionId || msg.method !== "Page.screencastFrame") return;
    frames.push({ ts: msg.params.metadata.timestamp, data: msg.params.data });
    s("Page.screencastFrameAck", { sessionId: msg.params.sessionId }).catch(() => {});
  });
  await s("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: WIDTH, maxHeight: HEIGHT, everyNthFrame: 1 });

  const mouse = (type, x, y, extra = {}) =>
    s("Input.dispatchMouseEvent", { type, x, y, button: "none", ...extra });
  const startedAt = Date.now();
  const scrollY = () => evalJs("window.scrollY", 4000).catch(() => -1);
  const maxY = await evalJs("document.documentElement.scrollHeight - window.innerHeight");

  // Hover gently over the hero first so hover effects show.
  for (let i = 0; i <= 30; i += 1) {
    await mouse("mouseMoved", 300 + i * 28, 380 + Math.sin(i / 4) * 60);
    await sleep(60 * SLOW);
  }

  if (theme.mode === "drag" || maxY < 40) {
    // Single-screen / 3D store: drag to look around and back.
    const cy = Math.round(HEIGHT * 0.55);
    await mouse("mouseMoved", 900, cy);
    await s("Input.dispatchMouseEvent", { type: "mousePressed", x: 900, y: cy, button: "left", clickCount: 1 });
    for (let i = 0; i <= 80; i += 1) {
      await s("Input.dispatchMouseEvent", { type: "mouseMoved", x: 900 - i * 7, y: cy, button: "left", buttons: 1 });
      await sleep(45 * SLOW);
    }
    for (let i = 0; i <= 160; i += 1) {
      await s("Input.dispatchMouseEvent", { type: "mouseMoved", x: 340 + i * 7, y: cy, button: "left", buttons: 1 });
      await sleep(45 * SLOW);
    }
    for (let i = 0; i <= 80; i += 1) {
      await s("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1460 - i * 7, y: cy, button: "left", buttons: 1 });
      await sleep(45 * SLOW);
    }
    await s("Input.dispatchMouseEvent", { type: "mouseReleased", x: 900, y: cy, button: "left", clickCount: 1 });
    await sleep(1500 * SLOW);
  } else {
    await sleep(1200 * SLOW);
    // Scroll down with real wheel events (works with Lenis / ScrollTrigger sites).
    const downUntil = Date.now() + 22000 * SLOW;
    while (Date.now() < downUntil && (await scrollY()) < maxY - 4) {
      await mouse("mouseWheel", WIDTH / 2, HEIGHT / 2, { deltaX: 0, deltaY: Math.round(55 / SLOW) });
      await sleep(45);
    }
    await sleep(1600 * SLOW);
    const upUntil = Date.now() + 7000 * SLOW;
    while (Date.now() < upUntil && (await scrollY()) > 2) {
      await mouse("mouseWheel", WIDTH / 2, HEIGHT / 2, { deltaX: 0, deltaY: Math.round(-220 / SLOW) });
      await sleep(40);
    }
    await sleep(1500 * SLOW);
  }

  await s("Page.stopScreencast");
  off();
  offDialog();
  log(`captured ${frames.length} frames`);
  await cdp.send("Target.closeTarget", { targetId });
  if (frames.length < 2) throw new Error("no frames captured");

  // Resample to a constant frame rate and encode.
  const t0 = frames[0].ts;
  const tEnd = frames[frames.length - 1].ts;
  const total = Math.floor(((tEnd - t0) / SLOW) * FPS);
  const out = path.join(outDir, `${theme.id}.webm`);
  // Constant-rate MJPEG stream on disk (some ffmpeg builds only allow file input).
  const tmpDir = await mkdtemp(path.join(tmpdir(), "mm-theme-frames-"));
  const stream = path.join(tmpDir, "frames.mjpeg");
  const decoded = frames.map((f) => Buffer.from(f.data, "base64"));
  const parts = [];
  let fi = 0;
  for (let n = 0; n < total; n += 1) {
    const t = t0 + (n * SLOW) / FPS;
    while (fi + 1 < frames.length && frames[fi + 1].ts <= t) fi += 1;
    parts.push(decoded[fi]);
  }
  await writeFile(stream, Buffer.concat(parts));
  const ff = spawn(ffmpeg, [
    "-y", "-loglevel", "error",
    "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", stream,
    "-vf", "scale=1280:-2",
    "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "38", "-deadline", "good", "-cpu-used", "5", "-threads", "2", "-tile-columns", "0",
    "-pix_fmt", "yuv420p", "-an", out,
  ]);
  ff.stderr.on("data", (d) => process.stderr.write(d));
  await new Promise((resolve, reject) => {
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
  await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  await writeFile(path.join(outDir, `${theme.id}.jpg`), Buffer.from(frames[0].data, "base64"));
  console.log(`✓ ${theme.id}  ${(total / FPS).toFixed(1)}s, ${frames.length} source frames (${Math.round((Date.now() - startedAt) / 1000)}s)`);
}

async function main() {
  const only = process.argv.slice(2);
  const list = only.length ? THEMES.filter((t) => only.includes(t.id)) : THEMES;
  const ffmpeg = findFfmpeg();
  await mkdir(outDir, { recursive: true });
  const profile = await mkdtemp(path.join(tmpdir(), "mm-theme-rec-"));
  const chrome = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--autoplay-policy=no-user-gesture-required",
    // Real GPU for WebGL stores (software GL makes 3D pages crawl in headless)
    "--enable-gpu",
    "--use-angle=d3d11",
    "--ignore-gpu-blocklist",
    "about:blank",
  ]);
  try {
    const cdp = await connect(await getWsUrl());
    for (const theme of list) {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          await record(cdp, theme, ffmpeg);
          break;
        } catch (err) {
          console.error(`✗ ${theme.id} (take ${attempt}): ${err.message}`);
          // Close whatever tab the failed take left open.
          const { targetInfos } = await cdp.send("Target.getTargets").catch(() => ({ targetInfos: [] }));
          for (const t of targetInfos) {
            if (t.type === "page" && t.url !== "about:blank") await cdp.send("Target.closeTarget", { targetId: t.targetId }).catch(() => {});
          }
        }
      }
    }
    cdp.ws.close();
  } finally {
    chrome.kill();
    await sleep(500);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
}

main();
