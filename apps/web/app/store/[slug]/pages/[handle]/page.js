import { StorefrontPageView } from "../../../../../components/storefront/StorefrontViews";

export default async function StorefrontCustomPage({ params }) {
  const { slug, handle } = await params;
  return <StorefrontPageView slug={slug} handle={handle} />;
}
