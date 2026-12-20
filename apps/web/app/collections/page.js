import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Collections",
  description: "Manual and automated product collections",
};

export default function CollectionsPage() {
  return <AdminClientWrapper initialSection="Collections" />;
}
