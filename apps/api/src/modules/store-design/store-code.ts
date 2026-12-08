import { BadRequestException } from "@nestjs/common";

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

export const GITHUB_NAME = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
export const GITHUB_REF = /^(?!.*(?:\.\.|\/\/))[A-Za-z0-9_][A-Za-z0-9._/-]{0,199}$/;
export const REPO_ZIP_BYTES = 60 * 1024 * 1024;

/** Downloads from GitHub's own zip address only, without a login, so private repositories stay out of reach. */
export async function downloadRepo(owner: string, repo: string, ref: string, maxBytes = REPO_ZIP_BYTES): Promise<Buffer> {
  const failed = "GitHub did not answer. Please try again in a minute.";
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    const res = await fetch(`https://codeload.github.com/${owner}/${repo}/zip/${ref}`, { redirect: "error", signal: AbortSignal.timeout(60_000) });
    if (res.status === 404) throw new BadRequestException("GitHub has no public repository or branch at this link. Check the link, and that the repository is public.");
    if (!res.ok || !res.body) throw new BadRequestException(failed);
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > maxBytes) throw new BadRequestException(`This repository is larger than ${Math.round(maxBytes / 1024 / 1024)} MB. Upload only the website as a .zip instead.`);
      chunks.push(Buffer.from(chunk));
    }
  } catch (e) {
    throw e instanceof BadRequestException ? e : new BadRequestException(failed);
  }
  return Buffer.concat(chunks);
}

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
