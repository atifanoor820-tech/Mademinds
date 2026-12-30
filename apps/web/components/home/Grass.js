"use client";

import { useEffect, useRef, useState } from "react";
import { whenNear } from "../../lib/whenIdle";
import { ASSETS } from "./homeContent";
import { clamp } from "./hooks";

/*
 * Grass pictures come on flat #0047FF. It is removed on a 2D canvas: d = b - max(r, g), alpha = 1 - smoothstep(.05, .26, d), b no higher than max(r, g) + .02.
 * That formula misses blue behind thin orange strands (they turn purple). Grass never has more blue than green, so any
 * extra blue is background showing through: it is taken out of the colour and the pixel made that much clearer.
 */
const BLUE_SHARE = 0.722; // b - g of the pure background: 1 - 0x47 / 255

function loadPicture(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Grass picture did not load: ${src}`));
    img.src = src;
  });
}

export function keyImage(img) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = picture.data;
  for (let i = 0; i < px.length; i += 4) {
    let r = px[i] / 255;
    let g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    if (b <= g) continue;
    const d = b - Math.max(r, g);
    const t = clamp((d - 0.05) / 0.21);
    const mixed = clamp((b - g) / BLUE_SHARE, 0, 0.9);
    const alpha = Math.min(1 - t * t * (3 - 2 * t), 1 - mixed);
    r = clamp(r / (1 - mixed));
    g = clamp((g - 0.278 * mixed) / (1 - mixed));
    px[i] = r * 255;
    px[i + 1] = g * 255;
    px[i + 2] = clamp(Math.min((b - mixed) / (1 - mixed), Math.max(r, g) + 0.02)) * 255;
    px[i + 3] = alpha * 255;
  }
  ctx.putImageData(picture, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("Could not cut out the grass"))), "image/png")
  );
}

// One cut-out per picture, kept for the life of the tab.
const cutOuts = new Map();
function cutOut(src) {
  if (!cutOuts.has(src)) {
    const job = loadPicture(src)
      .then((img) => new Promise((resolve) => {
        const run = () => resolve(img);
        if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
        else setTimeout(run, 50);
      }))
      .then(keyImage);
    job.catch(() => cutOuts.delete(src));
    cutOuts.set(src, job);
  }
  return cutOuts.get(src);
}

/** Plain hills drawn with CSS, for an empty grass slot or a browser without WebGL. */
export function HillsFallback() {
  return (
    <div className="hm-hills" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}

/** A cut-out grass picture along the bottom of its (positioned) parent. Shifts with the parent's --px. */
export function GrassImage({ src, className = "" }) {
  const ref = useRef(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    if (!src) return undefined;
    let alive = true;
    const cancel = whenNear(ref.current, () => {
      cutOut(src)
        .then((result) => alive && setUrl(result))
        .catch(() => alive && setFailed(true));
    }, "900px");
    return () => {
      alive = false;
      cancel();
    };
  }, [src]);

  return (
    <div ref={ref} className={`hm-grass ${className}`} data-ready={url || failed ? "" : undefined} aria-hidden="true">
      {failed ? <HillsFallback /> : url ? <div className="hm-grass__picture" style={{ backgroundImage: `url(${url})` }} /> : null}
    </div>
  );
}
