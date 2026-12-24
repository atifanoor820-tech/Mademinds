import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Abandoned Carts",
  description: "Carts left at checkout, and the orders won back",
};

export default function AbandonedCartsPage() {
  return <AdminClientWrapper initialSection="Abandoned Carts" />;
}
