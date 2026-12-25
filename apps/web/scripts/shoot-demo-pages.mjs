#!/usr/bin/env node
/**
 * Full-page screenshots of the live demo stores, for the "Store demos" section of the home page and for /themes.
 *
 *   node scripts/shoot-demo-pages.mjs            # all
 *   node scripts/shoot-demo-pages.mjs nikey      # one
 *   node scripts/shoot-demo-pages.mjs nikey-desktop
 *
 * Output: public/home/demos/<id>-desktop.webp (1440 wide, up to 4000 tall) and <id>-mobile.webp (390 wide, up to 2600 tall).
 * Needs Google Chrome (or CHROME_PATH). Run it again after a demo store changes.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const DEMOS = {
  bustaniya: "https://heros-kd3z.vercel.app/bustaniya/",
  holey: "https://heros-kd3z.vercel.app/donuts/",
  nikey: "https://heros-kd3z.vercel.app/nikey/",
  vitrine: "https://heros-kd3z.vercel.app/vitrine/",
  // Not on Vercel any more: start the site first (npm run dev).
  meva: "http://localhost:3000/theme-runtime/meva/index.html",
};
const SIZES = [
  { name: "desktop", width: 1440, height: 900, tall: 4000, mobile: false },
  { name: "mobile", width: 390, height: 844, tall: 2600, mobile: true },
];
// Holey's phone layout needs a little more than 390px, or its right edge is cut off. The picture is still saved 390 wide.
const WIDER = { "holey-mobile": { width: 430, height: 930, tall: 2866 } };
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/home/demos");
mkdirSync(out, { recursive: true });

const profile = mkdtempSync(path.join(tmpdir(), "demo-shots-"));
const chrome = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars",
  "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required", "about:blank",
]);
const browser = await new Promise((resolve) => {
  let text = "";
  chrome.stderr.on("data", (chunk) => {
    text += chunk;
    const found = text.match(/ws:\/\/\S+/);
    if (found) resolve(found[0]);
  });
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function shoot(id, size) {
  const base = `http://127.0.0.1:${new URL(browser).port}`;
  const tab = await (await fetch(`${base}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve) => { ws.onopen = resolve; });
  let last = 0;
  const waiting = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    waiting.get(message.id)?.(message.result);
    waiting.delete(message.id);
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    waiting.set(++last, resolve);
    ws.send(JSON.stringify({ id: last, method, params }));
  });
  const run = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.value;

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.mobile });
  await send("Page.navigate", { url: DEMOS[id] });
  await sleep(5000);
  // Some stores open on a loading screen that is one window tall.
  for (let i = 0; i < 12 && (await run("document.documentElement.scrollHeight")) <= size.height; i++) await sleep(1000);
  // One screen at a time, like a visitor: several sections only draw their pictures while they are in view.
  const height = Math.min(await run("document.documentElement.scrollHeight"), size.tall);
  // A first pass down the page starts every download; then wait for them.
  for (let y = 0; y < height; y += size.height / 2) {
    await run(`window.scrollTo({ top: ${y}, behavior: "instant" })`);
    await sleep(250);
  }
  for (let i = 0; i < 20 && (await run("[...document.images].some((img) => img.currentSrc && !img.complete)")); i++) await sleep(500);
  const tiles = [];
  for (let top = 0; top < height; top += size.height) {
    const y = Math.min(top, Math.max(0, height - size.height));
    await run(`window.scrollTo({ top: ${y}, behavior: "instant" })`);
    await sleep(1500);
    if (top) {
      // The header, cart bubble and other parts that stay on screen belong to the first screen only.
      await run(`for (const el of document.querySelectorAll("body *")) if (getComputedStyle(el).position === "fixed") el.style.setProperty("visibility", "hidden", "important")`);
      await sleep(150);
    }
    const shot = await send("Page.captureScreenshot", { format: "png" });
    tiles.push({ input: await sharp(Buffer.from(shot.data, "base64")).resize(size.width, size.height).toBuffer(), left: 0, top: y });
  }
  const page = await sharp({ create: { width: size.width, height, channels: 3, background: "#ffffff" } }).composite(tiles).png().toBuffer();
  const file = path.join(out, `${id}-${size.name}.webp`);
  const done = await sharp(page).resize(size.mobile ? 390 : 1440).webp({ quality: 74 }).toFile(file);
  console.log(`${id} ${size.name}: ${done.width}x${done.height}, ${Math.round(done.size / 1024)} KB`);
  ws.close();
  await fetch(`${base}/json/close/${tab.id}`);
}

try {
  const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DEMOS);
  for (const id of Object.keys(DEMOS)) {
    for (const size of SIZES) {
      const key = `${id}-${size.name}`;
      if (wanted.includes(id) || wanted.includes(key)) await shoot(id, { ...size, ...WIDER[key] });
    }
  }
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
