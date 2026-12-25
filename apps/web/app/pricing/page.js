import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Pricing from "@/components/markaz/Pricing";
import Faq from "@/components/markaz/Faq";
import PlainPrices from "@/components/pricing/PlainPrices";

export const metadata = { title: "Pricing", description: "Launch, Growth and Scale plans: one setup fee and a small monthly fee, with the store build, hosting and admin panel included.", robots: PUBLIC_ROBOTS };

export default function PricingPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="pricing" cta={false} />
      <PlainPrices />
      <Pricing />
      <Faq />
    </>
    </MarkazMarketingLayout>
  );
}
