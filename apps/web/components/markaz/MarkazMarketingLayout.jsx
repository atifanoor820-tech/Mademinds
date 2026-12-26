"use client";

import "../../app/markaz/globals.css";
import "../../app/markaz/brand.css";
import "../../app/markaz/directory.css";
import "../../app/markaz/platform.css";
import "../../app/markaz/cards.css";
import "../../app/markaz/global.css";
import "../../app/markaz/products.css";
import "../../app/markaz/refine.css";
import "../../app/markaz/lang.css";
import "../../app/markaz/pages.css";
import "../../app/markaz/zid.css";
import "../../app/markaz/consistent.css";
import "../../app/markaz-bridge.css";
import { usePathname } from "next/navigation";
import LandingShell from "../landing/LandingShell";
import { RevealObserver } from "./motion";
import { LangProvider } from "@/i18n";

/*
 * Inner marketing pages render the Markaz sections inside the landing-page shell
 * (same header, footer, dark/light + accent controls as the home page).
 * markaz-bridge.css maps the Markaz tokens onto the landing theme.
 */
export default function MarkazMarketingLayout({ children }) {
  const pathname = usePathname();
  return (
    <LandingShell className="mz-bridge">
      {({ lang }) => (
        <LangProvider lang={lang}>
          <div key={pathname}>{children}</div>
          <RevealObserver routeKey={pathname} />
        </LangProvider>
      )}
    </LandingShell>
  );
}
