"use client";

import { useEffect, useRef } from "react";
import { CODE_SANDBOX } from "../../lib/storeCode";
import { readCart, replaceCart } from "./storeCart";

/** Address inside the store for a path asked for by uploaded code, or "" when it points anywhere else. */
export function storePath(base, path, origin) {
  if (typeof path !== "string" || !/^\/(?![/\\])/.test(path)) return "";
  const url = new URL(base + path, origin);
  return url.origin === origin && (url.pathname === base || url.pathname.startsWith(`${base}/`)) ? url.pathname + url.search + url.hash : "";
}

/**
 * The merchant's uploaded code in its sandbox. It asks for the cart and for store pages by message (themes/mm-code.js);
 * cart lines are rebuilt from the store's own products, so the code only decides what is in the cart and how many.
 * In the dashboard preview (no `cart`) nothing is saved and links to store pages are reported to `onLink`.
 */
export default function StoreCodeFrame({ storeId, uploadId, title, base = "", cart = "", products = [], query = "", onLink, style }) {
  const frame = useRef(null);
  const live = useRef({});
  live.current = { products, onLink };

  useEffect(() => {
    const onMessage = (e) => {
      if (!frame.current || e.source !== frame.current.contentWindow || !e.data) return;
      if (e.data.type === "mm-code-ready") {
        e.source.postMessage({ type: "mm-code-cart", lines: cart ? readCart(cart) : [] }, "*");
      } else if (e.data.type === "mm-code-cart") {
        if (cart) replaceCart(cart, e.data.lines, live.current.products);
      } else if (e.data.type === "mm-code-go") {
        if (live.current.onLink) return live.current.onLink(String(e.data.path));
        const to = storePath(base, e.data.path, window.location.origin);
        if (to) window.location.assign(to);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [base, cart]);

  return (
    <iframe ref={frame} src={`/store-code/${storeId}/${uploadId}/index.html${query ? `?${query}` : ""}`} title={title} sandbox={CODE_SANDBOX} allow="fullscreen" style={{ border: 0, display: "block", background: "#fff", ...style }} />
  );
}
