"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "../../app/home.css";
import { LANDING_COPY } from "../landing/landingCopy";
import { startChatWidget } from "../../lib/chatWidget";
import { startSiteEvents } from "../../lib/siteEvents";
import WhatsAppButton from "../WhatsAppButton";
import { HOME_COPY } from "./homeContent";
import { FONTS_URL, THEME_CHOSEN, THEME_KEY } from "./homeHead";
import { useRise } from "./hooks";
import HomeHeader from "./HomeHeader";
import { HomeFooter, StickyBar } from "./Closing";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const stored = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // private windows
  }
};
const store = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // private windows
  }
};

/**
 * Header, footer, light/dark mode and language of the grass design. The page itself is `children({ t, base, lang })`, and
 * its first section needs id="stage" (the phone button bar appears once that has scrolled away).
 * `home` is the path of the home page when this is another page ("/"), so that links like #pricing still work.
 */
export default function PageShell({ home = "", children }) {
  const pageRef = useRef(null);
  const [theme, setTheme] = useState("light");
  const [lang, setLang] = useState("en");

  // homeHead.js sets data-theme before the first paint. Arriving from another page of the site, that script does not
  // run again, so the same choice is made here.
  useBeforePaint(() => {
    const root = document.documentElement;
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const saved = stored(THEME_CHOSEN) ? stored(THEME_KEY) : null;
    const first = saved === "dark" || saved === "light" ? saved : dark.matches ? "dark" : "light";
    root.setAttribute("data-theme", first);
    setTheme(first);
    // The other pages keep their own switch; they start in the mode seen here.
    if (!stored(THEME_KEY)) store(THEME_KEY, first);
    const savedLang = stored("mm-lang");
    if (HOME_COPY[savedLang]) setLang(savedLang);
    if (!document.querySelector(`link[rel="stylesheet"][href="${FONTS_URL}"]`)) {
      document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: FONTS_URL }));
    }
    return () => root.removeAttribute("data-theme");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    setTheme(next);
    store(THEME_KEY, next);
    store(THEME_CHOSEN, "1");
  };

  const chooseLang = (next) => {
    setLang(next);
    store("mm-lang", next);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(startSiteEvents, []);
  useEffect(startChatWidget, []);
  useRise(pageRef);

  // Coming from another page to a part of this one (/#pricing), the sections are not in place yet when Next.js looks for it.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return undefined;
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "instant" }), 60);
    return () => clearTimeout(timer);
  }, []);

  const t = HOME_COPY[lang];
  const base = LANDING_COPY[lang];

  return (
    <div ref={pageRef} className="hm" lang={lang} dir={base.dir}>
      <HomeHeader theme={theme} toggleTheme={toggleTheme} lang={lang} setLang={chooseLang} t={t} base={base} home={home} />
      <main id="main-content">{children({ t, base, lang })}</main>
      <HomeFooter t={t} base={base} home={home} />
      <StickyBar lang={lang} home={home} />
      <WhatsAppButton />
    </div>
  );
}
