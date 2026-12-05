"use client";

import { usePathname } from "next/navigation";
import Nav from "./Nav";
import Footer from "./Footer";
import ThemeDock from "./ThemeDock";
import SmoothScroll from "./SmoothScroll";
import { RevealObserver } from "./motion";
import { LangProvider } from "@/i18n";

/* Everything shared by every page: language, navbar, footer, smooth scroll, colour widget. */
export default function SiteShell({ children }) {
  const pathname = usePathname();
  return (
    <LangProvider>
      <Nav />
      <main key={pathname}>{children}</main>
      <Footer />
      <RevealObserver routeKey={pathname} />
      <SmoothScroll />
      <ThemeDock />
    </LangProvider>
  );
}
