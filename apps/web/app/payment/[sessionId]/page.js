import "../../dashboard-css";
import PaymentStatusView from "../../../components/storefront/PaymentStatusView";

export const metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
};

export default async function PaymentPage({ params, searchParams }) {
  const p = await params;
  const q = await searchParams;
  return <PaymentStatusView sessionId={p?.sessionId || ""} autoStart={q?.start === "1"} />;
}
