import { StorefrontBlogIndexView } from "../../../../components/storefront/StorefrontViews";
import { getSeo, pageMetadata } from "../../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return pageMetadata(await getSeo(slug), { title: "Blog" }, { path: "/blog" });
}

export default async function StorefrontBlogPage({ params }) {
  const { slug } = await params;
  return <StorefrontBlogIndexView slug={slug} />;
}
