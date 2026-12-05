"use client";

import Link from "next/link";
import { BrandLogo } from "./Nav";
import Flag from "./Flag";
import { countries } from "./data";
import { CountryFlag } from "./BrandIcon";
import { LANGS, useLang } from "@/i18n";

const PLATFORM_HREFS = ["/platform?tab=0", "/platform?tab=1", "/platform?tab=2", "/platform?tab=3", "/platform?tab=4", "/pricing"];
const RESOURCE_HREFS = ["/pricing#faq", "/about", "/how-it-works", "/integrations", "/about"];
const COMPANY_HREFS = ["/about", "/about", "/about", "/about", "/start"];

export default function Footer() {
  const { t, lang, setLang } = useLang();
  const f = t.footer;
  const f2 = t.footer2;
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top footer__top--wide">
          <div className="footer__brand">
            <Link href="/" className="footer__logo" aria-label="MadeMinds home">
              <BrandLogo light />
            </Link>
            <p>{f.blurb}</p>
            <div className="footer__langs">
              {LANGS.map((l) => (
                <button key={l.code} lang={l.code} className={l.code === lang ? "is-on" : ""} onClick={() => setLang(l.code)}>
                  <Flag code={l.code} size={12} />
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <div className="footer__cols footer__cols--wide">
            <div>
              <h4>{f2.platform}</h4>
              {f2.platformLinks.map((l, i) => (
                <Link key={l} href={PLATFORM_HREFS[i]}>
                  {l}
                </Link>
              ))}
            </div>
            <div>
              <h4>{f2.solutions}</h4>
              {t.showcase.industries.slice(0, 6).map((l, i) => (
                <Link key={l} href={"/themes"}>
                  {l}
                </Link>
              ))}
            </div>
            <div>
              <h4>{f2.resources}</h4>
              {f2.resourceLinks.map((l, i) => (
                <Link key={l} href={RESOURCE_HREFS[i]}>
                  {l}
                </Link>
              ))}
            </div>
            <div>
              <h4>{f2.company}</h4>
              {f2.companyLinks.map((l, i) => (
                <Link key={l} href={COMPANY_HREFS[i]}>
                  {l}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="footer__markets">
          <h4>{f.sellingIn}</h4>
          <ul>
            {countries.map((c) => (
              <li key={c.code}>
                <CountryFlag cc={c.code} height={14} />
                {t.global.countries[c.code]}
              </li>
            ))}
          </ul>
        </div>
        <div className="footer__bottom">
          <p>{f.rights}</p>
          <div>
            <a href="#top">{f.privacy}</a>
            <a href="#top">{f.terms}</a>
            <a href="#top">{f.refund}</a>
          </div>
        </div>
        <p className="footer__word" aria-hidden="true" dir="ltr">
          mademinds
        </p>
      </div>
    </footer>
  );
}
