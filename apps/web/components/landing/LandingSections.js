"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { siFacebook, siGoogle, siMeta, siSalla, siShopify } from "simple-icons";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  CreditCard,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Mail,
  MessageSquare,
  Moon,
  Package,
  Palette,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Tag,
  Truck,
  Users,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import Flag from "../markaz/Flag";
import { CountryFlag, siteIcon } from "../markaz/BrandIcon";
import { LANDING_COPY, LANDING_LANGUAGES } from "./landingCopy";
import { THEMES, CAT_LABEL } from "./themesData";

// ============================================================================
// Shared Visual Helpers (Real MadeMinds Logo, Scroll Reveal, 3D Tilt Card)
// ============================================================================

export function BrandMark({ size = 22 }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/mark.png"
      alt="MadeMinds"
      width={Math.round(size * 1.48)}
      height={size}
      style={{ height: size, width: "auto" }}
      className="mm-brand-mark-img"
    />
  );
}

export function MadeMindsLogo({ light = true, height = 22 }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={light ? "/logo-light.png" : "/logo.png"}
      alt="MadeMinds"
      width={1354}
      height={285}
      style={{ height, width: "auto" }}
      className="mm-brand-logo-img"
    />
  );
}

export function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`mm-reveal ${visible ? "is-in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}s` }}
    >
      {children}
    </div>
  );
}

function TiltSurface({ children, className = "" }) {
  const cardRef = useRef(null);

  const onMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--tilt-x", `${(-y * 5.5).toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${(x * 5.5).toFixed(2)}deg`);
  };

  const onLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
  };

  return (
    <div className="mm-tilt-wrap">
      <div ref={cardRef} className={className} onPointerMove={onMove} onPointerLeave={onLeave}>
        {children}
      </div>
    </div>
  );
}

// ============================================================================
// Floating Pill Header with Flag Language Switcher & Slide-Down Menu
// ============================================================================

export function LandingHeader({ theme = "dark", lang = "en", setLang, copy = LANDING_COPY.en, anchorBase = "" }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [onSheet, setOnSheet] = useState(false);
  const langWrapRef = useRef(null);

  const currentLang = LANDING_LANGUAGES.find((l) => l.code === lang) || LANDING_LANGUAGES[0];
  const h = copy.header;

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 60);
      const sheet = document.getElementById("main-sheet");
      const closing = document.getElementById("get-started");
      if (sheet && closing) {
        const sTop = sheet.getBoundingClientRect().top;
        const cTop = closing.getBoundingClientRect().top;
        setOnSheet(sTop <= 64 && cTop > 64);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen && !langOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setLangOpen(false);
      }
    };
    const onDown = (e) => {
      if (langOpen && langWrapRef.current && !langWrapRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen, langOpen]);

  return (
    <>
      <header className={`mm-header ${scrolled ? "is-scrolled" : ""} ${onSheet ? "is-on-sheet" : ""}`}>
        <div className="mm-header__row">
          <a href={anchorBase ? "/" : "#stage"} aria-label="MadeMinds home" className="mm-pill mm-pill--brand">
            <span className="mm-brand-mark">
              <BrandMark size={24} />
            </span>
            <span className="mm-brand-tagline">
              {h.tagline}
            </span>
          </a>

          <div className="mm-header__actions">
            {/* Flag Language Switcher Pill */}
            <div ref={langWrapRef} className="mm-lang-wrap">
              <button
                type="button"
                className="mm-pill mm-pill--lang"
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-label="Choose language"
                onClick={() => {
                  setLangOpen((v) => !v);
                  setMenuOpen(false);
                }}
              >
                <Flag code={currentLang.code} size={14} className="mm-lang-flag" />
                <span className="mm-lang-label">{currentLang.native}</span>
                <ChevronDown
                  size={14}
                  style={{
                    opacity: 0.7,
                    transform: langOpen ? "rotate(180deg)" : "none",
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>

              {langOpen ? (
                <div role="listbox" aria-label="Languages" className="mm-lang-dropdown">
                  {LANDING_LANGUAGES.map((item) => {
                    const selected = item.code === lang;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className="mm-lang-option"
                        onClick={() => {
                          if (setLang) setLang(item.code);
                          setLangOpen(false);
                        }}
                      >
                        <Flag code={item.code} size={16} className="mm-lang-flag" />
                        <span>{item.native}</span>
                        <span className="mm-lang-option__sub">{item.short}</span>
                        {selected ? <Check size={14} style={{ color: "var(--mm-accent)" }} /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <Link href="/start" className="mm-pill mm-pill--cta">
              {h.launch}
              <span className="mm-cta-extra" style={{ marginInlineStart: 4 }}>{h.store}</span>
            </Link>

            <button
              type="button"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="mm-pill mm-pill--menu"
              onClick={() => {
                setMenuOpen((v) => !v);
                setLangOpen(false);
              }}
            >
              <span className={`mm-burger ${menuOpen ? "is-open" : ""}`} aria-hidden="true">
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </header>

      <div
        className={`mm-menu-backdrop ${menuOpen ? "is-open" : ""}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      <aside className={`mm-menu-panel ${menuOpen ? "is-open" : ""}`} aria-label="Navigation menu">
        <nav className="mm-menu-nav">
          {h.menu.map((item) => (
            <a key={item.href} href={item.href.startsWith("#") ? anchorBase + item.href : item.href} className="mm-menu-link" onClick={() => setMenuOpen(false)}>
              {item.label} <small>{item.sub}</small>
            </a>
          ))}
          <div className="mm-menu-divider" />
          {h.extraLinks.map((item) => (
            <Link key={item.href} href={item.href} className="mm-menu-link" onClick={() => setMenuOpen(false)}>
              {item.label} <small>{item.sub}</small>
            </Link>
          ))}
        </nav>

        <div className="mm-menu-divider" />
        <div className="mm-menu-footer-actions">
          <Link href="/login" className="mm-menu-btn mm-menu-btn--ghost" onClick={() => setMenuOpen(false)}>
            {h.signIn}
          </Link>
          <Link href="/workspace" className="mm-menu-btn mm-menu-btn--primary" onClick={() => setMenuOpen(false)}>
            {h.workspace}
          </Link>
        </div>
      </aside>
    </>
  );
}

// ============================================================================
// Official Full-Color Vector Marks (Meta & Google 4-Color)
// ============================================================================

function OfficialMetaMark({ size = 34 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="mmMetaGrad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0064E0" />
          <stop offset="50%" stopColor="#0082FB" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <path d={siMeta.path} fill="url(#mmMetaGrad)" />
    </svg>
  );
}

function OfficialGoogleMark({ size = 32 }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

// ============================================================================
// Section 2: Trusted Partners & Official Registrations Marquee
// ============================================================================

const TRUSTED_PARTNERS = [
  {
    id: "meta",
    name: "Meta",
    sub: "Official Business Partner",
    kind: "meta",
  },
  {
    id: "google",
    name: "Google",
    sub: "Official Verified Partner",
    kind: "google",
  },
  {
    id: "pseb",
    name: "PSEB",
    sub: "Pakistan Software Export Board",
    site: "pseb.org.pk",
  },
  {
    id: "secp",
    name: "SECP",
    sub: "Securities & Exchange Commission",
    logo: "/partners/secp.png",
  },
  {
    id: "lcci",
    name: "Lahore Chamber of Commerce",
    sub: "LCCI Member",
    logo: "/partners/lcci.png",
  },
  {
    id: "fcci",
    name: "Faisalabad Chamber of Commerce",
    sub: "FCCI Member",
    site: "fcci.com.pk",
  },
];

export function TrustedMarquee({ copy = LANDING_COPY.en }) {
  return (
    <section aria-label="Trusted partners and registrations" className="mm-trusted">
      <p className="mm-trusted__label">{copy.trusted}</p>
      <div className="mm-marquee-wrap" dir="ltr">
        <ul className="mm-marquee-track">
          {[...TRUSTED_PARTNERS, ...TRUSTED_PARTNERS, ...TRUSTED_PARTNERS].map((item, idx) => (
            <li
              key={`${item.id}-${idx}`}
              aria-hidden={idx >= TRUSTED_PARTNERS.length}
              className="mm-marquee-item mm-marquee-partner"
            >
              <span className="mm-marquee-logo-box">
                {item.kind === "meta" ? (
                  <OfficialMetaMark size={38} />
                ) : item.kind === "google" ? (
                  <OfficialGoogleMark size={34} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.logo || siteIcon(item.site)}
                    alt=""
                    width={42}
                    height={42}
                    loading="eager"
                    decoding="async"
                  />
                )}
              </span>
              <span className="mm-marquee-partner-text">
                <strong>{item.name}</strong>
                <small>{item.sub}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ============================================================================
// Section 3: Kinetic Headline + Asymmetric 3-Card Theme Showcase (#product)
// ============================================================================

export function ProductShowcase({ copy = LANDING_COPY.en }) {
  const [activeIdx, setActiveIdx] = useState(1);
  const lp = copy.liveProjects || LANDING_COPY.en.liveProjects;
  const pick = (id) => THEMES.find((t) => t.id === id);
  const [left, mid, right] = [pick("bustaniya"), pick("holey"), pick("nikey")];

  const wideCard = (t, idx) => (
    <Link
      href={`/themes?demo=${t.id}`}
      onMouseEnter={() => setActiveIdx(idx)}
      aria-label={`${t.name} — ${lp.openDemo}`}
      className={`mm-live-card mm-live-card--wide ${activeIdx === idx ? "is-active" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/themes/${t.id}.jpg`} alt={`${t.name} theme`} className="mm-live-card__img" />
      <div className="mm-live-card__scrim" aria-hidden="true" />
      <div className="mm-live-card__top" dir="ltr">
        <span className="mm-live-badge">
          <i aria-hidden="true" />
          {lp.liveTag} · {t.name}
        </span>
        <span className="mm-live-arrow" aria-hidden="true">
          <ArrowUpRight size={16} />
        </span>
      </div>
      <div className="mm-live-card__bottom">
        <span className="mm-live-shop-pill">
          <Play size={12} fill="currentColor" strokeWidth={0} />
          {lp.pill}
        </span>
        <div className="mm-live-meta">
          <strong>{t.name}</strong>
          <span>
            <span aria-hidden="true" style={{ display: "inline-flex", gap: 3 }}>
              {t.swatches.map((c) => (
                <i key={c} style={{ width: 10, height: 10, borderRadius: 999, background: c, border: "1px solid rgba(255,255,255,.5)", display: "inline-block" }} />
              ))}
            </span>
            {CAT_LABEL[t.category]} · {t.tags.slice(0, 2).join(" · ")}
          </span>
        </div>
      </div>
    </Link>
  );

  return (
    <section id="product" aria-labelledby="product-title" className="mm-section">
      <div className="mm-container">
        <Reveal>
          <h2 id="product-title" className="mm-kinetic-heading">
            {lp.phrases.map((phrase, idx) => (
              <button
                key={phrase}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
                className={`mm-kinetic-phrase ${activeIdx === idx ? "is-lit" : ""}`}
              >
                {phrase}
              </button>
            ))}
          </h2>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="mm-live-grid">
            {wideCard(left, 0)}

            <Link
              href={`/themes?demo=${mid.id}`}
              onMouseEnter={() => setActiveIdx(1)}
              aria-label={`${mid.name} — ${lp.openDemo}`}
              className={`mm-live-card mm-live-card--phone ${activeIdx === 1 ? "is-active" : ""}`}
            >
              <div className="mm-phone-stage" dir="ltr">
                <div className="mm-phone-bezel">
                  <div className="mm-phone-notch" aria-hidden="true" />
                  <div className="mm-phone-bar">
                    <span>9:41</span>
                    <span className="mm-phone-domain">{mid.domain}</span>
                  </div>
                  <div className="mm-phone-screen">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/themes/${mid.id}.jpg`} alt={`${mid.name} theme on mobile`} />
                  </div>
                  <div className="mm-phone-foot">
                    <div>
                      <strong>{mid.name}</strong>
                      <small>{CAT_LABEL[mid.category]}</small>
                    </div>
                    <span className="mm-phone-cta">
                      <ArrowUpRight size={14} />
                    </span>
                  </div>
                </div>
              </div>
            </Link>

            {wideCard(right, 2)}
          </div>
        </Reveal>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 28 }}>
          <Link href="/themes" className="mm-hero-cta" style={{ marginTop: 0 }}>
            {lp.allThemes} <ArrowRight size={16} strokeWidth={1.85} />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Section 4: 3-Layer Architecture + Steps (#how-it-works)
// ============================================================================

export function ThreeLayersSection({ copy = LANDING_COPY.en }) {
  const [active, setActive] = useState(1);
  const items = copy.layers.items;

  return (
    <section id="how-it-works" aria-labelledby="steps-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-layers-grid">
          <div className="mm-stack-stage" aria-hidden="true">
            <div className="mm-stack-pivot">
              <div
                onClick={() => setActive(0)}
                className={`mm-layer-plate mm-layer-plate--0 ${active === 0 ? "is-active" : ""}`}
              >
                <div className="mm-layer-tiles">
                  <span />
                  <span className="is-lit" />
                  <span />
                  <span />
                  <span />
                  <span />
                  <span className="is-lit" />
                  <span />
                </div>
                <span className="mm-layer-plate__label">{items[0].plateLabel}</span>
              </div>

              <div
                onClick={() => setActive(1)}
                className={`mm-layer-plate mm-layer-plate--1 ${active === 1 ? "is-active" : ""}`}
              >
                <div className="mm-layer-dots" />
                <div className="mm-layer-pulse" />
                <span className="mm-layer-plate__label">{items[1].plateLabel}</span>
              </div>

              <div
                onClick={() => setActive(2)}
                className={`mm-layer-plate mm-layer-plate--2 ${active === 2 ? "is-active" : ""}`}
              >
                <div className="mm-layer-lines">
                  <span style={{ width: "86%" }} />
                  <span className="is-accent" />
                  <span style={{ width: "74%" }} />
                  <span style={{ width: "44%" }} />
                </div>
                <span className="mm-layer-plate__label">{items[2].plateLabel}</span>
              </div>
            </div>
          </div>

          <div>
            <Reveal>
              <h2 id="steps-title" className="mm-h2">
                {copy.layers.title}
              </h2>
            </Reveal>

            <ol className="mm-steps-list">
              {items.map((step, idx) => (
                <li key={step.num}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => setActive(idx)}
                    className={`mm-step-btn ${active === idx ? "is-active" : ""}`}
                  >
                    <span className="mm-step-num">{step.num}</span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.body}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Old Compare Section (MadeMinds vs Shopify, Salla & Zid)
// ============================================================================

const COMPARE_COLS = [
  { key: "mm", name: "MadeMinds" },
  { key: "shopify", name: "Shopify", icon: siShopify },
  { key: "salla", name: "Salla", icon: siSalla },
  { key: "zid", name: "Zid", site: "zid.sa" },
];

const COMPARE_ROW_ICONS = [Users, Tag, Box, Zap, Globe, Mail];
const COMPARE_MARKS = [
  ["y", "n", "n", "n"],
  ["y", "-", "-", "-"],
  ["y", "n", "n", "n"],
  ["y", "-", "-", "-"],
  ["y", "-", "-", "-"],
  ["y", "-", "-", "-"],
];

function CompareMark({ m }) {
  if (m === "y") {
    return (
      <span className="mm-compare-ok" aria-hidden="true">
        <Check size={13} strokeWidth={2.5} />
      </span>
    );
  }
  if (m === "n") {
    return (
      <span className="mm-compare-x" aria-hidden="true">
        <X size={12} strokeWidth={2.5} />
      </span>
    );
  }
  return <span className="mm-compare-dot" aria-hidden="true" />;
}

export function CompareSection({ copy = LANDING_COPY.en }) {
  const c = copy.compare;

  return (
    <section id="why" aria-labelledby="compare-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-section-head mm-section-head--split">
          <Reveal>
            <h2 id="compare-title" className="mm-h2">
              {c.title}
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mm-lead">{c.lead}</p>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div className="mm-compare-card">
            <span aria-hidden="true" className="mm-card-hairline" />
            <div className="mm-compare-scroll">
              <table className="mm-compare-table">
                <thead>
                  <tr>
                    <th aria-label="Comparison criteria" />
                    {COMPARE_COLS.map((col) => (
                      <th key={col.key} scope="col" className={col.key === "mm" ? "mm-compare-th-us" : ""}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                          <span className="mm-compare-brand">
                            {col.key === "mm" ? (
                              <BrandMark size={22} />
                            ) : col.icon ? (
                              <span className="mm-compare-icon-box" title={col.name}>
                                <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
                                  <path d={col.icon.path} fill={`#${col.icon.hex}`} />
                                </svg>
                              </span>
                            ) : (
                              <span className="mm-compare-icon-box" title={col.name}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`https://www.google.com/s2/favicons?domain=${col.site}&sz=128`}
                                  alt=""
                                  width={20}
                                  height={20}
                                  loading="lazy"
                                  decoding="async"
                                />
                              </span>
                            )}
                            {col.name}
                          </span>
                          {col.key === "mm" ? <em className="mm-compare-badge">{c.recommended}</em> : null}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {c.rows.map((row, ri) => {
                    const RowIcon = COMPARE_ROW_ICONS[ri] || Globe;
                    return (
                      <tr key={row[0]}>
                        <th scope="row">
                          <span className="mm-compare-row-label">
                            <RowIcon size={16} className="mm-compare-row-icon" />
                            {row[0]}
                          </span>
                        </th>
                        {row.slice(1).map((cell, ci) => (
                          <td key={`${ri}-${ci}`} className={ci === 0 ? "mm-compare-td-us" : ""}>
                            <span className="mm-compare-cell">
                              <CompareMark m={COMPARE_MARKS[ri][ci]} />
                              {cell}
                            </span>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mm-compare-foot">
              <Link href="/start" className="mm-compare-cta">
                {c.cta}
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          <p className="mm-compare-note">{c.note}</p>
        </Reveal>
      </div>
    </section>
  );
}

// ============================================================================
// Section 5: Integrations Hub (#integrations)
// ============================================================================

const INTEGRATIONS = [
  { name: "Stripe", icon: CreditCard, x: 14, y: 18 },
  { name: "PostEx", icon: Truck, x: 30, y: 13 },
  { name: "TCS Express", icon: Package, x: 70, y: 13 },
  { name: "DHL Global", icon: Globe, x: 86, y: 18 },
  { name: "WhatsApp", icon: MessageSquare, x: 10, y: 52 },
  { name: "Leopards", icon: Truck, x: 26, y: 50 },
  { name: "PayPal", icon: CreditCard, x: 74, y: 50 },
  { name: "Webhooks", icon: Webhook, x: 90, y: 52 },
  { name: "Storefront SDK", icon: Store, x: 16, y: 84 },
  { name: "Analytics", icon: BarChart3, x: 34, y: 87 },
  { name: "Multi-Hub ERP", icon: Layers, x: 66, y: 87 },
  { name: "2FA & SSO", icon: ShieldCheck, x: 84, y: 84 },
];

export function IntegrationsHub({ copy = LANDING_COPY.en }) {
  return (
    <section id="integrations" aria-labelledby="integrations-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-section-head mm-section-head--split">
          <Reveal>
            <h2 id="integrations-title" className="mm-h2">
              {copy.integrations.title}
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mm-lead">{copy.integrations.lead}</p>
          </Reveal>
        </div>

        <div className="mm-hub-desktop" dir="ltr">
          <svg className="mm-hub-svg" viewBox="0 0 1000 410" preserveAspectRatio="none" aria-hidden="true">
            {INTEGRATIONS.map((item, idx) => {
              const x1 = item.x * 10;
              const y1 = item.y * 4.1;
              const cx = 500;
              const cy = 205;
              const midX = (x1 + cx) * 0.5;
              const d = `M ${x1} ${y1} Q ${midX} ${y1}, ${cx} ${cy}`;
              return (
                <g key={item.name}>
                  <path d={d} className="mm-hub-line" />
                  <path
                    d={d}
                    pathLength={1}
                    className="mm-hub-pulse"
                    style={{ animationDelay: `${(idx * 0.42).toFixed(2)}s` }}
                  />
                </g>
              );
            })}
          </svg>

          <div className="mm-hub-center" aria-label="MadeMinds Core">
            <BrandMark size={34} />
          </div>

          {INTEGRATIONS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.name} className="mm-hub-node" style={{ left: `${item.x}%`, top: `${item.y}%` }}>
                <span className="mm-hub-badge">
                  <Icon size={22} strokeWidth={1.6} />
                </span>
                <span className="mm-hub-label">{item.name}</span>
              </div>
            );
          })}
        </div>

        <div className="mm-hub-mobile">
          {INTEGRATIONS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.name} className="mm-hub-mobile-item">
                <Icon size={18} strokeWidth={1.7} style={{ color: "var(--mm-accent)" }} />
                <span>{item.name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Section 6: Trust & Architecture 4-Column Cards (#security)
// ============================================================================

const TRUST_ICONS = [Lock, KeyRound, CreditCard, Globe];

export function SecurityGrid({ copy = LANDING_COPY.en }) {
  const s = copy.security;
  return (
    <section id="security" aria-labelledby="security-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-section-head mm-section-head--split">
          <Reveal>
            <h2 id="security-title" className="mm-h2">
              {s.title}
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mm-lead">{s.lead}</p>
          </Reveal>
        </div>

        <ul className="mm-trust-grid">
          {s.cards.map((card, idx) => {
            const Icon = TRUST_ICONS[idx] || ShieldCheck;
            return (
              <li key={card.title}>
                <Reveal delay={idx * 0.06} className="h-full">
                  <TiltSurface className="mm-tilt-card">
                    <span aria-hidden="true" className="mm-card-hairline" />
                    <span className="mm-icon-pill">
                      <Icon size={20} strokeWidth={1.6} />
                    </span>
                    <h3>{card.title}</h3>
                    <p>{card.body}</p>
                  </TiltSurface>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// ============================================================================
// Section 7: Editorial Testimonials (#customers)
// ============================================================================

const CUSTOMER_AVATARS = {
  AK: "https://images.pexels.com/photos/18788183/pexels-photo-18788183.jpeg?auto=compress&cs=tinysrgb&w=320",
  TR: "https://images.pexels.com/photos/36763381/pexels-photo-36763381.jpeg?auto=compress&cs=tinysrgb&w=320",
  SM: "https://images.pexels.com/photos/35495792/pexels-photo-35495792.jpeg?auto=compress&cs=tinysrgb&w=320",
  DL: "https://images.pexels.com/photos/5088236/pexels-photo-5088236.jpeg?auto=compress&cs=tinysrgb&w=320",
};

export function CustomerQuotes({ copy = LANDING_COPY.en }) {
  const [index, setIndex] = useState(0);
  const c = copy.customers;
  const current = c.stories[index] || c.stories[0];

  return (
    <section id="customers" aria-labelledby="customers-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-section-head mm-section-head--split">
          <Reveal>
            <h2 id="customers-title" className="mm-h2">
              {c.title}
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mm-lead">{c.lead}</p>
          </Reveal>
        </div>

        <div className="mm-quotes-grid">
          <div>
            <blockquote key={`${current.name}-${index}`} className="mm-blockquote">
              “{current.quote}”
            </blockquote>
            <div className="mm-quote-stat">
              <Sparkles size={14} />
              {current.stat}
            </div>
          </div>

          <div className="mm-authors-list" role="tablist" aria-label="Customer stories">
            {c.stories.map((story, idx) => (
              <button
                key={story.initials}
                type="button"
                role="tab"
                aria-selected={idx === index}
                onClick={() => setIndex(idx)}
                className={`mm-author-btn ${idx === index ? "is-active" : ""}`}
              >
                <span className="mm-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={CUSTOMER_AVATARS[story.initials] || CUSTOMER_AVATARS.AK}
                    alt={story.name}
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span>
                  <span className="mm-author-name">{story.name}</span>
                  <span className="mm-author-role">{story.role}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Section 8: Clean 3-Tier Pricing (#pricing)
// ============================================================================

export function PricingSection({ copy = LANDING_COPY.en }) {
  const [yearly, setYearly] = useState(true);
  const pr = copy.pricing;

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-section-head mm-section-head--split">
          <Reveal>
            <h2 id="pricing-title" className="mm-h2">
              {pr.title}
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mm-lead">{pr.lead}</p>
          </Reveal>
        </div>

        <div className="mm-billing-row">
          <button
            type="button"
            role="switch"
            aria-checked={yearly}
            aria-label={pr.billYearly}
            className="mm-switch"
            onClick={() => setYearly((v) => !v)}
          >
            <span className="mm-switch__thumb" />
          </button>
          <span style={{ fontSize: 15 }}>{pr.billYearly}</span>
          <span className="mm-save-pill">{pr.saveBadge}</span>
        </div>

        <div className="mm-pricing-grid">
          {pr.plans.map((plan, idx) => (
            <Reveal key={plan.name} delay={idx * 0.06} className="h-full">
              <TiltSurface className={`mm-price-card ${plan.featured ? "is-featured" : ""}`}>
                {plan.featured ? <span aria-hidden="true" className="mm-card-hairline" /> : null}
                <div className="mm-price-head">
                  <h3>{plan.name}</h3>
                  {plan.badge ? <span className="mm-save-pill">{plan.badge}</span> : null}
                </div>
                <p className="mm-price-desc">{plan.desc}</p>

                <div className="mm-price-amount">
                  <span className="mm-price-val">{yearly ? plan.priceYearly : plan.priceMonthly}</span>
                  <span className="mm-price-unit">{yearly ? plan.unitYearly : plan.unitMonthly}</span>
                </div>

                <Link href={plan.href} className="mm-price-cta">
                  {plan.cta}
                  <ArrowRight size={15} />
                </Link>

                <ul className="mm-price-list">
                  {plan.features.map((feat) => (
                    <li key={feat}>
                      <Check size={16} className="mm-price-check" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </TiltSurface>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Section 9: Interactive Split FAQ (#faq)
// ============================================================================

export function SplitFaqSection({ copy = LANDING_COPY.en }) {
  const [selected, setSelected] = useState(0);
  const f = copy.faq;
  const activeFaq = f.items[selected] || f.items[0];

  return (
    <section id="faq" aria-labelledby="faq-title" className="mm-section">
      <div className="mm-container">
        <div className="mm-faq-grid">
          <div>
            <Reveal>
              <h2 id="faq-title" className="mm-h2">
                {f.title}
              </h2>
            </Reveal>
            <Reveal delay={0.08}>
              <p className="mm-lead" style={{ marginTop: 20 }}>
                {f.lead}
              </p>
            </Reveal>

            <ul className="mm-faq-list">
              {f.items.map((item, idx) => (
                <li key={item.q}>
                  <button
                    type="button"
                    aria-pressed={idx === selected}
                    onClick={() => setSelected(idx)}
                    className="mm-faq-q"
                  >
                    <span>{item.q}</span>
                    <ArrowRight size={16} style={{ flexShrink: 0, opacity: idx === selected ? 1 : 0.45 }} />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="mm-faq-answer-card">
            <span aria-hidden="true" className="mm-card-hairline" />
            <div>
              <div className="mm-faq-answer-head">
                <BrandMark size={18} />
                <span>{f.helpCenter}</span>
              </div>
              <h3 key={`q-${selected}`} className="mm-faq-answer-q">
                {activeFaq.q}
              </h3>
              <p key={`a-${selected}`} className="mm-faq-answer-body">
                {activeFaq.a}
              </p>
            </div>

            <div className="mm-faq-sources">
              <span style={{ fontSize: 12, color: "var(--mm-muted-fg)", marginInlineEnd: 4 }}>
                {f.sourcesLabel}
              </span>
              {activeFaq.sources.map((src) => (
                <Link key={src.label} href={src.href} className="mm-source-pill">
                  <BookOpen size={13} />
                  {src.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Footer with Monumental Fading Brand Wordmark
// ============================================================================

const FOOTER_CREDENTIALS = [
  {
    id: "pseb",
    title: "PSEB Registered",
    subtitle: "Pakistan Software Export Board",
    tag: "Registered IT Export Co.",
    site: "pseb.org.pk",
  },
  {
    id: "secp",
    title: "SECP Registered",
    subtitle: "Securities & Exchange Commission of Pakistan",
    tag: "Incorporated PVT LTD",
    logo: "/partners/secp.png",
  },
  {
    id: "lcci",
    title: "LCCI Member",
    subtitle: "Lahore Chamber of Commerce & Industry",
    tag: "Verified Chamber Member",
    logo: "/partners/lcci.png",
  },
  {
    id: "fcci",
    title: "FCCI Member",
    subtitle: "Faisalabad Chamber of Commerce & Industry",
    tag: "Verified Chamber Member",
    site: "fcci.com.pk",
  },
  {
    id: "meta",
    title: "Meta Verified",
    subtitle: "Meta Business & Commerce Partner",
    tag: "Verified",
    icon: siMeta,
  },
  {
    id: "google",
    title: "Google Verified",
    subtitle: "Google Partner & Cloud Commerce",
    tag: "Verified",
    icon: siGoogle,
  },
];

export function LandingFooter({ theme = "dark", copy = LANDING_COPY.en, anchorBase = "" }) {
  const f = copy.footer;
  const markets = f.markets || [
    { code: "US", name: "United States" },
    { code: "PK", name: "Pakistan" },
    { code: "GB", name: "United Kingdom" },
    { code: "AE", name: "UAE" },
    { code: "SA", name: "Saudi Arabia" },
    { code: "CA", name: "Canada" },
    { code: "AU", name: "Australia" },
  ];

  return (
    <div className="mm-footer-sheet">
      <footer>
        <div className="mm-container">
          <div className="mm-footer-top">
            <div>
              <span className="mm-brand-mark">
                <MadeMindsLogo light={theme === "dark"} height={24} />
              </span>
              <p className="mm-footer-blurb">{f.blurb}</p>
              {f.details ? <p className="mm-footer-details">{f.details}</p> : null}
            </div>

            <nav className="mm-footer-cols" aria-label="Footer">
              <div>
                <p className="mm-footer-col-title">{f.cols.product}</p>
                <ul className="mm-footer-col-list">
                  <li><a href={`${anchorBase}#product`}>{copy.header.menu[0].label}</a></li>
                  <li><a href={`${anchorBase}#how-it-works`}>{copy.header.menu[1].label}</a></li>
                  <li><a href={`${anchorBase}#why`}>{copy.header.menu[2].label}</a></li>
                  <li><a href={`${anchorBase}#pricing`}>{copy.header.menu[6].label}</a></li>
                  <li><a href={`${anchorBase}#faq`}>{copy.header.menu[7].label}</a></li>
                </ul>
              </div>
              <div>
                <p className="mm-footer-col-title">{f.cols.platform}</p>
                <ul className="mm-footer-col-list">
                  <li><Link href="/workspace">{copy.header.workspace}</Link></li>
                  <li><Link href="/themes">{copy.header.extraLinks[0].label}</Link></li>
                  <li><Link href="/features">Features</Link></li>
                  <li><Link href="/start">{copy.header.launch}</Link></li>
                </ul>
              </div>
              <div>
                <p className="mm-footer-col-title">{f.cols.developers}</p>
                <ul className="mm-footer-col-list">
                  <li><Link href="/docs">{copy.header.extraLinks[1].label}</Link></li>
                  <li><Link href="/developer-docs">Storefront SDK</Link></li>
                  <li><Link href="/integrations">{copy.header.menu[4].label}</Link></li>
                  <li><Link href="/login">{copy.header.signIn}</Link></li>
                </ul>
              </div>
              <div>
                <p className="mm-footer-col-title">{f.cols.company}</p>
                <ul className="mm-footer-col-list">
                  <li><Link href="/about">About</Link></li>
                  <li><a href={`${anchorBase}#global`}>{copy.header.menu[3].label}</a></li>
                  <li><a href={`${anchorBase}#security`}>{copy.header.menu[5].label}</a></li>
                  <li><Link href="/pricing">14-Day Refund</Link></li>
                </ul>
              </div>
            </nav>
          </div>

          {/* Registrations & Verified Partners (PSEB, FCCI, Meta Verified, Google) */}
          <div className="mm-footer-trust-wrap">
            <p className="mm-footer-section-kicker">{f.credentialsLabel || "Registrations & Verified Partners"}</p>
            <div className="mm-footer-trust-grid">
              {FOOTER_CREDENTIALS.map((cred) => (
                <div key={cred.id} className="mm-footer-badge-card">
                  <span className="mm-footer-badge-icon">
                    {cred.id === "meta" ? (
                      <OfficialMetaMark size={30} />
                    ) : cred.id === "google" ? (
                      <OfficialGoogleMark size={26} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cred.logo || siteIcon(cred.site)}
                        alt=""
                        width={34}
                        height={34}
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                  </span>
                  <div className="mm-footer-badge-text">
                    <div className="mm-footer-badge-title">
                      <strong>{cred.title}</strong>
                      <BadgeCheck size={14} className="mm-footer-verified-check" aria-hidden="true" />
                    </div>
                    <span>{cred.subtitle}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real Country Flags Market Bar */}
          <div className="mm-footer-markets">
            <p className="mm-footer-section-kicker">{f.marketsLabel || "Operating & Selling In"}</p>
            <ul className="mm-footer-flags-list">
              {markets.map((m) => (
                <li key={m.code} className="mm-footer-flag-pill">
                  <CountryFlag cc={m.code} height={15} className="mm-footer-flag-img" />
                  <span>{m.name}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mm-footer-bottom">
            <p className="mm-footer-copy">{f.rights}</p>
            <p className="mm-footer-copy">Powered by Nexthorne PVT LTD</p>
          </div>
        </div>

        <p aria-hidden="true" className="mm-footer-wordmark" dir="ltr">
          MadeMinds
        </p>
      </footer>
    </div>
  );
}

// ============================================================================
// Floating Bottom-Right Theme & Accent Controls
// ============================================================================

const ACCENTS = [
  { id: "jade", label: "Jade", desc: "Aurora green", swatch: "#10b981" },
  { id: "ember", label: "Ember", desc: "Warm amber", swatch: "#f97316" },
  { id: "rose", label: "Rose", desc: "Coral pink", swatch: "#f43f5e" },
  { id: "sky", label: "Sky", desc: "Cobalt blue", swatch: "#3b82f6" },
  { id: "graphite", label: "Graphite", desc: "Pure monochrome", swatch: "#737373" },
];

export function FloatingThemeControls({ theme, setTheme, accent, setAccent }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="mm-floating-tools">
      {open ? (
        <div role="dialog" aria-label="Accent color" className="mm-accent-popover">
          <p style={{ margin: "4px 10px 8px", fontSize: 12, color: "var(--mm-muted-fg)" }}>Accent palette</p>
          {ACCENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={accent === item.id}
              className="mm-accent-option"
              onClick={() => {
                setAccent(item.id);
                setOpen(false);
              }}
            >
              <span className="mm-accent-swatch" style={{ background: item.swatch }} />
              <span>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 500 }}>{item.label}</span>
                <span style={{ display: "block", fontSize: 11.5, color: "var(--mm-muted-fg)" }}>{item.desc}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        aria-label="Choose accent color"
        className="mm-tool-btn"
        onClick={() => setOpen((v) => !v)}
      >
        <Palette size={17} />
      </button>

      <button
        type="button"
        aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="mm-tool-btn"
        onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
      >
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    </div>
  );
}
