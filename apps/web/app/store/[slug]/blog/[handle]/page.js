import { StorefrontBlogPostView } from "../../../../../components/storefront/StorefrontViews";
import { getPost, getSeo, pageMetadata } from "../../../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug, handle } = await params;
  const [seo, item] = await Promise.all([getSeo(slug), getPost(slug, handle)]);
  return pageMetadata(seo, item && { title: item.seoTitle || item.title, description: item.seoDescription || item.bodyHtml, image: item.coverImageUrl }, { path: `/blog/${encodeURIComponent(item?.handle)}`, type: "article" });
}

export default async function StorefrontBlogPostPage({ params }) {
  const { slug, handle } = await params;
  return <StorefrontBlogPostView slug={slug} handle={handle} />;
}
