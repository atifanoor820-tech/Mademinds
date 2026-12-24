"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { isSampleProduct } from "../../lib/brandHelpers";
import { t } from "../../lib/storeI18n";
import { readCustomerToken } from "../../lib/storeVisitor";
import { useStoreBase } from "./StoreBase";
import StorefrontShell, { StorefrontSkeleton } from "./StorefrontShell";
import { ProductCard, StorefrontHomeView, useStorefrontBootstrap } from "./StorefrontViews";
import { useWishlist, wishlistOn } from "./storeWishlist";

export default function StorefrontWishlistView({ slug }) {
  const base = useStoreBase(slug);
  const { data, loading } = useStorefrontBootstrap(slug);
  const { ids, ready } = useWishlist(slug);
  const [guest, setGuest] = useState(false);
  useEffect(() => setGuest(!readCustomerToken(slug)), [slug]);

  if (loading) return <StorefrontSkeleton />;
  if (!data?.store || !wishlistOn(data.store)) return <StorefrontHomeView slug={slug} />;
  const { store, pages = [] } = data;
  const products = (data.products || []).filter((p) => !isSampleProduct(p));
  const saved = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  const accent = store.branding?.accentColor || "#c4511f";

  return (
    <StorefrontShell slug={slug} store={store} pages={pages} products={products} title={t("Wishlist")}>
      <div className="sfPage sfPage--wide">
        <header className="sfHead">
          <h1>{t("Wishlist")}</h1>
          {guest && saved.length > 0 && (
            <p>
              {t("Saved in this browser only.")}{" "}
              <Link className="sfLink" href={`${base}/account`}>{t("Sign in to see your list on every device")}</Link>
            </p>
          )}
        </header>
        {saved.length > 0 ? (
          <div className="sfGrid" data-cols="4">
            {saved.map((p) => (
              <ProductCard key={p.id} store={store} product={p} slug={slug} currency={store.currencyCode} accent={accent} shape="portrait" />
            ))}
          </div>
        ) : (
          ready && (
            <div className="sfNotice">
              <Heart size={30} aria-hidden="true" />
              <h2>{t("Your wishlist is empty")}</h2>
              <p>{t("Tap the heart on a product to keep it here.")}</p>
              <Link className="sfBtn" href={`${base}/products`}>{t("See all products")}</Link>
            </div>
          )
        )}
      </div>
    </StorefrontShell>
  );
}
