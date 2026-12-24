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
  const country = (h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || "").toUpperCase();
  return <StoreBaseProvider base={base === null ? null : base} country={country}>{children}</StoreBaseProvider>;
}
