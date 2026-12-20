import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Email Templates",
  description: "Customer notification email templates",
};

export default function EmailTemplatesPage() {
  return <AdminClientWrapper initialSection="Email Templates" />;
}
