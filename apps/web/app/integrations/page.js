import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Integrations from "@/components/markaz/Integrations";
import Global from "@/components/markaz/Global";

export const metadata = { title: "Integrations", description: "Payments, couriers and sales channels connected to your MadeMinds store.", robots: PUBLIC_ROBOTS };

export default function IntegrationsPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="integrations" />
      <Integrations />
      <Global />
    </>
    </MarkazMarketingLayout>
  );
}
