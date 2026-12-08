import { StorefrontProductsView } from "../../../../../components/storefront/StorefrontCatalogViews";
import { getCollection, getSeo, pageMetadata } from "../../../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug, handle } = await params;
  const [seo, item] = await Promise.all([getSeo(slug), getCollection(slug, handle)]);
  return pageMetadata(seo, item && { title: item.seoTitle || item.title, description: item.seoDescription || item.description, image: item.imageUrl }, { path: `/collections/${encodeURIComponent(item?.handle)}` });
}

export default async function StorefrontCollectionPage({ params }) {
  const { slug, handle } = await params;
  return <StorefrontProductsView slug={slug} collection={decodeURIComponent(handle)} />;
}
