"use client";

import { useEffect, useState } from "react";
import "../../app/landing-stage.css";
import { LANDING_COPY } from "./landingCopy";
import { FloatingThemeControls, LandingFooter, LandingHeader } from "./LandingSections";

const ACCENTS = ["jade", "ember", "rose", "sky", "graphite"];

/**
 * Landing-page chrome (header, footer, theme + accent + language) for inner pages,
 * so every page shares the exact look of the home page.
 * `children` may be a function receiving { theme, accent, lang, copy }.
 */
export default function LandingShell({ children, className = "" }) {
  const [theme, setTheme] = useState("dark");
  const [accent, setAccent] = useState("jade");
  const [lang, setLang] = useState("en");
  // Save preferences only after the saved ones were read, so mount never overwrites them.
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("mm-landing-theme");
      const savedAccent = window.localStorage.getItem("mm-landing-accent");
      const savedLang = window.localStorage.getItem("mm-lang");
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      if (savedAccent && ACCENTS.includes(savedAccent)) setAccent(savedAccent);
      if (savedLang && ["en", "ar", "es"].includes(savedLang)) setLang(savedLang);
    } catch {
      // storage unavailable
    }
    setPrefsLoaded(true);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-dash-theme", theme);
    document.documentElement.setAttribute("data-dash-accent", accent);
    if (!prefsLoaded) return;
    try {
      window.localStorage.setItem("mm-landing-theme", theme);
      window.localStorage.setItem("mm-landing-accent", accent);
    } catch {
      // storage unavailable
    }
  }, [theme, accent, prefsLoaded]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    if (!prefsLoaded) return;
    try {
      window.localStorage.setItem("mm-lang", lang);
    } catch {
      // storage unavailable
    }
  }, [lang, prefsLoaded]);

  const copy = LANDING_COPY[lang] || LANDING_COPY.en;

  return (
    <div className={`mm-landing mm-inner ${className}`} data-theme={theme} data-accent={accent} lang={lang} dir={copy.dir}>
      <LandingHeader theme={theme} lang={lang} setLang={setLang} copy={copy} anchorBase="/" />
      <main id="main-content">
        {typeof children === "function" ? children({ theme, accent, lang, copy }) : children}
      </main>
      <LandingFooter theme={theme} copy={copy} anchorBase="/" />
      <FloatingThemeControls theme={theme} setTheme={setTheme} accent={accent} setAccent={setAccent} />
    </div>
  );
}
