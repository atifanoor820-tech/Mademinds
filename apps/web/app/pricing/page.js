import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Pricing from "@/components/markaz/Pricing";
import Compare from "@/components/markaz/Compare";
import Faq from "@/components/markaz/Faq";

export const metadata = { title: "Pricing", description: "One payment of $50. No monthly bill — store build, hosting and updates included.", robots: PUBLIC_ROBOTS };

export default function PricingPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="pricing" cta={false} />
      <Pricing />
      <Compare />
      <Faq />
    </>
    </MarkazMarketingLayout>
  );
}
