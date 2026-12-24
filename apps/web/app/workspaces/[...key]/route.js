import { internalApiUrl } from "../../../lib/internalApi.js";
import { IMAGE_WIDTHS } from "../../../lib/storeImage.js";
import { shrinkImage } from "../../../lib/shrinkImage.js";

export const runtime = "nodejs";

/*
 * Uploaded images are saved as `/workspaces/<ws>/stores/<store>/<folder>/<file>` in the R2 bucket. This serves them
 * through the API: the original (when the bucket has no public URL, R2_PUBLIC_BASE_URL) and, with ?w=, a smaller
 * WebP copy for the storefront. A file never changes under its name, so browsers and the CDN keep every size.
 */
const headers = {
  "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
  "X-Content-Type-Options": "nosniff",
  // Public pictures. Themes with 3D scenes and uploaded store code need this to draw them.
  "Access-Control-Allow-Origin": "*",
};

export async function GET(request, context) {
  const { key = [] } = await context.params;
  const objectKey = ["workspaces", ...key].join("/");
  const width = Number(new URL(request.url).searchParams.get("w"));
  let upstream;
  try {
    upstream = await fetch(`${internalApiUrl()}/api/v1/public/media?key=${encodeURIComponent(objectKey)}`, {
      signal: request.signal,
    });
  } catch {
    return new Response("Image service unavailable", { status: 502 });
  }
  if (!upstream.ok) return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });
  const type = upstream.headers.get("content-type") || "application/octet-stream";
  if (IMAGE_WIDTHS.includes(width)) {
    const original = Buffer.from(await upstream.arrayBuffer());
    const small = await shrinkImage(original, width);
    return new Response(small || original, { status: 200, headers: { ...headers, "Content-Type": small ? "image/webp" : type } });
  }
  return new Response(upstream.body, { status: 200, headers: { ...headers, "Content-Type": type } });
}
