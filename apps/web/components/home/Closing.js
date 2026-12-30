"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import AppLink from "@/components/shared/AppLink";
import FaqList from "@/components/shared/FaqList";
import { SITE_INFO, verifiedRegistrations, whatsappDisplay, whatsappLink } from "../../lib/siteInfo";
import { ASSETS, CONTENT } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { BUDDY } from "./buddyCopy";
import Mascot, { Say } from "./Mascot";
import { Logo, Star, WhatsAppIcon } from "./Brand";
import { useSeen } from "./hooks";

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

/** The four questions that decide most often. The rest are on /pricing. */
export function Faq({ t, base, lang }) {
  const { faq, faqAll } = PITCH[lang];
  const items = [0, 1, 3, 4].map((i) => faq[i]);
  return (
    <section id="faq" className="hm-section hm-faq" aria-labelledby="faq-title">
      <div className="hm-faq__side">
        <h2 id="faq-title" className="rise">{base.faq.title}</h2>
        <div className="hm-faq__bud" aria-hidden="true">
          <Mascot small mood="happy" wear="headset" />
          <Say side="start">{BUDDY[lang].faqSay}</Say>
        </div>
        {CONTENT.WHATSAPP_URL ? (
          <div className="hm-faq__ask">
            <p>{t.faq.unsure}</p>
            <a href={CONTENT.WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn--line">
              <WhatsAppIcon />
              {t.faq.ask}
            </a>
          </div>
        ) : null}
      </div>
      <div>
        <FaqList id="home" items={items} />
        <Link href="/pricing#faq" className="hm-textlink">
          {faqAll}
          <ArrowRight size={15} className="hm-flip" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/** Something small to ask for, for visitors who are not ready to buy. */
export function FinalCta({ t, lang }) {
  const c = PITCH[lang].final;
  return (
    <section id="get-started" className="hm-section" aria-labelledby="final-title">
      <div className="hm-bye">
        <div className="hm-bye__bud" aria-hidden="true">
          <Say side="bottom">{BUDDY[lang].finalSay}</Say>
          <Mascot small mood="happy" wear="flag" wave />
        </div>
        <h2 id="final-title" className="rise">{c.title}</h2>
        <p className="rise">{c.sub}</p>
        <div className="hm-bye__actions rise">
          <a href={whatsappLink(c.message)} target="_blank" rel="noopener noreferrer" className="hm-btn">
            <WhatsAppIcon />
            {c.cta}
          </a>
          <Link href="/start" className="hm-btn hm-btn--line">{t.cta}</Link>
        </div>
      </div>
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
    [f.cols.platform, [["/themes", t.nav.themes], ["/features", l.features], ["/start", t.cta]]],
    [f.cols.developers, [["/developers", base.header.extraLinks[2].sub], ["/docs", base.header.extraLinks[1].label], ["/developer-docs", l.sdk, true], ["/integrations", base.header.menu.find((m) => m.href === "/integrations").label], ["/login", base.header.signIn, true]]],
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
