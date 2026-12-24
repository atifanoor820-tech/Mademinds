"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Minus, Package, Plus, Trash2, X } from "lucide-react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { sized } from "../../lib/storeImage";
import { t } from "../../lib/storeI18n";
import { FreeDeliveryBar } from "./StoreCro";
import { CartOffers } from "./StoreExtras";
import { freshLines, useStoreCart } from "./storeCart";

const OPEN = "mm-cart-open";
/** Opens the side cart of the page, if it has one. */
export const openSideCart = (slug) => window.dispatchEvent(new CustomEvent(OPEN, { detail: { slug } }));

/** The cart as a panel over the page, so adding something does not take the shopper away from it. */
export default function StoreSideCart({ slug, base, store, page, products, offers }) {
  const dialog = useRef(null);
  const saved = useStoreCart(slug);
  const lines = freshLines(saved.lines, products);
  const subtotalMinor = lines.reduce((s, l) => s + Number(l.priceMinor || 0) * l.quantity, 0);
  const m = (minor) => formatTenantMoney(minor / 100, store.currencyCode);
  const close = () => dialog.current?.close();

  useEffect(() => {
    const open = (e) => {
      if (e.detail?.slug === slug && !dialog.current?.open) dialog.current?.showModal();
    };
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, [slug]);

  return (
    <dialog ref={dialog} className="sfDrawer" aria-label={page.heading} onClick={(e) => e.target === dialog.current && close()}>
      <div className="sfDrawer__box">
        <div className="sfDialog__head">
          <h2>
            {page.heading} {saved.count > 0 && <span className="sfMuted">({saved.count})</span>}
          </h2>
          <button type="button" className="sfIcon" aria-label={t("Close")} onClick={close}>
            <X size={18} />
          </button>
        </div>
        {lines.length ? (
          <>
            {page.showFreeDelivery && <FreeDeliveryBar store={store} subtotalMinor={subtotalMinor} />}
            <div className="sfDrawer__lines">
              {lines.map((l) => (
                <div key={`${l.productId}:${l.variantId || ""}`} className="sfLine">
                  <span className="sfOffer__img">{l.image ? <img src={sized(l.image, 160)} alt="" /> : <Package size={20} />}</span>
                  <div className="sfLine__text">
                    <Link href={`${base}/products/${encodeURIComponent(l.slug || "")}`} onClick={close}>
                      {l.title}
                    </Link>
                    {l.variantTitle && <small>{l.variantTitle}</small>}
                    <div className="sfLine__qty">
                      <div className="sfQty sfQty--small">
                        <button type="button" aria-label={t("Decrease quantity")} disabled={l.quantity <= 1} onClick={() => saved.setQty(l, l.quantity - 1)}>
                          <Minus size={13} />
                        </button>
                        <span aria-live="polite">{l.quantity}</span>
                        <button type="button" aria-label={t("Increase quantity")} disabled={l.quantity >= (Number(l.maxQty) || 200)} onClick={() => saved.setQty(l, l.quantity + 1)}>
                          <Plus size={13} />
                        </button>
                      </div>
                      <button type="button" className="sfIcon" aria-label={t("Remove {name}", { name: l.title })} onClick={() => saved.remove(l)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <b>{m(l.priceMinor * l.quantity)}</b>
                </div>
              ))}
              <CartOffers offers={offers} cart={{ ...saved, lines }} products={products} currency={store.currencyCode} />
            </div>
            <div className="sfDrawer__end">
              <p>
                <span>{t("Subtotal")}</span>
                <b>{m(subtotalMinor)}</b>
              </p>
              <small>{t("Delivery and discounts are added in the next step.")}</small>
              <Link className="sfBtn" href={`${base}/checkout`}>
                {page.checkoutText}
              </Link>
              <Link className="sfBtn sfBtn--line" href={`${base}/cart`}>
                {t("View cart ({n})", { n: saved.count })}
              </Link>
            </div>
          </>
        ) : (
          <div className="sfDrawer__empty">
            <p>{page.emptyText}</p>
            <button type="button" className="sfBtn" onClick={close}>
              {t("Keep shopping")}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
