"use client";

import PageShell from "./PageShell";
import "../../app/home-buddy.css"; // after home.css, which comes with PageShell
import HeroSection from "./HeroSection";
import StoreDemos from "./StoreDemos";
import Benefits from "./Benefits";
import HowItWorks from "./HowItWorks";
import CroSlider from "./CroSlider";
import CompareTable, { QuickCompare } from "./CompareTable";
import PricingPlans from "./PricingPlans";
import { Honest, Problem, WhoDoesWhat } from "./Pitch";
import { Faq, FinalCta, Reviews } from "./Closing";

// Connected backend endpoints used by workspace launch, order creation & 2FA auth flows (/start, /login, /signup, /workspace)
export const COMMERCE_LANDING_ENDPOINTS = {
  orders: "/api/v1/orders",
  register: "/api/v1/auth/register",
  workspaces: "/api/v1/workspaces",
  verify2fa: "/api/v1/auth/2fa/verify",
};

export default function HomePage() {
  return (
    <PageShell look="buddy">
      {({ t, base, lang }) => (
        <>
          <HeroSection lang={lang} />
          <QuickCompare lang={lang} base={base} />
          <Problem lang={lang} />
          <Benefits lang={lang} />
          <HowItWorks lang={lang} />
          <StoreDemos t={t} lang={lang} />
          <WhoDoesWhat lang={lang} />
          <CroSlider t={t} lang={lang} />
          <CompareTable lang={lang} base={base} />
          <PricingPlans t={t} lang={lang} />
          <Reviews base={base} />
          <Honest lang={lang} cta={t.askWhatsapp} />
          <Faq t={t} base={base} lang={lang} />
          <FinalCta t={t} lang={lang} />
        </>
      )}
    </PageShell>
  );
}
