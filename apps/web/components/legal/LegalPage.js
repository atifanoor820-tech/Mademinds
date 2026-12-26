"use client";

import Link from "next/link";
import LandingShell from "../landing/LandingShell";
import { SITE_INFO, whatsappDisplay, whatsappLink } from "../../lib/siteInfo";

const LEGAL_LINKS = [
  { href: "/terms", label: "Terms of service" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/refund-policy", label: "Refund policy" },
];

/** The three legal pages describe the same service, so they are reviewed and dated together. */
export const LEGAL_UPDATED = "26 December 2026";

/** How to reach us, used at the end of every legal page. */
export function ContactLines() {
  const wa = whatsappLink();
  return (
    <ul>
      {SITE_INFO.contact.email ? (
        <li>
          Email: <a href={`mailto:${SITE_INFO.contact.email}`}>{SITE_INFO.contact.email}</a>
        </li>
      ) : null}
      {wa ? (
        <li>
          WhatsApp:{" "}
          <a href={wa} target="_blank" rel="noopener noreferrer" dir="ltr">
            {whatsappDisplay()}
          </a>
        </li>
      ) : null}
      {SITE_INFO.company.address ? <li>Post: {SITE_INFO.company.address}</li> : null}
    </ul>
  );
}

/** Shared layout for the terms, privacy and refund pages: site header/footer, a title and readable text. */
export default function LegalPage({ title, updated, intro, current, children }) {
  return (
    <LandingShell className="mm-legal-page">
      <article className="mm-legal">
        <nav className="mm-legal__nav" aria-label="Legal pages">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.href === current ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
        <h1>{title}</h1>
        <p className="mm-legal__meta">
          Last updated {updated} · {SITE_INFO.brand}, {SITE_INFO.company.country}
          {SITE_INFO.company.registrationNo ? ` · Registration no. ${SITE_INFO.company.registrationNo}` : ""}
        </p>
        {intro ? <p className="mm-legal__intro">{intro}</p> : null}
        {children}
      </article>
      <style>{`
        .mm-legal {
          max-width: 760px;
          margin: 0 auto;
          padding: 140px 24px 96px;
          color: var(--mm-fg);
          font-size: 16px;
          line-height: 1.7;
        }
        .mm-legal__nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 28px; }
        .mm-legal__nav a {
          padding: 6px 14px;
          border-radius: 9999px;
          border: 1px solid var(--mm-border);
          font-size: 13px;
          color: inherit;
          text-decoration: none;
        }
        .mm-legal__nav a[aria-current="page"] { background: var(--mm-accent); border-color: var(--mm-accent); color: #FFFFFF; }
        .mm-legal h1 { font-size: clamp(32px, 5vw, 48px); line-height: 1.1; margin: 0 0 12px; letter-spacing: -0.02em; }
        .mm-legal h2 { font-size: 21px; margin: 40px 0 10px; }
        .mm-legal p, .mm-legal li { color: color-mix(in srgb, var(--mm-fg) 82%, transparent); }
        .mm-legal ul { padding-left: 20px; }
        .mm-legal li { margin: 6px 0; }
        .mm-legal a { color: var(--mm-accent-ink); text-underline-offset: 3px; }
        .mm-legal__meta { font-size: 14px; color: var(--mm-muted-fg); margin: 0 0 24px; }
        .mm-legal__intro { font-size: 18px; }
        .mm-legal__box {
          margin: 24px 0;
          padding: 20px 22px;
          border-radius: 18px;
          border: 1px solid color-mix(in srgb, var(--mm-accent) 45%, transparent);
          background: color-mix(in srgb, var(--mm-accent) 9%, transparent);
        }
        .mm-legal__box p { margin: 0; color: var(--mm-fg); }
        .mm-legal__box p + p { margin-top: 8px; }
      `}</style>
    </LandingShell>
  );
}
