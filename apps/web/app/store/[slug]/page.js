import { StorefrontHomeView } from "../../../components/storefront/StorefrontViews";

export default async function StorefrontPage({ params }) {
  const { slug } = await params;
  return <StorefrontHomeView slug={slug} />;
}
