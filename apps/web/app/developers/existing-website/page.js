import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import ExistingSitePage from "../../../components/home/ExistingSitePage";
import { HEAD_SCRIPT } from "../../../components/home/homeHead";

export const metadata = {
  robots: PUBLIC_ROBOTS,
  title: "Connect an existing website",
  description: "You already built the website: keep its design and connect live products, cart and orders in four small steps, for HTML, PHP, WordPress, React and Next.js.",
};

export default function Page() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      <ExistingSitePage />
    </>
  );
}
