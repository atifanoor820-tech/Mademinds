import StorefrontAccountView from "../../../../components/storefront/StorefrontAccountView";

export const metadata = { title: "My account", robots: { index: false, follow: false } };

export default async function StorefrontAccountPage({ params }) {
  const { slug } = await params;
  return <StorefrontAccountView slug={slug} />;
}
