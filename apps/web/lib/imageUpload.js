"use client";

// Vercel serverless functions reject request bodies above 4.5 MB with a plain-text
// "Request Entity Too Large" (413) before our API ever sees them. Every /api/v1 call
// goes through the Next.js proxy function, so uploads must stay safely below that.
export const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const COMPRESS_ABOVE_BYTES = 1.5 * 1024 * 1024;
const MAX_SIDE = 2400;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not read ${file.name}.`));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

/**
 * Shrinks large photos (max 2400px side, WebP/JPEG) so each upload request stays under
 * the hosting body limit. Small files are returned untouched.
 */
export async function compressImageForUpload(file) {
  if (!file || !String(file.type || "").startsWith("image/")) return file;
  if (file.type === "image/svg+xml" || file.type === "image/gif") return file;

  let img;
  try {
    img = await loadImage(file);
  } catch {
    return file;
  }
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  if (file.size <= COMPRESS_ABOVE_BYTES && Math.max(w0, h0) <= MAX_SIDE) return file;

  const scale = Math.min(1, MAX_SIDE / Math.max(w0, h0));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w0 * scale));
  canvas.height = Math.max(1, Math.round(h0 * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const baseName = (file.name || "photo").replace(/\.[a-z0-9]+$/i, "");
  for (const quality of [0.86, 0.78, 0.68, 0.58]) {
    let blob = await canvasToBlob(canvas, "image/webp", quality);
    let type = "image/webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", quality);
      type = "image/jpeg";
    }
    if (blob && blob.size <= MAX_REQUEST_BYTES) {
      if (blob.size >= file.size && file.size <= MAX_REQUEST_BYTES) return file;
      return new File([blob], `${baseName}.${type === "image/webp" ? "webp" : "jpg"}`, {
        type,
        lastModified: Date.now(),
      });
    }
  }
  return file;
}

/**
 * Parses a fetch Response as JSON without throwing on plain-text gateway errors
 * (413 / 502 / 504 from the host), turning them into a readable { error } payload.
 */
export async function readJsonSafe(response) {
  const text = await response.text().catch(() => "");
  if (text) {
    try {
      return JSON.parse(text);
    } catch {
      // fall through to the friendly message below
    }
  }
  if (response.status === 413) {
    return { error: "This image is too large to upload. Please use a photo under 4 MB." };
  }
  if (response.status === 504) {
    return { error: "The server took too long to respond. Please try again." };
  }
  const snippet = text.trim().slice(0, 140);
  return { error: snippet || `Request failed (HTTP ${response.status}).` };
}
