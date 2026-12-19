import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Steps from "@/components/markaz/Steps";
import Languages from "@/components/markaz/Languages";
import Faq from "@/components/markaz/Faq";

export const metadata = { title: "How it works", description: "Send a brief, pay half the setup fee to start, and our team builds and launches your store in 5–7 working days.", robots: PUBLIC_ROBOTS };

export default function HowPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="how" />
      <Steps />
      <Languages />
      <Faq />
    </>
    </MarkazMarketingLayout>
  );
}
