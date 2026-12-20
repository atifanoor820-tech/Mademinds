import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Product Reviews",
  description: "Moderate product reviews and ratings",
};

export default function ReviewsPage() {
  return <AdminClientWrapper initialSection="Reviews" />;
}
