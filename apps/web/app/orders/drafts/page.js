import "../../dashboard-css";
import AdminClientWrapper from "../../../components/AdminClientWrapper";

export const metadata = {
  title: "Draft Orders",
  description: "Create orders and invoices for customers",
};

export default function DraftOrdersPage() {
  return <AdminClientWrapper initialSection="Draft Orders" />;
}
