import { PUBLIC_ROBOTS } from "@/lib/siteInfo";
import ThemesShowcase from "../../components/landing/ThemesShowcase";

export const metadata = {
  robots: PUBLIC_ROBOTS,
  title: "Themes",
  description: "Live store themes built on MadeMinds — watch them run on a laptop, open a live demo, and launch yours.",
};

export default function ThemesPage() {
  return <ThemesShowcase />;
}
