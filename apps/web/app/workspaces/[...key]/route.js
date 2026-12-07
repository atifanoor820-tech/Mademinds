import { internalApiUrl } from "../../../lib/internalApi.js";

export const runtime = "nodejs";

/*
 * Uploaded images are saved as `/workspaces/<ws>/stores/<store>/<folder>/<file>` when the R2 bucket has
 * no public URL (R2_PUBLIC_BASE_URL). Serve them from the bucket through the API so those saved URLs
 * render on the storefront and in the admin.
 */
export async function GET(request, context) {
  const { key = [] } = await context.params;
  const objectKey = ["workspaces", ...key].join("/");
  let upstream;
  try {
    upstream = await fetch(`${internalApiUrl()}/api/v1/public/media?key=${encodeURIComponent(objectKey)}`, {
      signal: request.signal,
    });
  } catch {
    return new Response("Image service unavailable", { status: 502 });
  }
  if (!upstream.ok) return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
