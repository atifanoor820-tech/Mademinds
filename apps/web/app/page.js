import HomePage from "../components/home/HomePage";
import { ASSETS } from "../components/home/homeContent";
import { HEAD_SCRIPT } from "../components/home/homeHead";
import PlainPrices from "../components/pricing/PlainPrices";
import { PUBLIC_ROBOTS } from "../lib/siteInfo";

const title = "MadeMinds — High-Converting Online Stores Built in 5–7 Days";
const description =
  "We examine your brand, write conversion-focused copy and launch your store in 5–7 working days. No monthly fee for the first 3 months or 30 orders. 0% sales commission.";

export const metadata = {
  metadataBase: new URL("https://www.mademinds.site"),
  robots: PUBLIC_ROBOTS,
  title,
  description,
  openGraph: { type: "website", siteName: "MadeMinds", title, description, url: "/", images: [{ url: ASSETS.OG_IMAGE, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: [ASSETS.OG_IMAGE] },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F4" },
    { media: "(prefers-color-scheme: dark)", color: "#20201E" },
  ],
};

export default function Page() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      <HomePage />
      <PlainPrices />
    </>
  );
}
