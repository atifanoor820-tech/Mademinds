import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Platform from "@/components/markaz/Platform";
import Integrations from "@/components/markaz/Integrations";
import Compare from "@/components/markaz/Compare";

export const metadata = { title: "Platform", description: "Store design, payments, shipping, marketing and analytics — set up by the MadeMinds team.", robots: PUBLIC_ROBOTS };

export default function PlatformPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="platform" />
      <Platform />
      <Integrations />
      <Compare />
    </>
    </MarkazMarketingLayout>
  );
}
