"use client";

import { useEffect, useState } from "react";

let pending = null;

async function load() {
  const params = new URLSearchParams();
  try {
    params.set("tz", Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  } catch {}
  // Works in local development only; the API ignores it in production.
  const preview = new URLSearchParams(window.location.search).get("country");
  if (preview) params.set("country", preview);
  const res = await fetch(`/api/pricing?${params}`);
  if (!res.ok) throw new Error(`Pricing request failed (${res.status})`);
  return res.json();
}

/** Prices for the visitor's market: { quote, failed }. One request is shared by every section on the page. */
export function usePricing() {
  const [state, setState] = useState({ quote: null, failed: false });
  useEffect(() => {
    let alive = true;
    pending ??= load().catch((err) => {
      pending = null; // let the next page try again
      throw err;
    });
    pending.then(
      (quote) => alive && setState({ quote, failed: false }),
      () => alive && setState({ quote: null, failed: true }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
