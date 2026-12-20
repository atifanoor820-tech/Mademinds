import "./fonts.css";
import "./public-base.css";
import StylesheetGuard from "../components/StylesheetGuard";
import { TenantProvider } from "../lib/tenantContext";

export const metadata = {
  title: {
    default: "MadeMinds — CommerceOS E-Commerce Management Platform",
    template: "%s | MadeMinds",
  },
  description:
    "Launch a fully working online store and manage multi-warehouse inventory, COD verification, couriers, and finance in one clean system.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#030605",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-dash-theme="dark" data-dash-accent="madminds" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(){var d=document.documentElement;d.classList.add('js');try{var dt=localStorage.getItem('mm-landing-theme');if(dt==='dark'||dt==='light'){d.setAttribute('data-dash-theme',dt);}var l=localStorage.getItem('mm-lang');if(l){d.lang=l;d.dir=(l==='ar'||l==='ur')?'rtl':'ltr';}}catch(e){}})()",
          }}
        />
        <link rel="preload" href="/fonts/inter-latin-v1.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <StylesheetGuard />
        <TenantProvider>{children}</TenantProvider>
      </body>
    </html>
  );
}
