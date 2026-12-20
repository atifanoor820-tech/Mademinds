import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Owner Profile & Badge",
  description: "Interactive MadeMinds store owner lanyard badge, profile details, and shareable QR verification card.",
};

export default function ProfilePage() {
  return <AdminClientWrapper initialSection="Profile" />;
}
