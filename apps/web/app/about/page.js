import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import About from "@/components/markaz/About";
import TrustBar from "@/components/markaz/TrustBar";
import Partners from "@/components/markaz/Partners";
import Global from "@/components/markaz/Global";
import Team from "@/components/markaz/Team";

export const metadata = { title: "About us", description: "Why MadeMinds builds online stores for sellers, and what we believe.", robots: PUBLIC_ROBOTS };

export default function AboutPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="about" cta={false} />
      <About />
      <Team />
      <TrustBar />
      <Partners />
      <Global />
    </>
    </MarkazMarketingLayout>
  );
}
