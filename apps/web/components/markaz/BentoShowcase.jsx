"use client";

import MagicBento from "../reactbits/MagicBento";

const BENTO_ITEMS = [
  {
    label: "Live Telemetry",
    title: "Store Analytics",
    description: "Interactive sales curve with real-time conversion scrubbing.",
    visual: "analytics",
  },
  {
    label: "Payouts",
    title: "Weekly Settlements",
    description: "Centralized COD receivables and card payouts across markets.",
    visual: "dashboard",
  },
  {
    label: "Multi-Tenant Team",
    title: "Team Collaboration",
    description: "Warehouse, dispatch, and finance roles working from one source of truth.",
    visual: "collaboration",
    colSpan: 2,
    rowSpan: 2,
  },
  {
    label: "Auto-Dispatch",
    title: "Order Automation",
    description: "Verify COD orders, lock stock atomically, and dispatch to couriers.",
    visual: "automation",
    colSpan: 2,
    rowSpan: 2,
  },
  {
    label: "Ecosystem",
    title: "Seamless Integrations",
    description: "Connect PostEx, Stripe, WhatsApp, and custom storefronts.",
    visual: "integration",
  },
  {
    label: "PostgreSQL RLS",
    title: "Enterprise Security",
    description: "Tenant isolation, SSO, and mandatory TOTP 2FA built in.",
    visual: "security",
  },
];

export default function BentoShowcase() {
  return (
    <section className="mmBentoSec" id="bento-showcase">
      <div className="container">
        <div className="mmBentoHead">
          <span className="mmLogos4__eyebrow">Interactive Platform Grid</span>
          <h2>Everything powering your store, built to feel effortless</h2>
          <p>
            Hover, scrub, and click across the grid to preview live analytics, team collaboration, automated dispatch, and tenant security.
          </p>
        </div>

        <MagicBento
          items={BENTO_ITEMS}
          columns={4}
          rowHeight={200}
          gap={12}
          radius={20}
          theme="light"
          glowColor="#c8582a"
          enableBorderGlow
          enableSpotlight
          spotlightRadius={300}
          enableTilt
          clickEffect
        />
      </div>
    </section>
  );
}
