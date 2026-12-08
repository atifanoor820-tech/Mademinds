"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages } from "../../lib/brandHelpers";
import { CARD_WIDTH } from "../../lib/storeCard";

const SCRIPT = "/theme-runtime/mm-components.js";
let loading = null;

/** The component library shared with the themes (themes/mm-components.js). */
export function loadComponents() {
  if (window.MMComponents) return Promise.resolve(window.MMComponents);
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.onload = () => resolve(window.MMComponents);
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("components did not load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** A product of the public store API in the form the library takes. */
export const libraryProduct = (p, base) => ({
  id: p.id,
  name: p.title,
  price: Number(p.price || 0),
  compare: Number(p.compareAtPrice) > Number(p.price) ? Number(p.compareAtPrice) : 0,
  images: getRealProductImages(p),
  url: `${base}/products/${encodeURIComponent(p.slug || p.id)}`,
  raw: p,
});

/** The picture of a card only, without its link. `product` is a libraryProduct. */
export function CardFace({ card, product, currency, onFail }) {
  const host = useRef(null);
  const [lib, setLib] = useState(() => (typeof window === "undefined" ? null : window.MMComponents || null));
  useEffect(() => {
    let alive = true;
    loadComponents().then((l) => alive && setLib(() => l), () => alive && onFail?.());
    return () => {
      alive = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- loaded once
  useLayoutEffect(() => {
    if (lib) lib.fillCard(host.current, product, card, (n) => formatTenantMoney(Number(n || 0), currency));
  }, [lib, card, product, currency]);
  // Keeps the space until the library is there, so the page does not jump.
  const wait = lib ? undefined : { aspectRatio: `${CARD_WIDTH} / ${(card.mode === "draw" && card.draw.h) || 400}` };
  return <div ref={host} style={wait} />;
}

/** Product card the merchant drew or wrote in the store editor. `fallback` is shown if it cannot be loaded. */
export default function StoreOwnCard({ card, product, base, currency, fallback }) {
  const [failed, setFailed] = useState(false);
  const item = useRef(null);
  if (item.current?.raw !== product) item.current = libraryProduct(product, base);
  if (failed) return fallback;
  return (
    <Link
      href={item.current.url}
      className="sfOwnCard"
      data-code={card.mode === "code" ? "" : undefined}
      aria-label={`${product.title}, ${formatTenantMoney(item.current.price, currency)}`}
    >
      <CardFace card={card} product={item.current} currency={currency} onFail={() => setFailed(true)} />
    </Link>
  );
}
