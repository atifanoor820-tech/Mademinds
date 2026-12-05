import { headers } from "next/headers";
import { StoreBaseProvider } from "../../../components/storefront/StoreBase";

export default async function StorefrontLayout({ children }) {
  const h = await headers();
  const base = h.get("x-store-base");
  return <StoreBaseProvider base={base === null ? null : base}>{children}</StoreBaseProvider>;
}
