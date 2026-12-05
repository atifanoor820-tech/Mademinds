import { StorefrontBlogIndexView } from "../../../../components/storefront/StorefrontViews";

export default async function StorefrontBlogPage({ params }) {
  const { slug } = await params;
  return <StorefrontBlogIndexView slug={slug} />;
}
