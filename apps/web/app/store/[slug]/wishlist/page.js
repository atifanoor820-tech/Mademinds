import StorefrontWishlistView from "../../../../components/storefront/StorefrontWishlistView";

export const metadata = { title: "Wishlist", robots: { index: false, follow: false } };

export default async function StoreWishlistPage({ params }) {
  const { slug } = await params;
  return <StorefrontWishlistView slug={slug} />;
}
