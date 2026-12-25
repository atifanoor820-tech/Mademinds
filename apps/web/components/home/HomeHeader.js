"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, Moon, Sun, X } from "lucide-react";
import AppLink from "@/components/shared/AppLink";
import { LANDING_LANGUAGES } from "../landing/landingCopy";
import { Logo } from "./Brand";

const NAV = [
  ["product", "#product"],
  ["how", "#how-it-works"],
  ["themes", "#themes"],
  ["demos", "#demos"],
  ["compare", "#why"],
  ["pricing", "#pricing"],
  ["faq", "#faq"],
];

function Languages({ lang, setLang, label }) {
  return (
    <div className="hm-langs" role="group" aria-label={label}>
      {LANDING_LANGUAGES.map((item) => (
        <button key={item.code} type="button" lang={item.code} aria-pressed={item.code === lang} onClick={() => setLang(item.code)}>
          {item.native}
        </button>
      ))}
    </div>
  );
}

export default function HomeHeader({ theme, toggleTheme, lang, setLang, t, base, home = "" }) {
  const [scrolled, setScrolled] = useState(false);
  const [overAnchor, setOverAnchor] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const moreRef = useRef(null);
  const sheetRef = useRef(null);
  const menuButtonRef = useRef(null);

  // On other pages, links to a part of the home page go through it: /#pricing
  const to = (href) => (href.startsWith("#") ? home + href : href);
  const kind = (href) => (to(href).startsWith("#") ? "a" : Link);
  const Brand = home ? Link : "a";

  const more = [
    ...base.header.menu.filter((m) => ["#global", "#integrations", "#security"].includes(m.href)),
    ...base.header.extraLinks,
  ];

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      setScrolled(window.scrollY > 80);
      setOverAnchor(
        [...document.querySelectorAll("[data-anchor-band]")].some((el) => {
          const box = el.getBoundingClientRect();
          return box.top <= 32 && box.bottom > 32;
        })
      );
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setMoreOpen(false);
      moreRef.current?.querySelector("button")?.focus();
    };
    const onDown = (e) => !moreRef.current?.contains(e.target) && setMoreOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [moreOpen]);

  // Full-screen menu: the page behind it does not scroll and focus stays inside.
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const sheet = sheetRef.current;
    const opener = menuButtonRef.current;
    const root = document.documentElement;
    root.style.overflowY = "hidden";
    sheet.querySelector("button")?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") setSheetOpen(false);
      if (e.key !== "Tab") return;
      const items = [...sheet.querySelectorAll("a, button")];
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement !== edge) return;
      e.preventDefault();
      (e.shiftKey ? items[items.length - 1] : items[0]).focus();
    };
    const wide = window.matchMedia("(min-width: 901px)");
    const onWide = () => wide.matches && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      root.style.overflowY = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      opener?.focus();
    };
  }, [sheetOpen]);

  const themeButton = (
    <button type="button" className="hm-round hm-mode" aria-label={theme === "dark" ? t.toLight : t.toDark} onClick={toggleTheme}>
      <Moon size={17} strokeWidth={1.7} className="hm-mode__moon" aria-hidden="true" />
      <Sun size={17} strokeWidth={1.7} className="hm-mode__sun" aria-hidden="true" />
    </button>
  );

  return (
    <>
      <header className="hm-header" data-scrolled={scrolled || undefined} data-over-anchor={overAnchor || undefined}>
        <Brand href={home || "#stage"} className="hm-brand" aria-label="Mademinds home">
          <Logo />
          <span>Mademinds</span>
        </Brand>

        <nav className="hm-nav" aria-label="Main">
          {NAV.map(([key, href], i) => {
            const Item = kind(href);
            return (
              <Item key={key} href={to(href)} style={{ "--i": i }}>
                {t.nav[key]}
              </Item>
            );
          })}
          <div ref={moreRef} className="hm-more" style={{ "--i": NAV.length }}>
            <button type="button" aria-expanded={moreOpen} aria-controls="hm-more-menu" onClick={() => setMoreOpen((v) => !v)}>
              {t.nav.more}
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            {moreOpen ? (
              <div id="hm-more-menu" className="hm-more__menu">
                {more.map((item) => {
                  const Item = kind(item.href);
                  return (
                    <Item key={item.href} href={to(item.href)} onClick={() => setMoreOpen(false)}>
                      {item.label}
                      <small>{item.sub}</small>
                    </Item>
                  );
                })}
                <AppLink href="/workspace">
                  {base.header.workspace}
                </AppLink>
                <Languages lang={lang} setLang={setLang} label={t.language} />
              </div>
            ) : null}
          </div>
        </nav>

        <div className="hm-header__side">
          {themeButton}
          <AppLink href="/login" className="hm-btn hm-btn--line hm-signin">
            {base.header.signIn}
          </AppLink>
          <Link href="/start" className="hm-btn hm-header__cta">
            {t.cta}
          </Link>
          <button ref={menuButtonRef} type="button" className="hm-round hm-burger" aria-label={t.openMenu} aria-expanded={sheetOpen} onClick={() => setSheetOpen(true)}>
            <Menu size={19} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </header>

      {sheetOpen ? (
        <div ref={sheetRef} className="hm-sheet" role="dialog" aria-modal="true" aria-label={t.nav.more}>
          <button type="button" className="hm-round hm-sheet__close" aria-label={t.closeMenu} onClick={() => setSheetOpen(false)}>
            <X size={19} strokeWidth={1.7} aria-hidden="true" />
          </button>
          <nav aria-label="Main">
            {NAV.map(([key, href]) => {
              const Item = kind(href);
              return (
                <Item key={key} href={to(href)} onClick={() => setSheetOpen(false)}>
                  {t.nav[key]}
                </Item>
              );
            })}
            {more.map((item) => {
              const Item = kind(item.href);
              return (
                <Item key={item.href} href={to(item.href)} className="is-small" onClick={() => setSheetOpen(false)}>
                  {item.label}
                </Item>
              );
            })}
            <AppLink href="/login" className="is-small">
              {base.header.signIn}
            </AppLink>
            <AppLink href="/workspace" className="is-small">
              {base.header.workspace}
            </AppLink>
          </nav>
          <Languages lang={lang} setLang={setLang} label={t.language} />
        </div>
      ) : null}
    </>
  );
}
