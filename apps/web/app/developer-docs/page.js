import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Documentation — MadeMinds Admin",
  description: "Interactive developer & storefront documentation with live workspace keys",
};

export default function AdminDocumentationPage() {
  return <AdminClientWrapper initialSection="Documentation" />;
}
