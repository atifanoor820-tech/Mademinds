"use client";

import { createContext, useContext } from "react";
import { setVisitorCountry } from "../../lib/storeVisitor";

/**
 * Link prefix for storefront pages. On the platform host it is /store/<slug>;
 * on a store's own domain or subdomain the middleware sets it to "" so links
 * read shop.brand.com/products/x instead of shop.brand.com/store/…/products/x.
 */
const StoreBaseContext = createContext(null);

/** `country`: where the visitor is, as the hosting edge reports it. Set while rendering, before any page asks for prices. */
export function StoreBaseProvider({ base, country = "", children }) {
  if (typeof window !== "undefined") setVisitorCountry(country);
  return <StoreBaseContext.Provider value={base}>{children}</StoreBaseContext.Provider>;
}

export function useStoreBase(slug) {
  const base = useContext(StoreBaseContext);
  return typeof base === "string" ? base : `/store/${encodeURIComponent(slug)}`;
}
