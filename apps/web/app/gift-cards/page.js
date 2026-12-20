import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Gift Cards",
  description: "Issue and manage gift cards",
};

export default function GiftCardsPage() {
  return <AdminClientWrapper initialSection="Gift Cards" />;
}
