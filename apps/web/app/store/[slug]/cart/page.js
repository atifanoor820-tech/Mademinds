import { StorefrontCartView } from "../../../../components/storefront/StorefrontCheckoutViews";

export const metadata = { title: "Cart", robots: { index: false, follow: false } };

export default async function StoreCartPage({ params }) {
  const { slug } = await params;
  return <StorefrontCartView slug={slug} />;
}
