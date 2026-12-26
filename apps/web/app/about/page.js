import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import ClosingCta from "@/components/markaz/ClosingCta";
import PageHero from "@/components/markaz/PageHero";
import About from "@/components/markaz/About";
import Team from "@/components/markaz/Team";

export const metadata = { title: "About us", description: "MadeMinds gives offline shops in Pakistan an online identity: a store of their own, built and looked after by our team.", robots: PUBLIC_ROBOTS };

export default function AboutPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="about" cta={false} />
      <About />
      <Team />
      <ClosingCta />
    </>
    </MarkazMarketingLayout>
  );
}
