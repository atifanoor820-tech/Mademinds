import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import StartForm from "@/components/markaz/StartForm";

export const metadata = { title: "Get a free demo call", description: "Tell us your name, WhatsApp number and what you sell. We show you a demo store for your kind of shop. No payment now.", robots: PUBLIC_ROBOTS };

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
