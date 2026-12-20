import "../../dashboard-css";
import CheckoutLinkPage from "../../../components/storefront/CheckoutLinkPage";

export const metadata = {
  title: "Express Checkout",
  description: "Complete your verified order via MadeMinds Express Checkout.",
  robots: { index: false, follow: false },
};

export default async function PayTokenPage({ params }) {
  const resolved = await params;
  return <CheckoutLinkPage token={resolved?.token || ""} />;
}
