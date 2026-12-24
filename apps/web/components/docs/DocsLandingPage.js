"use client";

import "../../app/themes-landing.css";
import "../../app/docs-landing.css";
import { ArrowRight, Boxes, CreditCard, Rocket, Sparkles } from "lucide-react";
import LandingShell from "../landing/LandingShell";
import { Reveal } from "../landing/LandingSections";
import DocumentationWorkspace from "./DocumentationWorkspace";

const QUICK = [
  { chapter: "build-with-ai", icon: Sparkles, title: "Build with AI", text: "One prompt for Claude Code, Codex, Gemini or Cursor." },
  { chapter: "full-store", icon: Rocket, title: "Connect a full store", text: "Page-by-page checklist for your own frontend." },
  { chapter: "quickstart", icon: Boxes, title: "1-Key quickstart", text: "One key, one request — products live in 2 minutes." },
  { chapter: "online-payments", icon: CreditCard, title: "Online payments", text: "JazzCash, Easypaisa, Stripe & more, verified for you." },
];

/* Public /docs — same chrome, colours and hero as the landing page. */
export default function DocsLandingPage() {
  return (
    <LandingShell className="mm-docs-page">
      <section className="thl-hero dl-hero" aria-labelledby="docs-title">
        <div aria-hidden="true" className="thl-hero__glow" />
        <div className="mm-container thl-hero__inner">
          <Reveal>
            <p className="thl-eyebrow">
              <span className="thl-live-dot" /> Developer documentation
            </p>
            <h1 id="docs-title" className="mm-hero-title thl-hero__title">
              Build any storefront on MadeMinds.
            </h1>
            <p className="mm-hero-sub thl-hero__sub">
              One publishable key connects your own Next.js, React or mobile app to products, stock, checkout, payments,
              customer accounts and couriers.
            </p>
          </Reveal>
          <div className="dl-quick">
            {QUICK.map(({ chapter, icon: Icon, title, text }) => (
              <a key={chapter} className="dl-quick__card" href={`/docs?chapter=${chapter}#docs`}>
                <span className="dl-quick__icon">
                  <Icon size={16} />
                </span>
                <strong>{title}</strong>
                <span>{text}</span>
                <ArrowRight size={14} className="dl-quick__arrow" />
              </a>
            ))}
          </div>
        </div>
      </section>

      <section id="docs" className="dl-docs">
        <DocumentationWorkspace variant="landing" />
      </section>
    </LandingShell>
  );
}
