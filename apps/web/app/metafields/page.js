import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Custom Fields",
  description: "Metafield definitions and values",
};

export default function MetafieldsPage() {
  return <AdminClientWrapper initialSection="Custom Fields" />;
}
