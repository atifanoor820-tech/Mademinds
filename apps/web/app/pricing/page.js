import { cookies, headers } from "next/headers";
import { COUNTRY_COOKIE } from "@/lib/countries";
import { cleanCountry, countryFromRequest, quoteForCountry } from "@/lib/pricing";
import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import MarkazMarketingLayout from "@/components/markaz/MarkazMarketingLayout";
import PageHero from "@/components/markaz/PageHero";
import Pricing from "@/components/markaz/Pricing";
import Faq from "@/components/markaz/Faq";
import PricingSeed from "@/components/pricing/PricingSeed";

export const metadata = { title: "Pricing", description: "Launch, Growth and Scale plans: pay only the setup fee to launch. No monthly fee for the first 3 months or 30 orders, whichever comes first.", robots: PUBLIC_ROBOTS };

// The prices are in the HTML: the country in the link (?country=SA), else the visitor's own pick, else their location, else US dollars.
export default async function PricingPage({ searchParams }) {
  const [params, jar, head] = await Promise.all([searchParams, cookies(), headers()]);
  const country = cleanCountry(String(params.country || "")) || cleanCountry(jar.get(COUNTRY_COOKIE)?.value) || countryFromRequest(head);
  return (
    <PricingSeed quote={quoteForCountry(country)}>
      <MarkazMarketingLayout>
        <PageHero page="pricing" cta={false} />
        <Pricing />
        <Faq />
      </MarkazMarketingLayout>
    </PricingSeed>
  );
}
