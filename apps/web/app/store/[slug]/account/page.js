import StorefrontAccountView from "../../../../components/storefront/StorefrontAccountView";

export const metadata = { title: "My account" };

export default async function StorefrontAccountPage({ params }) {
  const { slug } = await params;
  return <StorefrontAccountView slug={slug} />;
}
