import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import StartForm from "@/components/markaz/StartForm";

export const metadata = { title: "Get your store built", description: "Send us a short brief and our team builds your store and launches it in 5–7 working days.", robots: PUBLIC_ROBOTS };

export default function StartPage() {
  return (
    <MarkazMarketingLayout>
      <>
      <PageHero page="start" cta={false} />
      <StartForm />
    </>
    </MarkazMarketingLayout>
  );
}
