import { whenIdle } from "./whenIdle";

/*
 * Orbat AI chat on MadeMinds' own marketing pages. Merchants' storefronts and the dashboard never load it.
 * Its colour, side and offsets are set in the Orbat dashboard.
 */
const SCRIPT_URL = "https://orbat-ai.vercel.app/widget.js";
const WORKSPACE_ID = "8dc20fbb-68fc-4c1d-ada6-0cdb5865e552";

function load() {
  if (document.getElementById("orbat-chat")) return;
  // The widget adds itself to <body> and stays there, so it is hidden when a visitor moves on to a page without chat.
  const style = document.createElement("style");
  style.textContent = "html:not([data-site-chat]) #zentry-widget-root { display: none !important; } @media (max-width: 560px) { #zentry-widget-root { display: none !important; } }";
  const script = document.createElement("script");
  script.id = "orbat-chat";
  script.async = true;
  script.src = SCRIPT_URL;
  script.dataset.workspaceId = WORKSPACE_ID;
  document.head.append(style, script);
}

/** Phones have a bar with a WhatsApp button at the bottom instead: the chat button and its greeting covered the text there. */
const PHONE = "(max-width: 560px)";

/** Called by the marketing page shells. Loads the chat once the page is quiet. Returns the clean-up. */
export function startChatWidget() {
  document.documentElement.setAttribute("data-site-chat", "");
  const cancel = window.matchMedia(PHONE).matches ? null : whenIdle(load);
  return () => {
    cancel?.();
    document.documentElement.removeAttribute("data-site-chat");
  };
}
