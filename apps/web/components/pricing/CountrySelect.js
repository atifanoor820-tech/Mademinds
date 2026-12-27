"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Search } from "lucide-react";
import "../../app/pricing-shared.css";
import { COUNTRY_CODES, countryName, sortedCountries } from "../../lib/countries";
import { chooseCountry, useMounted, usePricing } from "../../lib/usePricing";
import { fill, pricingCopy } from "./pricingCopy";

/** A picture, because Windows shows flag emojis as two letters. Files: public/flags (country-flag-icons, MIT). */
export function Flag({ code, lazy = false }) {
  if (code !== "EU" && !COUNTRY_CODES.includes(code)) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="mm-flag" src={`/flags/${code}.svg`} alt="" width="21" height="14" loading={lazy ? "lazy" : undefined} decoding="async" />;
}

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Under the button on a computer, a sheet from the bottom on a phone (see the CSS). */
function place(dialog, button) {
  if (window.innerWidth < 600) return dialog.removeAttribute("style");
  const at = button.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = dialog;
  const left = at.left + at.width / 2 > window.innerWidth / 2 ? at.right - width : at.left;
  const below = at.bottom + 8;
  const top = below + height > window.innerHeight - 8 ? at.top - height - 8 : below;
  dialog.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
  dialog.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
}

function CountryList({ lang, country, onPick }) {
  const c = pricingCopy(lang);
  const [query, setQuery] = useState("");
  // English names work in every language, and so does the two-letter code.
  const countries = useMemo(
    () => sortedCountries(lang).map((item) => ({ ...item, find: plain(`${item.name} ${countryName(item.code)}`) })),
    [lang],
  );
  const wanted = plain(query.trim());
  const found = wanted ? countries.filter((item) => item.find.includes(wanted) || item.code.toLowerCase() === wanted) : countries;

  const move = (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const stops = [...event.currentTarget.querySelectorAll("input, li button")];
    stops[stops.indexOf(document.activeElement) + step]?.focus();
  };

  return (
    <div className="mm-flags__body" onKeyDown={move}>
      <div className="mm-flags__search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          placeholder={c.searchCountry}
          aria-label={c.searchCountry}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (wanted && found[0]) onPick(found[0].code);
          }}
        />
      </div>
      <ul>
        {found.map(({ code, name }) => (
          <li key={code}>
            <button type="button" aria-current={code === country || undefined} onClick={() => onPick(code)}>
              <Flag code={code} lazy />
              <span>{name}</span>
              {code === country ? <Check size={16} aria-hidden="true" /> : null}
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{found.length ? "" : c.noCountry}</p>
    </div>
  );
}

/** The button that opens the list of countries. Picking one changes the prices on the whole site. */
export function CountryField({ lang = "en", className = "mm-fieldbtn", children }) {
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const dialog = useRef(null);
  const country = quote?.country || "";
  // Names come from the browser, so the list is only built there.
  const ready = useMounted() && (Boolean(quote) || failed);
  const name = country ? countryName(country, lang) : ready ? c.pickCountry : "…";

  useEffect(() => {
    if (!open) return;
    const box = dialog.current;
    box.showModal();
    place(box, button.current);
    box.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
    // On a phone the keyboard would cover the list, so there it waits for a tap.
    if (window.matchMedia("(pointer: fine)").matches) box.querySelector("input").focus({ preventScroll: true });
    else box.focus({ preventScroll: true });
    const close = () => window.innerWidth >= 600 && box.close();
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        disabled={!ready}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${c.country}: ${name}`}
        suppressHydrationWarning
        onClick={() => setOpen(true)}
      >
        {children === undefined ? (
          <>
            <Flag code={country} />
            <span suppressHydrationWarning>{name}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </>
        ) : children}
      </button>
      {open ? (
        <dialog
          ref={dialog}
          className="mm-flags"
          tabIndex={-1}
          aria-label={c.pickCountry}
          onClose={() => setOpen(false)}
          onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        >
          <CountryList
            lang={lang}
            country={country}
            onPick={(code) => {
              dialog.current.close();
              if (code !== country) chooseCountry(code);
            }}
          />
        </dialog>
      ) : null}
    </>
  );
}

/** "Showing prices for Pakistan (PKR) — Change", above the plans on the home page and /pricing. */
export default function CountrySelect({ lang = "en", className = "" }) {
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);
  const text = quote ? fill(quote.country ? c.showing : c.showingIn, { country: countryName(quote.country, lang), currency: quote.currency }) : "";
  return (
    <div className={className}>
      <div className="mm-pick mm-pick--notice">
        {quote?.country ? <Flag code={quote.country} /> : <Globe size={16} aria-hidden="true" />}
        <span role="status" suppressHydrationWarning>{quote ? <b suppressHydrationWarning>{text}</b> : failed ? c.failed : "…"}</span>
        <span aria-hidden="true">—</span>
        <u aria-hidden="true">{c.change}</u>
        <CountryField lang={lang} className="mm-pick__btn">{null}</CountryField>
      </div>
    </div>
  );
}

/** The same choice in the header: the flag and the currency. */
export function HeaderCountry({ lang = "en" }) {
  const { quote } = usePricing();
  return (
    <div className="mm-pick mm-pick--header">
      <Flag code={quote?.country} />
      <span aria-hidden="true">{quote?.currency || "…"}</span>
      <ChevronDown size={13} aria-hidden="true" />
      <CountryField lang={lang} className="mm-pick__btn">{null}</CountryField>
    </div>
  );
}
