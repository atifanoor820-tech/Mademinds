/**
 * Rules for storefront code a merchant uploads (Online store → Your code). Files live in object storage under
 * store-code/<store id>/<upload id>/<path>; an upload never changes once it is finished.
 */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CODE_LIMITS = { files: 300, totalBytes: 25 * 1024 * 1024, fileBytes: 3 * 1024 * 1024 };

const CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json",
  txt: "text/plain; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  wasm: "application/wasm",
};

export function codeContentType(path: string): string | null {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return Object.hasOwn(CONTENT_TYPES, ext) ? CONTENT_TYPES[ext] : null;
}

/** Relative path with plain folder and file names only: no "..", hidden files, or characters with a meaning in URLs. */
export function isCodePath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    path.length <= 300 &&
    path.split("/").every((part) => /^[^./\\%?#*:|"<>\x00-\x1f][^/\\%?#*:|"<>\x00-\x1f]{0,119}$/.test(part)) &&
    codeContentType(path) !== null
  );
}

export const codePrefix = (storeId: string, uploadId = "") => `store-code/${storeId}/${uploadId ? `${uploadId}/` : ""}`;

export interface CodeUpload {
  id: string;
  name: string;
  files: number;
  bytes: number;
  uploadedAt: string;
}

function upload(raw: unknown): CodeUpload | null {
  const u = (raw && typeof raw === "object" ? raw : {}) as Partial<CodeUpload>;
  if (typeof u.id !== "string" || !UUID.test(u.id)) return null;
  return {
    id: u.id,
    name: String(u.name || "").slice(0, 120),
    files: Number(u.files) || 0,
    bytes: Number(u.bytes) || 0,
    uploadedAt: String(u.uploadedAt || ""),
  };
}

/** settings.storeCode: `latest` is the last finished upload, `live` the one customers see as the home page (or null). */
export function readStoreCode(settings: unknown): { latest: CodeUpload | null; live: CodeUpload | null } {
  const raw = ((settings as Record<string, unknown>)?.storeCode || {}) as Record<string, unknown>;
  return { latest: upload(raw.latest), live: upload(raw.live) };
}

export function publicStoreCode(settings: unknown): { id: string } | null {
  const { live } = readStoreCode(settings);
  return live && { id: live.id };
}
