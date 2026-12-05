import "./admin.css";
import "./finance-overview.css";
import "./workspace-theme.css";
import "./commerce.css";
import "./dashboard-stage-theme.css";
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
    <html lang="en" data-dash-theme="dark" data-dash-accent="jade" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(){var d=document.documentElement;d.classList.add('js');try{var dt=localStorage.getItem('mm-landing-theme');if(dt==='dark'||dt==='light'){d.setAttribute('data-dash-theme',dt);}var da=localStorage.getItem('mm-landing-accent');if(da){d.setAttribute('data-dash-accent',da);}var l=localStorage.getItem('mm-lang');if(l){d.lang=l;d.dir=(l==='ar'||l==='ur')?'rtl':'ltr';}var th=localStorage.getItem('mm-theme');if(th){var v=JSON.parse(th).vars;for(var k in v)d.style.setProperty(k,v[k]);}}catch(e){}})()",
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700;800&family=Inter:wght@400;500;600&family=Noto+Sans+Arabic:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <StylesheetGuard />
        <TenantProvider>{children}</TenantProvider>
      </body>
    </html>
  );
}
