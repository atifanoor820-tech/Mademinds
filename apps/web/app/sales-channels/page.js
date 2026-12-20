import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Sales Channels",
  description: "Google, Meta and TikTok product feeds",
};

export default function SalesChannelsPage() {
  return <AdminClientWrapper initialSection="Sales Channels" />;
}
