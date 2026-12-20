"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppLink from "@/components/shared/AppLink";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import Flag from "./Flag";
import { CountryFlag } from "./BrandIcon";
import { LANGS, useLang } from "@/i18n";

export function BrandLogo({ light = false }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={light ? "/logo-light.webp" : "/logo.webp"}
      alt="MadeMinds"
      width="1354"
      height="285"
      className="brand-logo"
    />
  );
}

/* ---------- Menu structure (labels come from t.menu) ---------- */
const PLATFORM = [
  { icon: "layout", href: "/features?tab=0" },
  { icon: "card", href: "/features?tab=1" },
  { icon: "truck", href: "/features?tab=2" },
  { icon: "megaphone", href: "/features?tab=3" },
  { icon: "chart", href: "/features?tab=4" },
  { icon: "box", href: "/integrations" },
];
const INDUSTRIES = [
  { key: "fashion", icon: "shirt" },
  { key: "electronics", icon: "cpu" },
  { key: "beauty", icon: "drop" },
  { key: "home", icon: "home" },
  { key: "crafts", icon: "hand" },
  { key: "food", icon: "coffee" },
  { key: "jewelry", icon: "gem" },
  { key: "digital", icon: "download" },
];
const MARKETS = ["PK", "AE", "SA", "GB", "US", "CA", "AU"];
const RESOURCES = [
  { icon: "bolt", href: "/how-it-works" },
  { icon: "languages", href: "/how-it-works#languages" },
  { icon: "mail", href: "/pricing#faq" },
  { icon: "users", href: "/about" },
];

function LangSwitcher() {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = LANGS.find((l) => l.code === lang);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`lang ${open ? "is-open" : ""}`} ref={ref}>
      <button
        className="lang__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.meta.language}
        onClick={() => setOpen((o) => !o)}
      >
        <Flag code={current.code} size={14} />
        <span>{current.short}</span>
        <Icon name="chevronDown" size={14} className="lang__chev" />
      </button>
      <ul className="lang__menu" role="listbox" aria-label={t.meta.language}>
        {LANGS.map((l) => (
          <li key={l.code}>
            <button
              role="option"
              aria-selected={l.code === lang}
              className={l.code === lang ? "is-on" : ""}
              lang={l.code}
              onClick={() => {
                setLang(l.code);
                setOpen(false);
              }}
            >
              <Flag code={l.code} size={16} />
              <span className="lang__label">{l.label}</span>
              {l.code === lang && <Icon name="check" size={16} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MenuItem({ href, icon, title, desc, onNavigate }) {
  return (
    <Link href={href} className="mm__item" onClick={onNavigate}>
      <span className="mm__icon">
        <Icon name={icon} size={18} />
      </span>
      <span className="mm__text">
        <b>{title}</b>
        {desc && <span>{desc}</span>}
      </span>
    </Link>
  );
}

function Promo({ m, onNavigate }) {
  return (
    <div className="mm__promo">
      <p className="mm__promo-title">{m.promoTitle}</p>
      <p className="mm__promo-body">{m.promoBody}</p>
      <Link href="/start" className="btn btn--accent btn--sm" onClick={onNavigate}>
        {m.promoCta}
        <Icon name="arrowRight" size={15} />
      </Link>
    </div>
  );
}

export default function Nav() {
  const { t, lang, setLang } = useLang();
  const m = t.menu;
  const pathname = usePathname();
  const ref = useRef(null);
  const closeTimer = useRef(null);
  const [open, setOpen] = useState(false); // mobile sheet
  const [menu, setMenu] = useState(null); // desktop mega menu key
  const [group, setGroup] = useState(null); // mobile accordion
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const p = Math.min(window.scrollY / 140, 1);
      ref.current?.style.setProperty("--p", p.toFixed(3));
      setScrolled(p > 0.5);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) window.__lenis?.stop();
    else window.__lenis?.start();
  }, [open]);

  // close everything on navigation
  useEffect(() => {
    setOpen(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e) => e.key === "Escape" && setMenu(null);
    const onDown = (e) => !ref.current?.contains(e.target) && setMenu(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menu]);

  const enter = (key) => {
    clearTimeout(closeTimer.current);
    setMenu(key);
  };
  const leave = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setMenu(null), 160);
  };
  const done = () => {
    setMenu(null);
    setOpen(false);
  };

  const isActive = (href) => pathname === href || pathname.startsWith(href + "/");

  const trigger = (id, label, base) => (
    <button
      key={id}
      className={`nav__link nav__trigger ${menu === id ? "is-open" : ""} ${base && isActive(base) ? "is-active" : ""}`}
      aria-expanded={menu === id}
      onMouseEnter={() => enter(id)}
      onMouseLeave={leave}
      onFocus={() => enter(id)}
      onClick={() => setMenu(menu === id ? null : id)}
    >
      {label}
      <Icon name="chevronDown" size={14} />
    </button>
  );

  return (
    <header
      ref={ref}
      className={`nav ${scrolled ? "is-scrolled" : ""} ${open ? "is-open" : ""} ${menu ? "has-menu" : ""}`}
    >
      <div className="container nav__inner">
        <Link href="/" className="nav__brand" aria-label="MadeMinds home">
          <BrandLogo />
        </Link>
        <nav className="nav__links" aria-label="Primary">
          {trigger("platform", m.platform, "/features")}
          {trigger("solutions", m.solutions)}
          <Link href="/pricing" className={`nav__link ${isActive("/pricing") ? "is-active" : ""}`}>
            {m.pricing}
          </Link>
          <Link href="/themes" className={`nav__link ${isActive("/themes") ? "is-active" : ""}`}>
            {m.stores}
          </Link>
          <Link href="/themes" className={`nav__link ${isActive("/themes") ? "is-active" : ""}`}>
            {m.themes}
          </Link>
          {trigger("resources", m.resources)}
        </nav>
        <div className="nav__actions">
          <LangSwitcher />
          <AppLink href="/login" className="nav__login">
            {t.nav.signIn}
          </AppLink>
          <Link href="/start" className="btn btn--primary btn--sm nav__cta">
            {t.nav.start}
          </Link>
          <button
            className="nav__toggle"
            aria-label={open ? t.nav.menuClose : t.nav.menuOpen}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>

      {/* Desktop mega menus */}
      <div className={`mm ${menu ? "is-open" : ""}`} onMouseEnter={() => menu && enter(menu)} onMouseLeave={leave}>
        <div className="container mm__inner" key={menu || "none"}>
          {menu === "platform" && (
            <>
              <div className="mm__grid mm__grid--2">
                {PLATFORM.map((x, i) => (
                  <MenuItem key={x.href} href={x.href} icon={x.icon} title={m.platformItems[i].t} desc={m.platformItems[i].d} onNavigate={done} />
                ))}
              </div>
              <Promo m={m} onNavigate={done} />
            </>
          )}
          {menu === "solutions" && (
            <>
              <div className="mm__col">
                <p className="mm__label">{m.byIndustry}</p>
                <div className="mm__grid mm__grid--2 mm__grid--tight">
                  {INDUSTRIES.map((x, i) => (
                    <MenuItem key={x.key} href={"/themes"} icon={x.icon} title={t.showcase.industries[i]} onNavigate={done} />
                  ))}
                </div>
              </div>
              <div className="mm__col mm__col--markets">
                <p className="mm__label">{m.byMarket}</p>
                <div className="mm__markets">
                  {MARKETS.map((cc) => (
                    <Link key={cc} href={"/themes"} className="mm__market" onClick={done}>
                      <CountryFlag cc={cc} height={14} />
                      {t.global.countries[cc]}
                    </Link>
                  ))}
                </div>
              </div>
              <Promo m={m} onNavigate={done} />
            </>
          )}
          {menu === "resources" && (
            <>
              <div className="mm__grid mm__grid--2">
                {RESOURCES.map((x, i) => (
                  <MenuItem key={x.href} href={x.href} icon={x.icon} title={m.resourceItems[i].t} desc={m.resourceItems[i].d} onNavigate={done} />
                ))}
              </div>
              <Promo m={m} onNavigate={done} />
            </>
          )}
        </div>
      </div>

      {/* Mobile sheet */}
      <div className="nav__sheet" aria-hidden={!open}>
        <div className="msheet">
          {[
            { id: "platform", label: m.platform, items: PLATFORM.map((x, i) => ({ href: x.href, icon: x.icon, title: m.platformItems[i].t })) },
            {
              id: "solutions",
              label: m.solutions,
              items: INDUSTRIES.map((x, i) => ({ href: "/themes", icon: x.icon, title: t.showcase.industries[i] })),
            },
          ].map((g) => (
            <div className={`msheet__group ${group === g.id ? "is-open" : ""}`} key={g.id}>
              <button className="msheet__head" onClick={() => setGroup(group === g.id ? null : g.id)} aria-expanded={group === g.id}>
                {g.label}
                <Icon name="chevronDown" size={18} />
              </button>
              <div className="msheet__body">
                <div>
                  {g.items.map((x) => (
                    <Link key={x.href} href={x.href} className="msheet__item" onClick={done}>
                      <Icon name={x.icon} size={17} />
                      {x.title}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <Link href="/pricing" className="msheet__link" onClick={done}>
            {m.pricing}
            <Icon name="arrowRight" size={18} />
          </Link>
          <Link href="/themes" className="msheet__link" onClick={done}>
            {m.stores}
            <Icon name="arrowRight" size={18} />
          </Link>
          <Link href="/themes" className="msheet__link" onClick={done}>
            {m.themes}
          </Link>
          <div className={`msheet__group ${group === "resources" ? "is-open" : ""}`}>
            <button className="msheet__head" onClick={() => setGroup(group === "resources" ? null : "resources")} aria-expanded={group === "resources"}>
              {m.resources}
              <Icon name="chevronDown" size={18} />
            </button>
            <div className="msheet__body">
              <div>
                {RESOURCES.map((x, i) => (
                  <Link key={x.href} href={x.href} className="msheet__item" onClick={done}>
                    <Icon name={x.icon} size={17} />
                    {m.resourceItems[i].t}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="nav__sheet-langs">
          {LANGS.map((l) => (
            <button key={l.code} lang={l.code} className={l.code === lang ? "is-on" : ""} onClick={() => setLang(l.code)}>
              <Flag code={l.code} size={13} />
              {l.label}
            </button>
          ))}
        </div>
        <Link href="/start" className="btn btn--primary" onClick={done}>
          {t.nav.start}
        </Link>
      </div>
    </header>
  );
}
