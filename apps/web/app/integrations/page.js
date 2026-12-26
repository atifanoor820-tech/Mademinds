import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import ClosingCta from "@/components/markaz/ClosingCta";
import PageHero from "@/components/markaz/PageHero";
import Integrations from "@/components/markaz/Integrations";

export const metadata = { title: "Integrations", description: "Payments, couriers and sales channels connected to your MadeMinds store.", robots: PUBLIC_ROBOTS };

export default function IntegrationsPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="integrations" />
      <Integrations />
      <ClosingCta />
    </>
    </MarkazMarketingLayout>
  );
}
