import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = { title: "Wishlists & Stock Alerts", description: "What shoppers saved and what they wait for" };

export default function Page() {
  return <AdminClientWrapper initialSection="Wishlists & Stock Alerts" />;
}
