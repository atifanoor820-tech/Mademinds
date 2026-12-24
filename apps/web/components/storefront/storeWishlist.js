"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { t } from "../../lib/storeI18n";
import { pageSettings } from "../../lib/storePages";
import { readCustomerToken, visitorId } from "../../lib/storeVisitor";

/*
 * Products a shopper saved. A guest's list lives in this browser (the server only keeps a copy for the seller's report).
 * After signing in the list moves into the account and is the same on every device; signing out empties it here.
 */
const KEY = (slug) => `mm-wishlist:${slug}`;
const EVENT = "mm-wishlist-change";
const MAX = 200;
const EMPTY = { account: false, ids: [] };
const last = {}; // slug → number of the newest request, so an older answer cannot undo a newer click
const synced = {}; // slug → token the list was loaded for on this page

export function readWishlist(slug) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY(slug)) || "null");
    return Array.isArray(saved?.ids) ? { account: saved.account === true, ids: saved.ids.filter((id) => typeof id === "string").slice(0, MAX) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function writeWishlist(slug, list) {
  try {
    window.localStorage.setItem(KEY(slug), JSON.stringify(list));
  } catch {
    // storage unavailable
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: slug }));
}

async function send(slug, change) {
  const turn = (last[slug] = (last[slug] || 0) + 1);
  const token = readCustomerToken(slug);
  const visitor = visitorId();
  try {
    const res = await fetch(`/api/v1/public/store/${encodeURIComponent(slug)}/wishlist`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(token ? { "x-customer-token": token } : {}) },
      body: JSON.stringify({ ...change, ...(visitor ? { visitorId: visitor } : {}) }),
    });
    if (!res.ok) return false;
    const answer = await res.json();
    if (turn === last[slug] && answer.account && token === readCustomerToken(slug)) writeWishlist(slug, { account: true, ids: answer.productIds });
    return answer.account;
  } catch {
    return false; // offline: the list stays in this browser
  }
}

/** Once per page and sign-in: brings the account's list here, with what was saved before signing in. */
export function syncWishlist(slug) {
  const token = readCustomerToken(slug);
  const mine = readWishlist(slug);
  if (!token) {
    if (mine.account) writeWishlist(slug, EMPTY); // signed out
    synced[slug] = "";
    return;
  }
  if (synced[slug] === token) return;
  synced[slug] = token;
  send(slug, mine.account ? {} : { add: mine.ids });
}

export function toggleWishlist(slug, productId) {
  const { account, ids } = readWishlist(slug);
  const saved = ids.includes(productId);
  writeWishlist(slug, { account, ids: saved ? ids.filter((id) => id !== productId) : [productId, ...ids].slice(0, MAX) });
  send(slug, saved ? { remove: [productId] } : { add: [productId] });
  return !saved;
}

export function useWishlist(slug) {
  const [ids, setIds] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const read = () => setIds(readWishlist(slug).ids);
    const onChange = (e) => (e.type === EVENT ? e.detail === slug : e.key === KEY(slug)) && read();
    read();
    setReady(true);
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [slug]);
  return { ids, ready };
}

export const wishlistOn = (store) => pageSettings(store, "products").showWishlist;

/** Heart on a product card, or with `className` next to the buy buttons. */
export function WishlistButton({ slug, product, preview = false, className = "sfHeart" }) {
  const { ids } = useWishlist(slug);
  const saved = ids.includes(product.id);
  return (
    <button
      type="button"
      className={className}
      data-mm-field="showWishlist"
      aria-pressed={saved}
      aria-label={t("Save {name} to wishlist", { name: product.title })}
      title={saved ? t("Remove from wishlist") : t("Add to wishlist")}
      onClick={() => !preview && toggleWishlist(slug, product.id)}
    >
      <Heart size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

export function WishlistLink({ slug, href, style }) {
  const { ids } = useWishlist(slug);
  useEffect(() => syncWishlist(slug), [slug]);
  return (
    <Link href={href} style={style} aria-label={t("Wishlist, {n} products", { n: ids.length })}>
      <Heart size={14} aria-hidden="true" /> {t("Wishlist")}
      {ids.length > 0 && ` (${ids.length})`}
    </Link>
  );
}
