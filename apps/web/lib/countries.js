/** Remembers the country a visitor picked on the public site. */
export const COUNTRY_COOKIE = "mm-country";

/** Country names in the shopper's language, from the browser, so no list of names has to be kept here. */
export const COUNTRY_CODES =
  "PK AE SA IN BD US GB CA AU KW QA BH OM AF AL DZ AD AO AG AR AM AT AZ BS BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO PW PS PA PG PY PE PH PL PT PR RO RU RW KN LC VC WS SM ST SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA UY UZ VU VE VN YE ZM ZW".split(" ");

export function countryName(code, lang = "en") {
  try {
    return new Intl.DisplayNames([lang, "en"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

export const sortedCountries = (lang = "en", codes = COUNTRY_CODES) =>
  codes.map((code) => ({ code, name: countryName(code, lang) })).sort((a, b) => a.name.localeCompare(b.name, lang));
