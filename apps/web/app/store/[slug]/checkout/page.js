import { StorefrontCheckoutView } from "../../../../components/storefront/StorefrontCheckoutViews";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function StoreCheckoutPage({ params }) {
  const { slug } = await params;
  return <StorefrontCheckoutView slug={slug} />;
}
