"use client";

import { siWhatsapp } from "simple-icons";
import { whatsappLink } from "../lib/siteInfo";

/**
 * Floating WhatsApp chat button. Rendered by MadeMinds' own marketing pages only
 * (never in the root layout, so it can't appear on a merchant's storefront).
 */
export default function WhatsAppButton() {
  const href = whatsappLink();
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mmWhatsAppFab"
      aria-label="Chat with MadeMinds on WhatsApp"
      title="Chat with us on WhatsApp"
    >
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
        <path d={siWhatsapp.path} fill="currentColor" />
      </svg>
      <style>{`
        .mmWhatsAppFab {
          position: fixed;
          left: 16px; /* the chat widget has the right corner */
          bottom: 72px;
          z-index: 60;
          width: 52px;
          height: 52px;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #C4511F;
          color: #FFFFFF;
          box-shadow: 0 10px 28px rgba(32, 32, 30, 0.28);
          transition: transform 0.18s ease, background 0.18s ease;
        }
        .mmWhatsAppFab:hover { transform: translateY(-2px); background: #E06A35; }
        .mmWhatsAppFab:focus-visible { outline: 3px solid #A9B8A2; outline-offset: 3px; }
        @media print { .mmWhatsAppFab { display: none; } }
      `}</style>
    </a>
  );
}
