import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = { title: "Email Campaigns", description: "News and offers by email" };

export default function Page() {
  return <AdminClientWrapper initialSection="Email Campaigns" />;
}
