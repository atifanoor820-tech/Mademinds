/*
 * What visitors do on MadeMinds' own marketing pages, sent to Microsoft Clarity (recordings, heatmaps and events).
 * Off until NEXT_PUBLIC_CLARITY_ID is set. A conversion is a qualified inquiry: whatsapp_click or form_submit.
 * Merchants' storefronts never load this; their pixels are in lib/tracking.js.
 */
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || "";

/** `tags` can be used as filters in Clarity: { plan: "growth" }. */
export function siteEvent(name, tags = {}) {
  if (!CLARITY_ID || typeof window === "undefined") return;
  for (const [key, value] of Object.entries(tags)) window.clarity?.("set", key, value);
  window.clarity?.("event", name);
}

function onClick(event) {
  const link = event.target.closest?.("a[href]");
  if (!link) return;
  const url = new URL(link.href, window.location.href);
  if (url.hostname === "wa.me") siteEvent("whatsapp_click");
  else if (url.origin === window.location.origin && url.pathname === "/start") {
    const plan = url.searchParams.get("plan");
    if (plan) siteEvent("plan_click", { plan });
    else siteEvent("cta_click");
  } else if (url.origin === window.location.origin && url.searchParams.has("demo")) siteEvent("demo_open");
}

/** Called by the marketing page shells. Returns the clean-up. */
export function startSiteEvents() {
  if (!CLARITY_ID) return undefined;
  if (!window.clarity) {
    window.clarity = (...args) => (window.clarity.q ||= []).push(args);
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_ID)}`;
    document.head.append(script);
  }
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
