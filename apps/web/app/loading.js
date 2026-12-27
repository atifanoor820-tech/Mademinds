"use client";

import { usePathname } from "next/navigation";
import AdminLoadingShell from "../components/AdminLoadingShell";
import BrandLoader from "../components/BrandLoader";

// Public, landing-style pages get the centred logo loader; the dashboard keeps its skeleton.
const PUBLIC_ROUTES = [
  "about", "features", "how-it-works", "integrations", "pricing", "start", "stores", "themes",
  "login", "signup", "landing", "markaz", "docs", "developers", "developer-docs", "platform",
  "invite", "pay", "payment", "track", "store", "terms", "privacy", "refund-policy",
];

function isPublicPath(pathname = "/") {
  const first = pathname.split("/")[1] || "";
  return first === "" || PUBLIC_ROUTES.includes(first);
}

export default function Loading() {
  const pathname = usePathname();
  return isPublicPath(pathname) ? <BrandLoader /> : <AdminLoadingShell />;
}
