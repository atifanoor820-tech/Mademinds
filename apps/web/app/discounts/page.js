import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Discounts",
  description: "Automatic discounts and discount codes",
};

export default function DiscountsPage() {
  return <AdminClientWrapper initialSection="Discounts" />;
}
