import { StorefrontPageView } from "../../../../../components/storefront/StorefrontViews";
import { getPage, getSeo, pageMetadata } from "../../../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug, handle } = await params;
  const [seo, item] = await Promise.all([getSeo(slug), getPage(slug, handle)]);
  return pageMetadata(seo, item && { title: item.seoTitle || item.title, description: item.seoDescription || item.bodyHtml }, { path: `/pages/${encodeURIComponent(item?.handle)}` });
}

export default async function StorefrontCustomPage({ params }) {
  const { slug, handle } = await params;
  return <StorefrontPageView slug={slug} handle={handle} />;
}
