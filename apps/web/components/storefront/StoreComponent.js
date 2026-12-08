"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { useStoreBase } from "./StoreBase";
import { libraryProduct, loadComponents } from "./StoreOwnCard";
import { resolveStoreLink } from "./StorefrontShell";

// The library's colours, taken from the storefront shell.
const VARS = {
  "--mm-bg": "var(--sf-card, #ffffff)",
  "--mm-ink": "var(--sf-ink, #11141c)",
  "--mm-accent": "var(--sf-accent)",
  "--mm-on-accent": "var(--sf-on-accent)",
  "--mm-head": "inherit",
  "--mm-radius": "var(--sf-radius, 10px)",
};

/** One component of the shared library inside the default store design. */
export default function StoreComponent({ section, store, products, slug, preview }) {
  const host = useRef(null);
  const base = useStoreBase(slug);
  const [lib, setLib] = useState(null);

  useEffect(() => {
    let alive = true;
    loadComponents().then((l) => alive && setLib(l), () => {});
    return () => {
      alive = false;
    };
  }, []);

  const ctx = useMemo(
    () => ({
      slug,
      preview,
      countryCode: store.countryCode,
      card: store.card,
      money: (n) => formatTenantMoney(Number(n || 0), store.currencyCode),
      link: (a, href) => {
        a.setAttribute("href", resolveStoreLink(base, href || "#catalog", store));
        return a;
      },
      products: products.map((p) => libraryProduct(p, base)),
    }),
    [slug, preview, store, base, products],
  );

  useEffect(() => {
    if (lib && host.current) lib.mount(host.current, [section], ctx);
  }, [lib, section, ctx]);

  return (
    <>
      <link rel="stylesheet" href="/theme-runtime/mm-sections.css" precedence="default" />
      <div ref={host} data-mm-sections="" className="sfComponent" style={VARS} />
    </>
  );
}
