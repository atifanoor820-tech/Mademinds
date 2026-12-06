import { apiFetch, extractApiError } from "./apiClient";
import { compressImageForUpload, readJsonSafe } from "./imageUpload";

const R2_MIMES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/avif"]);

/**
 * Uploads an image via Cloudflare R2 (`/api/v1/uploads/images`) when configured,
 * and falls back cleanly to the authenticated workspace asset store (`/api/brand-assets`)
 * for local environments or SVG/ICO brand assets.
 */
export async function uploadBrandImage(file) {
  if (!file) throw new Error("Select an image file to upload.");
  file = await compressImageForUpload(file);
  const mime = String(file.type || "").toLowerCase();

  if (R2_MIMES.has(mime)) {
    const r2Form = new FormData();
    r2Form.append("files", file, file.name || "brand-asset.png");
    const r2Res = await apiFetch("/api/v1/uploads/images", {
      method: "POST",
      body: r2Form,
    });
    if (r2Res.ok) {
      const json = await r2Res.json().catch(() => ({}));
      if (json?.url || json?.urls?.[0]) return json.url || json.urls[0];
    } else if (r2Res.status !== 503) {
      const errJson = await readJsonSafe(r2Res);
      throw new Error(extractApiError(errJson, "Unable to upload image."));
    }
  }

  const localForm = new FormData();
  localForm.append("file", file, file.name || "asset");
  const localRes = await fetch("/api/brand-assets", {
    method: "POST",
    credentials: "include",
    body: localForm,
  });
  const localJson = await readJsonSafe(localRes);
  if (!localRes.ok || !localJson?.url) {
    throw new Error(extractApiError(localJson, "Unable to upload image."));
  }
  return localJson.url;
}
