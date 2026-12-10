import CommerceLandingPage from "../components/landing/CommerceLandingPage";
import { PUBLIC_ROBOTS } from "../lib/siteInfo";

export const metadata = {
  robots: PUBLIC_ROBOTS,
  title: "MadeMinds — Commerce Operations & ERP Platform",
  description:
    "Create orders, manage multi-warehouse inventory, verify COD shipments, automate couriers, and launch isolated workspaces from one calm system.",
};

export default function HomePage() {
  return <CommerceLandingPage />;
}
