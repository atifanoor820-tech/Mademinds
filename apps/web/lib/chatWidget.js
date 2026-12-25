import { whenIdle } from "./whenIdle";

/*
 * Orbat AI chat on MadeMinds' own marketing pages. Merchants' storefronts and the dashboard never load it.
 * Its colour, side and offsets are set in the Orbat dashboard.
 */
const SCRIPT_URL = "https://orbat-ai.vercel.app/widget.js";
const WORKSPACE_ID = "8dc20fbb-68fc-4c1d-ada6-0cdb5865e552";

/*
 * On phones the home page has a bar at the bottom (.hm-stickybar, up to 560px), so the chat button and its greeting sit
 * above it. The offset from the Orbat dashboard is the same for every screen and beats data-offset-bottom.
 */
function liftOnPhones() {
  const root = document.getElementById("zentry-widget-root")?.shadowRoot;
  if (!root?.adoptedStyleSheets) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`@media (max-width: 560px) {
    .chatify-launcher { bottom: calc(84px + env(safe-area-inset-bottom)) !important; }
    .chatify-message-popup { bottom: calc(150px + env(safe-area-inset-bottom)) !important; }
  }`);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

function load() {
  if (document.getElementById("orbat-chat")) return;
  // The widget adds itself to <body> and stays there, so it is hidden when a visitor moves on to a page without chat.
  const style = document.createElement("style");
  style.textContent = "html:not([data-site-chat]) #zentry-widget-root { display: none !important; }";
  const script = document.createElement("script");
  script.id = "orbat-chat";
  script.async = true;
  script.src = SCRIPT_URL;
  script.dataset.workspaceId = WORKSPACE_ID;
  script.onload = liftOnPhones;
  document.head.append(style, script);
}

/** Called by the marketing page shells. Loads the chat once the page is quiet. Returns the clean-up. */
export function startChatWidget() {
  document.documentElement.setAttribute("data-site-chat", "");
  const cancel = whenIdle(load);
  return () => {
    cancel?.();
    document.documentElement.removeAttribute("data-site-chat");
  };
}
