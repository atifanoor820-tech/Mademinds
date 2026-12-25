"use client";

import PageShell from "./PageShell";
import HeroSection from "./HeroSection";
import ThemeCards from "./ThemeCards";
import StoreDemos from "./StoreDemos";
import HowItWorks from "./HowItWorks";
import CroSlider from "./CroSlider";
import CompareTable from "./CompareTable";
import ReachBand from "./ReachBand";
import PricingPlans from "./PricingPlans";
import { CredentialsStrip, Faq, FinalCta, Reviews } from "./Closing";

// Connected backend endpoints used by workspace launch, order creation & 2FA auth flows (/start, /login, /signup, /workspace)
export const COMMERCE_LANDING_ENDPOINTS = {
  orders: "/api/v1/orders",
  register: "/api/v1/auth/register",
  workspaces: "/api/v1/workspaces",
  verify2fa: "/api/v1/auth/2fa/verify",
};

export default function HomePage() {
  return (
    <PageShell>
      {({ t, base, lang }) => (
        <>
          <HeroSection t={t} />
          <CredentialsStrip t={t} base={base} />
          <ThemeCards t={t} />
          <StoreDemos t={t} />
          <HowItWorks t={t} base={base} />
          <CroSlider t={t} />
          <CompareTable t={t} base={base} />
          <ReachBand base={base} />
          <Reviews base={base} />
          <PricingPlans t={t} lang={lang} />
          <Faq t={t} base={base} />
          <FinalCta t={t} base={base} />
        </>
      )}
    </PageShell>
  );
}
