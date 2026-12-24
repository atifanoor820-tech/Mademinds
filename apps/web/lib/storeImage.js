/*
 * Smaller copies of the photos on a store. Uploaded photos are saved up to 2400 pixels wide; a phone needs a fraction
 * of that. app/workspaces/[...key]/route.js makes the sizes below; photos from other places are shown as they are.
 */
export const IMAGE_WIDTHS = [160, 320, 480, 640, 960, 1280, 1600];

const UPLOAD_RX = /^\/workspaces\/[\w-]+\/stores\/[\w-]+\/[\w-]+\/[\w.-]+\.(jpe?g|png|webp|avif)$/i;
let bases = [];
/** Addresses uploaded photos can start with, from the store's public data. */
export const setMediaBases = (list) => {
  bases = Array.isArray(list) ? list.filter((b) => typeof b === "string") : [];
  if (typeof window !== "undefined") window.MMPhoto = sized; // for the shared components, themes/mm-components.js
};

/** "/workspaces/…" of an uploaded photo, or "" for any other picture. */
export function uploadPath(url, from = bases) {
  const src = String(url || "");
  const base = from.find((b) => b && src.startsWith(`${b}/workspaces/`)) || "";
  const path = src.slice(base.length);
  return UPLOAD_RX.test(path) ? path : "";
}

/** The photo at the first width that is large enough. */
export function sized(url, width) {
  const path = uploadPath(url);
  return path ? `${path}?w=${IMAGE_WIDTHS.find((w) => w >= width) || IMAGE_WIDTHS.at(-1)}` : url;
}

/**
 * Attributes for an <img>. `sizes`: how wide it is shown, as in HTML. Photos load when they come near the screen;
 * `first` is for the main photo at the top of a page, which has to come at once.
 */
export function photo(url, { sizes = "50vw", max = 960, first = false } = {}) {
  const path = uploadPath(url);
  const widths = IMAGE_WIDTHS.filter((w) => w <= max);
  return {
    ...(first ? { loading: "eager", fetchPriority: "high" } : { loading: "lazy" }),
    decoding: "async",
    ...(path ? { sizes, srcSet: widths.map((w) => `${path}?w=${w} ${w}w`).join(", ") } : {}),
    src: path ? sized(url, max) : url,
  };
}
