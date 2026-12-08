import { StorefrontProductsView } from "../../../../components/storefront/StorefrontCatalogViews";
import { pageSettings } from "../../../../lib/storePages";
import { getSeo, pageMetadata } from "../../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const seo = await getSeo(slug);
  const { heading, text } = pageSettings(seo, "products");
  return pageMetadata(seo, { title: heading, description: text }, { path: "/products" });
}

const first = (v) => String((Array.isArray(v) ? v[0] : v) || "").slice(0, 120);

export default async function StorefrontProductsPage({ params, searchParams }) {
  const { slug } = await params;
  const { q, category, sort } = await searchParams;
  return <StorefrontProductsView slug={slug} initial={{ q: first(q), category: first(category), sort: first(sort) }} />;
}
