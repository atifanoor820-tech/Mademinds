"use client";

import { useCallback, useEffect, useState } from "react";
import { getRealProductImages } from "../../lib/brandHelpers";

/*
 * Per-store shopping cart kept in localStorage. Prices here are only for display —
 * the server re-prices everything (cart/preview, checkout), so a tampered cart can't change totals.
 */

const KEY = (slug) => `mm-cart:${slug}`;
const EVENT = "mm-cart-change";
const MAX_LINES = 50;

export function readCart(slug) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY(slug)) || "[]");
    return Array.isArray(parsed) ? parsed.filter((l) => l && l.productId && Number(l.quantity) > 0) : [];
  } catch {
    return [];
  }
}

function writeCart(slug, lines) {
  try {
    window.localStorage.setItem(KEY(slug), JSON.stringify(lines.slice(0, MAX_LINES)));
  } catch {
    // storage unavailable
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { slug } }));
}

const lineKey = (l) => `${l.productId}:${l.variantId || ""}`;

/** Cart line for a product of the public API and the chosen variant (or null). */
export function cartLine(product, variant) {
  return {
    productId: product.id,
    variantId: variant?.id || null,
    slug: product.slug,
    title: product.title,
    variantTitle: variant && (product.variants || []).length > 1 ? variant.title : "",
    image: variant?.imageUrl || getRealProductImages(product)[0] || "",
    priceMinor: Number(variant?.priceMinor ?? product.priceMinor ?? 0),
    maxQty: Number((variant || product).availableStock || 0),
    weightGrams: Number(variant?.weightGrams ?? product.weightGrams ?? 0) || 0,
  };
}

/** Cart asked for by uploaded code: [{ productId, variantId, quantity }]. Only products this store sells get in. */
export function cartFrom(wanted, current, products) {
  const lines = new Map();
  for (const w of Array.isArray(wanted) ? wanted.slice(0, MAX_LINES) : []) {
    const quantity = Math.floor(Number(w?.quantity));
    if (!(quantity > 0)) continue;
    const k = lineKey(w);
    const product = products.find((p) => p.id === w.productId);
    const variant = product?.variants?.find((v) => v.id === w.variantId) || null;
    const line = current.find((l) => lineKey(l) === k) || (product && (variant || !w.variantId) ? cartLine(product, variant) : null);
    if (line) lines.set(k, { ...line, quantity: Math.min(quantity, Number(line.maxQty) || 200, 200) });
  }
  return [...lines.values()];
}
export const replaceCart = (slug, wanted, products) => writeCart(slug, cartFrom(wanted, readCart(slug), products));

/** Lines with today's price and stock of the open catalog; the saved ones may be old or in another currency. */
export function freshLines(lines, products = []) {
  return lines.map((l) => {
    const product = products.find((p) => p.id === l.productId);
    const variant = product?.variants?.find((v) => v.id === l.variantId) || null;
    return product && (variant || !l.variantId) ? { ...l, ...cartLine(product, variant), quantity: l.quantity } : l;
  });
}

export function useStoreCart(slug) {
  const [lines, setLines] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setLines(readCart(slug));
    sync();
    setReady(true);
    const onChange = (e) => {
      if (!e.detail || e.detail.slug === slug) sync();
    };
    const onStorage = (e) => {
      if (e.key === KEY(slug)) sync();
    };
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [slug]);

  /** line: { productId, variantId, slug, title, variantTitle, image, priceMinor, maxQty } */
  const add = useCallback(
    (line, qty = 1) => {
      const current = readCart(slug);
      const k = lineKey(line);
      const existing = current.find((l) => lineKey(l) === k);
      const cap = Math.max(1, Math.min(200, Number(line.maxQty) || 200));
      if (existing) {
        existing.quantity = Math.min(cap, existing.quantity + qty);
        Object.assign(existing, { ...line, quantity: existing.quantity });
      } else {
        current.push({ ...line, quantity: Math.min(cap, qty) });
      }
      writeCart(slug, current);
    },
    [slug],
  );

  const setQty = useCallback(
    (line, qty) => {
      const k = lineKey(line);
      const next = readCart(slug)
        .map((l) => (lineKey(l) === k ? { ...l, quantity: Math.max(0, Math.min(Number(l.maxQty) || 200, qty)) } : l))
        .filter((l) => l.quantity > 0);
      writeCart(slug, next);
    },
    [slug],
  );

  const remove = useCallback((line) => writeCart(slug, readCart(slug).filter((l) => lineKey(l) !== lineKey(line))), [slug]);
  const clear = useCallback(() => writeCart(slug, []), [slug]);

  const count = lines.reduce((s, l) => s + Number(l.quantity || 0), 0);
  const subtotalMinor = lines.reduce((s, l) => s + Number(l.priceMinor || 0) * Number(l.quantity || 0), 0);

  return { lines, ready, count, subtotalMinor, add, setQty, remove, clear };
}
