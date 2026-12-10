import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import DocsLandingPage from "../../components/docs/DocsLandingPage";

export const metadata = {
  robots: PUBLIC_ROBOTS,
  title: "Documentation — MadeMinds Platform & 1-Key Storefront API",
  description:
    "Connect your own storefront to MadeMinds: 1-Key Storefront API, products, checkout, shipping rates, online payments, customer accounts and webhooks.",
};

export default function PublicDocumentationPage() {
  return <DocsLandingPage />;
}
