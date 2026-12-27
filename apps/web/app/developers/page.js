import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import DevelopersPage from "../../components/home/DevelopersPage";
import { HEAD_SCRIPT } from "../../components/home/homeHead";

export const metadata = {
  robots: PUBLIC_ROBOTS,
  title: "Developers",
  description: "Connect any coded website to a MadeMinds store with one key: how it works, the API, checkout rules, security and one message for your AI agent.",
};

export default function Page() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      <DevelopersPage />
    </>
  );
}
