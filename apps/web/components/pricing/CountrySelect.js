"use client";

import { useMemo } from "react";
import { ChevronDown, Globe } from "lucide-react";
import "../../app/pricing-shared.css";
import { COUNTRY_CODES, countryName, sortedCountries } from "../../lib/countries";
import { chooseCountry, useMounted, usePricing } from "../../lib/usePricing";
import { fill, pricingCopy } from "./pricingCopy";

/** The list of countries. Picking one changes the prices on the whole site. */
export function CountryField({ lang = "en", ...props }) {
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);
  const country = quote?.country || "";
  // Names come from the browser, so the full list is only built there.
  const ready = useMounted() && (Boolean(quote) || failed);
  const countries = useMemo(() => (ready ? sortedCountries(lang) : []), [ready, lang]);
  return (
    <select {...props} value={country} disabled={!ready} onChange={(event) => chooseCountry(event.target.value)}>
      {country ? null : <option value="" disabled>{ready ? c.pickCountry : "…"}</option>}
      {/* A time zone can only tell us "Europe". */}
      {country && !(ready && COUNTRY_CODES.includes(country)) ? (
        <option value={country} suppressHydrationWarning>{countryName(country, lang)}</option>
      ) : null}
      {countries.map(({ code, name }) => (
        <option key={code} value={code}>{name}</option>
      ))}
    </select>
  );
}

/** "Showing prices for Pakistan (PKR) — Change", above the plans on the home page and /pricing. */
export default function CountrySelect({ lang = "en", className = "" }) {
  const { quote, failed } = usePricing();
  const c = pricingCopy(lang);
  const text = quote ? fill(quote.country ? c.showing : c.showingIn, { country: countryName(quote.country, lang), currency: quote.currency }) : "";
  return (
    <div className={className}>
      <label className="mm-pick mm-pick--notice">
        <Globe size={16} aria-hidden="true" />
        <span role="status" suppressHydrationWarning>{quote ? <b suppressHydrationWarning>{text}</b> : failed ? c.failed : "…"}</span>
        <span aria-hidden="true">—</span>
        <u>{c.change}</u>
        <CountryField lang={lang} aria-label={c.country} />
      </label>
    </div>
  );
}

/** The same choice in the header: just the currency. */
export function HeaderCountry({ lang = "en" }) {
  const { quote } = usePricing();
  return (
    <label className="mm-pick mm-pick--header">
      <span aria-hidden="true">{quote?.currency || "…"}</span>
      <ChevronDown size={13} aria-hidden="true" />
      <CountryField lang={lang} aria-label={pricingCopy(lang).country} />
    </label>
  );
}
