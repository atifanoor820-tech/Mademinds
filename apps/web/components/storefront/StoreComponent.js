"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages } from "../../lib/brandHelpers";
import { useStoreBase } from "./StoreBase";
import { resolveStoreLink } from "./StorefrontShell";

const SCRIPT = "/theme-runtime/mm-components.js";
let loading = null;

/** The component library shared with the themes (themes/mm-components.js). */
function loadComponents() {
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
      money: (n) => formatTenantMoney(Number(n || 0), store.currencyCode),
      link: (a, href) => {
        a.setAttribute("href", resolveStoreLink(base, href || "#catalog", store));
        return a;
      },
      products: products.map((p) => ({
        id: p.id,
        name: p.title,
        price: Number(p.price || 0),
        compare: Number(p.compareAtPrice) > Number(p.price) ? Number(p.compareAtPrice) : 0,
        images: getRealProductImages(p),
        url: `${base}/products/${encodeURIComponent(p.slug || p.id)}`,
        raw: p,
      })),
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
