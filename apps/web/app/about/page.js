import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import About from "@/components/markaz/About";
import TrustBar from "@/components/markaz/TrustBar";
import Partners from "@/components/markaz/Partners";
import Global from "@/components/markaz/Global";

export const metadata = { title: "About us", description: "Why MadeMinds builds online stores for sellers, and what we believe." };

export default function AboutPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="about" cta={false} />
      <About />
      <TrustBar />
      <Partners />
      <Global />
    </>
    </MarkazMarketingLayout>
  );
}
