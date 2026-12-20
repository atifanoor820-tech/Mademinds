import "../../dashboard-css";
import { headers } from "next/headers";
import { StoreBaseProvider } from "../../../components/storefront/StoreBase";
import { getSeo, layoutMetadata } from "../../../lib/storeSeo";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return layoutMetadata(await getSeo(slug));
}

export default async function StorefrontLayout({ children }) {
  const h = await headers();
  const base = h.get("x-store-base");
  return <StoreBaseProvider base={base === null ? null : base}>{children}</StoreBaseProvider>;
}
