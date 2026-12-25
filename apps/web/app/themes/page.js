import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import ThemesPage from "../../components/home/ThemesPage";
import { HEAD_SCRIPT } from "../../components/home/homeHead";

export const metadata = {
  robots: PUBLIC_ROBOTS,
  title: "Themes",
  description: "Live store themes built on MadeMinds — watch them run on a laptop, open a live demo, and launch yours.",
};

export default function Page() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      <ThemesPage />
    </>
  );
}
