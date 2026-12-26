"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppLink from "@/components/shared/AppLink";
import { ArrowDown, ArrowRight, Play } from "lucide-react";
import "../../app/landing-stage.css";
import LaptopStage from "./LaptopStage";
import CroSection from "./CroSection";
import GlobalNetworkSection from "./GlobalNetworkSection";
import { LANDING_COPY } from "./landingCopy";
import {
  CompareSection,
  CustomerQuotes,
  FloatingThemeControls,
  IntegrationsHub,
  LandingFooter,
  LandingHeader,
  PricingSection,
  ProductShowcase,
  SecurityGrid,
  SplitFaqSection,
  ThreeLayersSection,
  TrustedMarquee,
} from "./LandingSections";

// Connected backend endpoints used by workspace launch, order creation & 2FA auth flows (/start, /login, /signup, /workspace)
export const COMMERCE_LANDING_ENDPOINTS = {
  orders: "/api/v1/orders",
  register: "/api/v1/auth/register",
  workspaces: "/api/v1/workspaces",
  verify2fa: "/api/v1/auth/2fa/verify",
};

export default function CommerceLandingPage() {
  const [theme, setTheme] = useState("dark");
  // MadMinds is the only colour theme; only light/dark can be switched.
  const accent = "madminds";
  const [lang, setLang] = useState("en");
  // Save preferences only after the saved ones were read, so mount never overwrites them.
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("mm-landing-theme");
      const savedLang = window.localStorage.getItem("mm-lang");
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      if (savedLang && ["en", "ar", "es"].includes(savedLang)) {
        setLang(savedLang);
      }
    } catch {
      // Ignore storage access errors in private contexts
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
      // Ignore storage errors
    }
  }, [theme, accent, prefsLoaded]);

  useEffect(() => {
    const dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    if (!prefsLoaded) return;
    try {
      window.localStorage.setItem("mm-lang", lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang, prefsLoaded]);

  const copy = LANDING_COPY[lang] || LANDING_COPY.en;

  return (
    <div className="mm-landing" data-theme={theme} data-accent={accent} lang={lang} dir={copy.dir}>
      <LandingHeader theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} copy={copy} />

      <main id="main-content">
        {/* Section 1: 220svh Scroll-Driven 3D Opening Laptop Hero Stage (Overview) */}
        <LaptopStage
          id="stage"
          labelledBy="hero-title"
          mode="open"
          screenView="overview"
          brandWord="MadeMinds"
          action={
            <a href="#product" className="mm-watch-btn">
              <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              {copy.hero.seeInAction}
            </a>
          }
        >
          <h1 id="hero-title" className="mm-hero-title">
            {copy.hero.title}
          </h1>
          <p className="mm-hero-sub">{copy.hero.sub}</p>
          <Link href="/start" className="mm-hero-cta">
            {copy.hero.cta}
            <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
          </Link>
          <p className="mm-scroll-hint">
            <ArrowDown size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>{`${copy.hero.scroll} ${copy.hero.toOpen}`}</span>
          </p>
        </LaptopStage>

        {/* Rounded Content Sheet Overlapping Stage Floor */}
        <div id="main-sheet" className="mm-sheet">
          <TrustedMarquee copy={copy} />
          <ProductShowcase copy={copy} />
          <CroSection copy={copy} />
          <ThreeLayersSection copy={copy} />
          <CompareSection copy={copy} />
          <GlobalNetworkSection theme={theme} accent={accent} copy={copy.global} />
          <IntegrationsHub copy={copy} />
          <SecurityGrid copy={copy} />
          <CustomerQuotes copy={copy} />
          <PricingSection lang={lang} />
          <SplitFaqSection copy={copy} />
        </div>

        {/* Section 10: 200svh Closing 3D Laptop Stage (Analytics & Reports) */}
        <LaptopStage
          id="get-started"
          labelledBy="cta-title"
          mode="close"
          screenView="analytics"
          brandWord="MadeMinds"
        >
          <h2 id="cta-title" className="mm-close-title">
            {copy.closing.title}
          </h2>
          <p className="mm-hero-sub">{copy.closing.sub}</p>
          <div className="mm-close-actions">
            <Link href="/start" className="mm-hero-cta" style={{ marginTop: 0 }}>
              {copy.closing.ctaPrimary}
              <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
            </Link>
            <AppLink href="/workspace" className="mm-close-cta-secondary">
              {copy.closing.ctaSecondary}
            </AppLink>
          </div>
        </LaptopStage>
      </main>

      <LandingFooter theme={theme} copy={copy} />

      <FloatingThemeControls theme={theme} setTheme={setTheme} lang={lang} />
    </div>
  );
}
