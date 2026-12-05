import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Steps from "@/components/markaz/Steps";
import Languages from "@/components/markaz/Languages";
import ThemePicker from "@/components/markaz/ThemePicker";
import Faq from "@/components/markaz/Faq";

export const metadata = { title: "How it works", description: "Send a brief, pay $50 once, and our team builds and launches your store." };

export default function HowPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="how" />
      <Steps />
      <Languages />
      <ThemePicker />
      <Faq />
    </>
    </MarkazMarketingLayout>
  );
}
