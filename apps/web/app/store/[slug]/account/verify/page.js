import { StorefrontAccountActionView } from "../../../../../components/storefront/StorefrontAccountView";

export const metadata = { title: "Confirm email", robots: { index: false, follow: false } };

export default async function VerifyEmailPage({ params }) {
  const { slug } = await params;
  return <StorefrontAccountActionView slug={slug} action="verify" />;
}
