import { StorefrontAccountActionView } from "../../../../../components/storefront/StorefrontAccountView";

export const metadata = { title: "Reset password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage({ params }) {
  const { slug } = await params;
  return <StorefrontAccountActionView slug={slug} action="reset" />;
}
