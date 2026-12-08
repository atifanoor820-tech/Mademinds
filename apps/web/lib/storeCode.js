/*
 * Storefront code a merchant uploads (Online store → Your code). The browser unpacks and checks it here, then sends the
 * files to the API, which checks them again (apps/api/src/modules/store-design/store-code.ts holds the same limits).
 */
export const CODE_LIMITS = { files: 300, totalBytes: 25 * 1024 * 1024, fileBytes: 3 * 1024 * 1024 };
const TYPES = new Set(
  "html htm css js mjs json webmanifest txt svg png jpg jpeg gif webp avif ico woff woff2 ttf otf mp4 webm mp3 glb gltf wasm".split(" "),
);
const JUNK = /(^|\/)(__MACOSX|node_modules|\.[^/]*)(\/|$)|(^|\/)(Thumbs\.db|desktop\.ini)$|\.map$/i;
const PART = /^[^./\\%?#*:|"<>\x00-\x1f][^/\\%?#*:|"<>\x00-\x1f]{0,119}$/;

/** Sandbox of uploaded code: no allow-same-origin, so it never gets the rights of the site it is shown on. */
export const CODE_SANDBOX =
  "allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads allow-top-navigation-to-custom-protocols";

/** JSON inside <script>: never let data close the tag or open a comment. */
export const safeJson = (value) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/\u2028|\u2029/g, " ");

export const isWantedFile = (path) => !JUNK.test(path) && TYPES.has(path.slice(path.lastIndexOf(".") + 1).toLowerCase());

const folderOf = (path) => path.slice(0, path.lastIndexOf("/") + 1);
const mb = (bytes) => `${Math.round(bytes / 1024 / 1024)} MB`;

/** Built sites point at "/assets/app.js"; the upload is not at the root of the domain, so those become relative. */
function relativePaths(path, text, has) {
  const up = "../".repeat(path.split("/").length - 1) || "./";
  const fix = (url) => {
    const file = url.replace(/[?#].*$/, "").slice(1);
    if (file === "") return url;
    let name = file;
    try {
      name = decodeURIComponent(file);
    } catch {
      // not encoded
    }
    return has(name) ? up + url.slice(1) : url;
  };
  const css = (s) => s.replace(/(url\(\s*["']?|@import\s+["'])(\/(?!\/)[^"')]+)/gi, (_, a, url) => a + fix(url));
  if (/\.css$/i.test(path)) return css(text);
  return css(text)
    .replace(/(\s(?:src|href|poster|data-src)\s*=\s*["'])(\/(?!\/)[^"']*)/gi, (_, a, url) => a + fix(url))
    .replace(/(\ssrcset\s*=\s*["'])([^"']+)/gi, (_, a, set) => a + set.replace(/(^|,\s*)(\/(?!\/)[^\s,]+)/g, (__, b, url) => b + fix(url)));
}

/**
 * files: [{ path, bytes: Uint8Array }] as unpacked → { files, skipped } ready to upload, with index.html at the top.
 * Throws an Error with a message for the merchant when this cannot be a storefront.
 */
export function prepareCode(files) {
  const clean = files.map((f) => ({ ...f, path: f.path.replace(/\\/g, "/").replace(/^(\.?\/)+/, "") })).filter((f) => f.path && !f.path.endsWith("/"));
  const wanted = clean.filter((f) => !JUNK.test(f.path));
  const homes = wanted.filter((f) => /(^|\/)index\.html$/i.test(f.path)).sort((a, b) => a.path.split("/").length - b.path.split("/").length);
  if (!homes.length) throw new Error("There is no index.html in your upload. That file is your home page.");

  // A project folder (package.json) is source code; what a browser can show is in its build folder.
  let root = folderOf(homes[0].path);
  if (wanted.some((f) => f.path === `${root}package.json`)) {
    const built = homes.find((f) => new RegExp(`^(dist|build|out)/index\\.html$`, "i").test(f.path.slice(root.length)));
    if (built) root = folderOf(built.path);
    else if (wanted.some((f) => f.path.startsWith(root) && /\.(jsx|tsx?|vue|svelte)$/i.test(f.path)))
      throw new Error('This is the source code of a project. Run "npm run build" first, then import the folder it makes (dist, build or out).');
  }

  const inside = wanted.filter((f) => f.path.startsWith(root)).map((f) => ({ ...f, path: f.path.slice(root.length) }));
  const good = (f) => isWantedFile(f.path) && f.path.length <= 300 && f.path.split("/").every((p) => PART.test(p));
  const skipped = inside.filter((f) => !good(f)).map((f) => f.path);
  const kept = inside.filter(good);
  const home = kept.find((f) => /^index\.html$/i.test(f.path));
  if (home) home.path = "index.html";

  const big = kept.find((f) => f.bytes.length > CODE_LIMITS.fileBytes);
  if (big) throw new Error(`"${big.path}" is larger than ${mb(CODE_LIMITS.fileBytes)}. Make it smaller, or link to it from another site.`);
  if (kept.length > CODE_LIMITS.files) throw new Error(`Your upload has ${kept.length} files. The most is ${CODE_LIMITS.files}.`);
  const total = kept.reduce((sum, f) => sum + f.bytes.length, 0);
  if (total > CODE_LIMITS.totalBytes) throw new Error(`Your upload is ${mb(total)}. The most is ${mb(CODE_LIMITS.totalBytes)}.`);

  const names = new Set(kept.map((f) => f.path));
  return {
    skipped,
    files: kept.map((f) => {
      if (!/\.(html?|css)$/i.test(f.path)) return f;
      const text = new TextDecoder().decode(f.bytes);
      const next = relativePaths(f.path, text, (name) => names.has(name));
      return next === text ? f : { ...f, bytes: new TextEncoder().encode(next) };
    }),
  };
}

/** Link to a public repository, branch or folder → { owner, repo, ref, folder, label }, or null. */
export function parseGithub(link) {
  const text = String(link || "").trim().replace(/[?#].*$/, "");
  const path = text.replace(/^git@github\.com:/i, "").replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "");
  if (/^[a-z]+:|\\/i.test(path)) return null;
  let parts;
  try {
    parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  const [owner, rawRepo = "", kind, ref = "", ...folder] = parts;
  const repo = rawRepo.replace(/\.git$/i, "");
  const name = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
  if (!name.test(owner || "") || !name.test(repo)) return null;
  if (kind && (kind !== "tree" || !ref)) return null;
  return { owner, repo, ref: ref || "HEAD", folder: folder.join("/"), label: [`${owner}/${repo}`, ref && `tree/${ref}`, ...folder].filter(Boolean).join("/") };
}

/** Groups files so that each request stays small enough for every host (about 4 MB as base64). */
export function batches(files, size = CODE_LIMITS.fileBytes) {
  const out = [];
  let room = 0;
  for (const f of files) {
    if (!out.length || f.bytes.length > room) {
      out.push([]);
      room = size;
    }
    out[out.length - 1].push(f);
    room -= f.bytes.length;
  }
  return out;
}

/** The store's data and mm-code.js go before anything of the uploaded page. */
export function withStoreData(html, data) {
  const head = [
    `<script>window.__MM_DATA__=${safeJson(data)};</script>`,
    `<script src="/theme-runtime/mm-code.js"></script>`,
    `<script src="/theme-runtime/mm-bridge.js"></script>`,
  ].join("");
  const at = html.match(/<head(\s[^>]*)?>/i) || html.match(/<html(\s[^>]*)?>/i) || html.match(/<!doctype[^>]*>/i);
  const end = at ? at.index + at[0].length : 0;
  return html.slice(0, end) + head + html.slice(end);
}
