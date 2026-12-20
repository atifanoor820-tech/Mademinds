import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Online Store",
  description: "Blog, pages, SEO and URL redirects",
};

export default function OnlineStorePage() {
  return <AdminClientWrapper initialSection="Online Store" />;
}
