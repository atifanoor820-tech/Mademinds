import { StorefrontProductsView, StorefrontProductView } from "../../../../components/storefront/StorefrontCatalogViews";
import { StorefrontCartView, StorefrontCheckoutView } from "../../../../components/storefront/StorefrontCheckoutViews";
import { StorefrontHomeView } from "../../../../components/storefront/StorefrontViews";

export const metadata = { robots: { index: false, follow: false } };

/**
 * Pages for the store editor's live preview (?page=products|product|cart|checkout|thanks, else the default-design
 * home page). Cart and checkout show sample items and never change a real cart or place an order.
 */
export default async function StorefrontPreviewPage({ params, searchParams }) {
  const { slug } = await params;
  const { page } = await searchParams;
  if (page === "products") return <StorefrontProductsView slug={slug} preview />;
  if (page === "product") return <StorefrontProductView slug={slug} preview />;
  if (page === "cart") return <StorefrontCartView slug={slug} preview />;
  if (page === "checkout" || page === "thanks") return <StorefrontCheckoutView slug={slug} preview thanks={page === "thanks"} />;
  return <StorefrontHomeView slug={slug} preview />;
}
