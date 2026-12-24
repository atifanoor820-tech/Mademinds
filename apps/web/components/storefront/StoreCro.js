"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Banknote, Check, Ruler, ShieldCheck, Truck, X } from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { pageSettings } from "../../lib/storePages";
import { t, translateAll } from "../../lib/storeI18n";

/* What helps a shopper decide, shown on several store pages. Every part can be switched off in Online store → Themes. */

const money = (minor, currency) => formatTenantMoney(Number(minor || 0) / 100, currency);

/** At this many pieces or fewer the store says "Only 3 left". Always the real stock. */
export const LOW_STOCK = 5;
export const stockText = (n) => (n <= LOW_STOCK ? t("Only {n} left", { n }) : t("{n} in stock", { n }));

/** How far the cart is from free delivery. Nothing when the store does not promise it for the whole country. */
export function FreeDeliveryBar({ store, subtotalMinor, free = false }) {
  const from = Number(store?.shipping?.freeFromMinor || 0);
  if (!(from > 0) && !free) return null;
  const left = free ? 0 : Math.max(0, from - subtotalMinor);
  return (
    <div className="sfFree" data-mm-field="showFreeDelivery" data-done={left ? undefined : ""}>
      <p role="status">
        <Truck size={16} aria-hidden="true" /> {left ? t("Add {amount} more for free delivery", { amount: money(left, store.currencyCode) }) : t("Your order has free delivery")}
      </p>
      <div className="sfFree__track">
        <i style={{ width: `${left ? Math.min(100, Math.round((subtotalMinor / from) * 100)) : 100}%` }} />
      </div>
    </div>
  );
}

/** Reasons to trust the store: only what it really offers, plus the merchant's own lines from the product page settings. */
export function TrustBadges({ store }) {
  const own = translateAll(pageSettings(store, "product")).trustText.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const freeFrom = Number(store?.shipping?.freeFromMinor || 0);
  const badges = [
    (store?.payment?.enabledMethods || []).includes("cod") && [Banknote, t("Cash on delivery")],
    store?.payment?.online?.length > 0 && [ShieldCheck, t("Secure online payment")],
    freeFrom > 0 && [Truck, t("Free delivery from {amount}", { amount: money(freeFrom, store.currencyCode) })],
    ...own.map((text) => [Check, text]),
  ].filter(Boolean);
  if (!badges.length) return null;
  return (
    <ul className="sfTrust" data-mm-field="showTrust">
      {badges.map(([Icon, text]) => (
        <li key={text}>
          <Icon size={17} aria-hidden="true" /> <span dir="auto">{text}</span>
        </li>
      ))}
    </ul>
  );
}

/** "Size | Chest" lines to rows; [] when there is no real table in it. */
export function chartRows(text) {
  const rows = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s*[|,\t]\s*/));
  return rows.length > 1 ? rows.slice(0, 40) : [];
}

export function SizeChart({ text, title }) {
  const dialog = useRef(null);
  const [head, ...rows] = chartRows(text);
  if (!head) return null;
  return (
    <>
      <button type="button" className="sfChartLink" data-mm-field="showSizeChart" onClick={() => dialog.current?.showModal()}>
        <Ruler size={15} aria-hidden="true" /> {t("Size chart")}
      </button>
      <dialog ref={dialog} className="sfDialog" aria-label={t("Size chart")} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <div className="sfDialog__head">
          <div>
            <h2>{t("Size chart")}</h2>
            <p className="sfMuted">{title}</p>
          </div>
          <button type="button" className="sfIcon" aria-label={t("Close")} onClick={() => dialog.current.close()}>
            <X size={18} />
          </button>
        </div>
        <div className="sfChart">
          <table>
            <thead>
              <tr>{head.map((c, i) => <th key={i} scope="col">{t(c)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>{head.map((_, k) => (k ? <td key={k}>{r[k] || ""}</td> : <th key={k} scope="row">{r[k] || ""}</th>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </>
  );
}

/** Price and buttons at the bottom of a phone while the real buttons (`watch`) are off the screen. */
export function StickyBuy({ watch, price, detail, children }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!watch.current || typeof IntersectionObserver === "undefined") return undefined;
    const seen = new IntersectionObserver(([entry]) => setOn(!entry.isIntersecting));
    seen.observe(watch.current);
    return () => seen.disconnect();
  }, [watch]);
  return (
    <div className="sfSticky" data-on={on ? "" : undefined} data-mm-field="showStickyBar" inert={!on}>
      <span className="sfSticky__price">
        <b>{price}</b>
        {detail && <small>{detail}</small>}
      </span>
      {children}
    </div>
  );
}

// --------------------------------------------------------------------------- recently viewed
const viewedKey = (slug) => `mm-viewed:${slug}`;
export function readViewed(slug) {
  try {
    const ids = JSON.parse(window.localStorage.getItem(viewedKey(slug)) || "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
export function saveViewed(slug, id) {
  try {
    window.localStorage.setItem(viewedKey(slug), JSON.stringify([id, ...readViewed(slug).filter((x) => x !== id)].slice(0, 12)));
  } catch {
    // storage unavailable
  }
}
/** Products this shopper looked at before, newest first, that the store still sells. In the store editor: samples. */
export function useRecentlyViewed(slug, products, { except = "", preview = false } = {}) {
  const [ids, setIds] = useState([]);
  useEffect(() => setIds(readViewed(slug)), [slug, except]);
  return useMemo(() => {
    const others = (products || []).filter((p) => p.id !== except);
    return (preview ? others : ids.map((id) => others.find((p) => p.id === id)).filter(Boolean)).slice(0, 4);
  }, [ids, products, except, preview]);
}
