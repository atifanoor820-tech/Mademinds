"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Mail, Plus } from "lucide-react";
import AppLink from "@/components/shared/AppLink";
import { SITE_INFO, whatsappDisplay } from "../../lib/siteInfo";
import { ASSETS, CONTENT } from "./homeContent";
import { GrassImage } from "./Grass";
import { Logo, Star, WhatsAppIcon } from "./Brand";
import { pointerShift, useSeen } from "./hooks";

const REGISTRATIONS = [
  { id: "pseb", name: "PSEB", title: "PSEB Registered", sub: "Pakistan Software Export Board", logo: "/partners/pseb.png" },
  { id: "secp", name: "SECP", title: "SECP Registered", sub: "Securities & Exchange Commission of Pakistan", logo: "/partners/secp.webp" },
  { id: "lcci", name: "Lahore Chamber of Commerce", title: "LCCI Member", sub: "Lahore Chamber of Commerce & Industry", logo: "/partners/lcci.webp" },
  { id: "fcci", name: "Faisalabad Chamber of Commerce", title: "FCCI Member", sub: "Faisalabad Chamber of Commerce & Industry", logo: "/partners/fcci.png" },
];

export function CredentialsStrip({ t, base }) {
  return (
    <section className="hm-credentials" aria-label={base.trusted}>
      <p>{t.trusted}</p>
      <ul>
        {REGISTRATIONS.map((r) => (
          <li key={r.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.logo} alt="" width={42} height={42} decoding="async" />
            {r.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Reviews({ base }) {
  const c = base.customers;
  if (!c.stories?.length) return null;
  return (
    <section id="customers" className="hm-section hm-reviews" aria-labelledby="customers-title">
      <div className="hm-split rise">
        <h2 id="customers-title">{c.title}</h2>
        <p>{c.lead}</p>
      </div>
      <div className="hm-reviews__row" data-many={ASSETS.REVIEWS.length ? "" : undefined}>
        {c.stories.map((story, i) => (
          <figure key={i} className="hm-quote rise">
            <blockquote>“{story.quote}”</blockquote>
            <figcaption>
              <span className="hm-quote__face" aria-hidden="true">{story.initials}</span>
              <span>
                <b>{story.name}</b>
                {story.role}
              </span>
              {story.stat ? <em>{story.stat}</em> : null}
            </figcaption>
          </figure>
        ))}
        {ASSETS.REVIEWS.length ? (
          <ul className="hm-reviews__more" tabIndex={0}>
            {ASSETS.REVIEWS.map((r) => (
              <li key={`${r.name}-${r.store}`}>
                <blockquote>“{r.quote}”</blockquote>
                <p>
                  <b>{r.name}</b>
                  {[r.store, r.city].filter(Boolean).join(", ")}
                </p>
                {r.stat ? <em>{r.stat}</em> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

export function Faq({ t, base }) {
  const [open, setOpen] = useState(0);
  const f = base.faq;
  const items = [
    { q: t.faq.croQ, a: t.faq.croA },
    ...(CONTENT.CANCEL_POLICY ? [{ q: t.faq.cancelQ, a: CONTENT.CANCEL_POLICY }] : []),
    // The first shared question is an older wording of "What does CRO-optimized mean?".
    ...f.items.filter((item) => !/CRO/.test(item.q)),
  ];
  return (
    <section id="faq" className="hm-section hm-faq" aria-labelledby="faq-title">
      <h2 id="faq-title" className="rise">{f.title}</h2>
      <div className="hm-faq__grid">
        <div className="hm-faq__list">
          {items.map((item, i) => (
            <div key={item.q} className="hm-faq__item" data-open={open === i || undefined}>
              <h3>
                <button type="button" id={`hm-q-${i}`} aria-expanded={open === i} aria-controls={`hm-a-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                  {item.q}
                  <Plus size={20} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </h3>
              <div id={`hm-a-${i}`} role="region" aria-labelledby={`hm-q-${i}`} className="hm-faq__answer">
                <div>
                  <p>{item.a}</p>
                  {item.sources?.length ? (
                    <p className="hm-faq__links">
                      {item.sources.map((s) => {
                        const Item = s.href.startsWith("#") ? "a" : s.href === "/workspace" ? AppLink : Link;
                        return <Item key={s.href} href={s.href}>{s.label}</Item>;
                      })}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
        {CONTENT.WHATSAPP_URL ? (
          <aside className="hm-faq__help">
            <p>{t.faq.unsure}</p>
            <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hm-btn">
              <WhatsAppIcon />
              {t.faq.ask}
            </a>
          </aside>
        ) : null}
      </div>
    </section>
  );
}

export function FinalCta({ t, base }) {
  return (
    <section id="get-started" className="hm-final" aria-labelledby="final-title" {...pointerShift}>
      <div className="hm-final__copy">
        <h2 id="final-title" className="rise">{t.closing}</h2>
        <p className="rise">{base.closing.sub}</p>
        <div className="hm-final__actions rise">
          <Link href="/start" className="hm-btn hm-btn--white">{t.cta}</Link>
          <AppLink href="/workspace" className="hm-btn hm-btn--clear">{base.closing.ctaSecondary}</AppLink>
          {CONTENT.WHATSAPP_URL ? (
            <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hm-textlink">
              <WhatsAppIcon />
              {t.askWhatsapp}
            </a>
          ) : null}
        </div>
      </div>
      <GrassImage src={ASSETS.HILLS_STILL} className="hm-grass--final" />
    </section>
  );
}

export function HomeFooter({ t, base, home = "" }) {
  const wordRef = useRef(null);
  const seen = useSeen(wordRef, 0.2);
  const f = base.footer;
  const l = t.footer;
  const label = (href) => base.header.menu.find((m) => m.href === href)?.label;
  const { company } = SITE_INFO;

  const groups = [
    [f.cols.product, [["#product", t.nav.product], ["#how-it-works", t.nav.how], ["#why", t.nav.compare], ["#pricing", t.nav.pricing], ["#faq", t.nav.faq]]],
    [f.cols.platform, [["/workspace", base.header.workspace, true], ["/themes", t.nav.themes], ["/features", l.features], ["/start", base.header.launch]]],
    [f.cols.developers, [["/docs", base.header.extraLinks[1].label], ["/developer-docs", l.sdk, true], ["/integrations", label("#integrations")], ["/login", base.header.signIn, true]]],
    [f.cols.company, [["/about", l.about], ["#global", label("#global")], ["#security", label("#security")]]],
    [l.legal, [["/terms", l.terms], ["/privacy", l.privacy], ["/refund-policy", l.refund]]],
  ];

  return (
    <footer className="hm-footer" data-anchor-band="">
      <div className="hm-section">
        <div className="hm-footer__top">
          <div>
            <p className="hm-brand">
              <Logo />
              <span>Mademinds</span>
            </p>
            <p className="hm-footer__blurb">{t.blurb}</p>
            <p className="hm-footer__details">{f.details}</p>
          </div>
          <nav aria-label="Footer">
            {groups.map(([title, links]) => (
              <div key={title}>
                <h3>{title}</h3>
                <ul>
                  {links.map(([href, text, app]) => {
                    const Item = href.startsWith("#") && !home ? "a" : app ? AppLink : Link;
                    return (
                      <li key={href}>
                        <Item href={href.startsWith("#") ? home + href : href}>{text}</Item>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="hm-footer__facts">
          <div>
            <h3>{l.contact}</h3>
            <ul>
              {CONTENT.WHATSAPP_URL ? (
                <li>
                  <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon size={16} /> <bdi>{whatsappDisplay()}</bdi>
                  </a>
                </li>
              ) : null}
              {CONTENT.CONTACT_EMAIL ? (
                <li>
                  <a href={`mailto:${CONTENT.CONTACT_EMAIL}`}>
                    <Mail size={16} strokeWidth={1.7} aria-label={l.email} /> {CONTENT.CONTACT_EMAIL}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
          <div>
            <h3>{f.credentialsLabel}</h3>
            <ul className="hm-footer__registrations">
              {REGISTRATIONS.map((r) => (
                <li key={r.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.logo} alt="" width={34} height={34} loading="lazy" decoding="async" />
                  <span>
                    <b>{r.title}</b>
                    {r.sub}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>{f.marketsLabel}</h3>
            <ul className="hm-footer__markets">
              {f.markets.map((m) => (
                <li key={m.code}>
                  <small aria-hidden="true">{m.code}</small> {m.name}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="hm-footer__legal">
          <p>{f.rights}</p>
          {company.registrationNo || company.address ? (
            <p>
              {company.registrationNo ? `Company registration no. ${company.registrationNo}. ` : ""}
              {company.address ? `${company.address}.` : ""}
            </p>
          ) : null}
        </div>
      </div>

      <p ref={wordRef} className="hm-wordmark" data-in={seen || undefined} dir="ltr" aria-hidden="true">
        {[..."mademinds"].map((letter, i) => (
          <span key={i} style={{ "--i": i }}>
            <span>{letter}</span>
          </span>
        ))}
        <Star />
      </p>
    </footer>
  );
}

/** Phones: the main button and WhatsApp stay at the bottom once the hero has scrolled away. */
export function StickyBar({ t }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    io.observe(document.getElementById("stage"));
    return () => io.disconnect();
  }, []);
  return (
    <div className="hm-stickybar" data-show={show || undefined} inert={!show}>
      <Link href="/start" className="hm-btn">{t.cta}</Link>
      {CONTENT.WHATSAPP_URL ? (
        <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label={t.askWhatsapp}>
          <WhatsAppIcon size={22} />
        </a>
      ) : null}
    </div>
  );
}
