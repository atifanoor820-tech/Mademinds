"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { COUNTRY_COOKIE } from "./countries";
import { siteEvent } from "./siteEvents";

const LOADING = { quote: null, failed: false };

/** Prices the server already put in the page (components/pricing/PricingSeed). */
export const PricingContext = createContext(null);

// One state for the whole site, so every section on a page changes together when a country is picked.
let state = LOADING;
let latest = 0;
const listeners = new Set();
const set = (next) => {
  state = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const never = () => () => {};

/** False in the server's HTML and while the browser takes it over, true after that. */
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);

/** The country the visitor picked themselves, or "" when we go by their location. */
const chosenCountry = () => document.cookie.match(new RegExp(`(?:^|; )${COUNTRY_COOKIE}=([A-Z]{2})`))?.[1] || "";

async function load(country) {
  const request = ++latest;
  const params = new URLSearchParams();
  try {
    params.set("tz", Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  } catch {}
  if (country) params.set("country", country);
  let next;
  try {
    const res = await fetch(`/api/pricing?${params}`);
    if (!res.ok) throw new Error(`Pricing request failed (${res.status})`);
    next = { quote: await res.json(), failed: false };
  } catch {
    next = { quote: null, failed: true };
  }
  // A slow answer for an earlier country must not replace the newest one.
  if (request === latest) set(next);
}

/** Shows another country's prices everywhere and remembers the choice for a year. The old prices stay up until the new ones arrive. */
export function chooseCountry(code) {
  // A cookie, so that the server can put the right prices in the page next time.
  document.cookie = `${COUNTRY_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
  siteEvent("country_change", { country: code });
  return load(code);
}

/** Prices for the visitor's market: { quote, failed }. One request is shared by every section on the page. */
export function usePricing() {
  const seed = useContext(PricingContext);
  const current = useSyncExternalStore(subscribe, () => state, () => LOADING);
  useEffect(() => {
    // The first section asks; after a failure the next page tries again.
    if (latest && !state.failed) return;
    if (seed?.country) {
      latest++;
      set({ quote: seed, failed: false });
      return;
    }
    set(LOADING);
    // A link can name the country: /pricing?country=SA
    load(new URLSearchParams(window.location.search).get("country") || chosenCountry());
  }, [seed]);
  return current.quote || !seed ? current : { quote: seed, failed: false };
}
