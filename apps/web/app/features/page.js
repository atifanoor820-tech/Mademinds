import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import ClosingCta from "@/components/markaz/ClosingCta";
import PageHero from "@/components/markaz/PageHero";
import Platform from "@/components/markaz/Platform";
import Integrations from "@/components/markaz/Integrations";
import Benefits from "@/components/markaz/Benefits";

export const metadata = { title: "What your shop gets", description: "Customers can find you, order with cash on delivery and come back. Set up by the MadeMinds team, run by you from one screen.", robots: PUBLIC_ROBOTS };

export default function PlatformPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="platform" />
      <Benefits />
      <Platform />
      <Integrations />
      <ClosingCta />
    </>
    </MarkazMarketingLayout>
  );
}
