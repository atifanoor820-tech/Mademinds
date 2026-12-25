"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Mail, Plus } from "lucide-react";
import AppLink from "@/components/shared/AppLink";
import { SITE_INFO, verifiedRegistrations, whatsappDisplay, whatsappLink } from "../../lib/siteInfo";
import { ASSETS, CONTENT } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { GrassImage } from "./Grass";
import { Logo, Star, WhatsAppIcon } from "./Brand";
import { pointerShift, useSeen } from "./hooks";

/** Real customers only (ASSETS.REVIEWS). Hidden until there are some. */
export function Reviews({ base }) {
  if (!ASSETS.REVIEWS.length) return null;
  return (
    <section id="customers" className="hm-section hm-reviews" aria-labelledby="customers-title">
      <h2 id="customers-title" className="rise">{base.customers.title}</h2>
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
    </section>
  );
}

export function Faq({ t, base, lang }) {
  const [open, setOpen] = useState(0);
  const items = PITCH[lang].faq;
  return (
    <section id="faq" className="hm-section hm-faq" aria-labelledby="faq-title">
      <h2 id="faq-title" className="rise">{base.faq.title}</h2>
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

/** Something small to ask for, for visitors who are not ready to buy. */
export function FinalCta({ t, lang }) {
  const c = PITCH[lang].final;
  return (
    <section id="get-started" className="hm-final" aria-labelledby="final-title" {...pointerShift}>
      <div className="hm-final__copy">
        <h2 id="final-title" className="rise">{c.title}</h2>
        <p className="rise">{c.sub}</p>
        <div className="hm-final__actions rise">
          <a href={whatsappLink(c.message)} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn--white">
            <WhatsAppIcon />
            {c.cta}
          </a>
          <Link href="/start" className="hm-btn hm-btn--clear">{t.cta}</Link>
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
  const { company } = SITE_INFO;
  const registrations = verifiedRegistrations();

  const groups = [
    [f.cols.product, [["#how-it-works", t.nav.how], ["#demos", t.nav.demos], ["#why", t.nav.compare], ["#pricing", t.nav.pricing], ["#faq", t.nav.faq]]],
    [f.cols.platform, [["/workspace", base.header.workspace, true], ["/themes", t.nav.themes], ["/features", l.features], ["/start", base.header.launch]]],
    [f.cols.developers, [["/docs", base.header.extraLinks[1].label], ["/developer-docs", l.sdk, true], ["/integrations", base.header.menu.find((m) => m.href === "/integrations").label], ["/login", base.header.signIn, true]]],
    [f.cols.company, [["/about", l.about]]],
    [l.legal, [["/terms", l.terms], ["/privacy", l.privacy], ["/refund-policy", l.refund]]],
  ];

  return (
    <footer className="hm-footer" data-anchor-band="">
      <div className="hm-section">
        <div className="hm-footer__top">
          <div>
            <p className="hm-brand">
              <Logo />
              <span>MadeMinds</span>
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
          {registrations.length ? (
          <div>
            <h3>{f.credentialsLabel}</h3>
            <ul className="hm-footer__registrations">
              {registrations.map((r) => (
                <li key={r.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.logo} alt="" width={34} height={34} loading="lazy" decoding="async" />
                  <span>
                    <b>{r.title}</b>
                    {r.sub}, {r.number}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          ) : null}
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

/** Phones: WhatsApp and the demos stay at the bottom once the hero has scrolled away. */
export function StickyBar({ lang, home = "" }) {
  const c = PITCH[lang].sticky;
  const [show, setShow] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    io.observe(document.getElementById("stage"));
    return () => io.disconnect();
  }, []);
  return (
    <div className="hm-stickybar" data-show={show || undefined} inert={!show}>
      <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hm-btn">
        <WhatsAppIcon />
        {c.whatsapp}
      </a>
      {home ? (
        <Link href="/start" className="hm-btn hm-btn--line">{c.start}</Link>
      ) : (
        <a href="#demos" className="hm-btn hm-btn--line">{c.demo}</a>
      )}
    </div>
  );
}
