import { StorefrontBlogPostView } from "../../../../../components/storefront/StorefrontViews";

export default async function StorefrontBlogPostPage({ params }) {
  const { slug, handle } = await params;
  return <StorefrontBlogPostView slug={slug} handle={handle} />;
}
