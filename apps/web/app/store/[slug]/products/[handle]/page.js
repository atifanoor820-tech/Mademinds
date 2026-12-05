import { StorefrontProductView } from "../../../../../components/storefront/StorefrontViews";

export default async function StorefrontProductPage({ params }) {
  const { slug, handle } = await params;
  return <StorefrontProductView slug={slug} handle={handle} />;
}
