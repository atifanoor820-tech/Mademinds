import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import ClosingCta from "@/components/markaz/ClosingCta";
import PageHero from "@/components/markaz/PageHero";
import Platform from "@/components/markaz/Platform";
import Integrations from "@/components/markaz/Integrations";
import Pillars from "@/components/markaz/Pillars";
import Benefits from "@/components/markaz/Benefits";

export const metadata = { title: "What your shop gets", description: "Brand examination and conversion copywriting, a plug and play admin panel, and checkout, COD and courier tools in one flat plan.", robots: PUBLIC_ROBOTS };

export default function PlatformPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="platform" />
      <Pillars />
      <Benefits />
      <Platform />
      <Integrations />
      <ClosingCta />
    </>
    </MarkazMarketingLayout>
  );
}
