const PLACEHOLDER_ASSET_PATHS = new Set(["/brand-mark.svg", "/mark.png"]);

export function isPlaceholderAsset(url) {
  const clean = String(url || "").trim();
  if (!clean) return true;
  if (PLACEHOLDER_ASSET_PATHS.has(clean)) return true;
  if (/example\.com|yourbrand\.com/i.test(clean)) return true;
  return false;
}

export function resolveRealAssetUrl(url) {
  return isPlaceholderAsset(url) ? "" : String(url || "").trim();
}

export function isSampleProduct(product) {
  const title = String(product?.title || product?.name || "").trim();
  if (!title) return true;
  if (/^(widget,\s*pro|verification\s+jacket|cloud\s+software\s+license\s+p1dig)/i.test(title)) {
    return true;
  }
  if (/p1dig-|csv-[a-z0-9]{4}|phase0|phase1/i.test(title)) {
    return true;
  }
  return false;
}

export function getRealProductImages(product) {
  const candidates = [
    ...(Array.isArray(product?.images) ? product.images : []),
    ...(Array.isArray(product?.mediaUrls) ? product.mediaUrls : []),
    product?.primaryImage,
    product?.image,
  ];
  const seen = new Set();
  const out = [];
  for (const item of candidates) {
    const clean = resolveRealAssetUrl(item);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}
