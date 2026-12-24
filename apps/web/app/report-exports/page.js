import "../dashboard-css";
import AdminClientWrapper from "../../components/AdminClientWrapper";

export const metadata = {
  title: "Scheduled Reports",
  description: "Reports made and emailed on a schedule",
};

export default function ReportExportsPage() {
  return <AdminClientWrapper initialSection="Scheduled Reports" />;
}
