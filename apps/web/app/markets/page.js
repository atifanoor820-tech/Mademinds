import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Markets & Languages",
  description: "Currencies, prices by country and store languages",
};

export default function MarketsPage() {
  return <AdminClientWrapper initialSection="Markets & Languages" />;
}
