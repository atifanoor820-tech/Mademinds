import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Wholesale",
  description: "Customer groups and price lists",
};

export default function WholesalePage() {
  return <AdminClientWrapper initialSection="Wholesale" />;
}
