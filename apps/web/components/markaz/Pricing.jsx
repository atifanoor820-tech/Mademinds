"use client";

import PricingDetails from "../pricing/PricingDetails";
import RegionalPlans from "../pricing/RegionalPlans";
import { useLang } from "@/i18n";

export default function Pricing() {
  const { lang } = useLang();
  return (
    <>
      <section className="section mm-plans-sec" id="pricing">
        <div className="container">
          <RegionalPlans lang={lang} />
        </div>
      </section>
      <PricingDetails lang={lang} />
    </>
  );
}
