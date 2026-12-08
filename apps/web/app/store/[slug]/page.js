import { StorefrontHomeView } from "../../../components/storefront/StorefrontViews";
import { getSeo, pageMetadata } from "../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const seo = await getSeo(slug);
  return seo ? pageMetadata(seo, { description: seo.homeDescription }) : {};
}

export default async function StorefrontPage({ params }) {
  const { slug } = await params;
  return <StorefrontHomeView slug={slug} />;
}
