"use client";

import { siFacebook, siGoogleanalytics, siInstagram, siStripe, siTiktok, siWhatsapp } from "simple-icons";
import Icon from "./Icon";
import BrandIcon from "./BrandIcon";
import { useLang } from "@/i18n";
import { usePricing } from "@/lib/usePricing";

/* Only what a store can really connect to: apps/api/src/modules/payments/gateway-adapters.ts and modules/couriers/adapters. */
const GROUPS = [
  {
    icon: "card",
    items: [
      { name: "Cash on delivery", text: "COD", color: "#C4511F" },
      { name: "JazzCash", site: "jazzcash.com.pk", cc: "PK" },
      { name: "Easypaisa", site: "easypaisa.com.pk", via: "d", cc: "PK" },
      { name: "Safepay", site: "getsafepay.com", cc: "PK" },
      { name: "PayFast", site: "gopayfast.com", cc: "PK" },
      { name: "Stripe", icon: siStripe, cc: "abroad" },
    ],
  },
  {
    icon: "truck",
    items: [
      { name: "PostEx", site: "postex.pk", cc: "PK" },
      { name: "TCS", text: "TCS", color: "#D2232A", cc: "PK" },
      { name: "Leopards Courier", site: "leopardscourier.com", cc: "PK" },
      { name: "Trax", site: "trax.pk", cc: "PK" },
    ],
  },
  {
    icon: "megaphone",
    items: [
      { name: "WhatsApp", icon: siWhatsapp },
      { name: "Instagram", icon: siInstagram },
      { name: "Facebook", icon: siFacebook },
      { name: "TikTok", icon: siTiktok },
      { name: "Google Shopping", site: "shopping.google.com" },
      { name: "Google Analytics", icon: siGoogleanalytics },
    ],
  },
];

const REGION = {
  en: { PK: "Pakistan", all: "All countries", abroad: "Outside Pakistan" },
  ar: { PK: "باكستان", all: "كل الدول", abroad: "خارج باكستان" },
  es: { PK: "Pakistán", all: "Todos los países", abroad: "Fuera de Pakistán" },
};

export default function Integrations() {
  const { t, lang } = useLang();
  const { quote } = usePricing();
  const region = REGION[lang] || REGION.en;
  // Visitors from other countries see what works for them first.
  const abroad = Boolean(quote?.country) && !quote.localPayments;
  const order = (items) => (abroad ? [...items].sort((a, b) => Number(a.cc === "PK") - Number(b.cc === "PK")) : items);
  const it = t.integrations;
  return (
    <section className="section section--tint integrations" id="integrations">
      <div className="container">
        <div className="section__head section__head--row" data-reveal>
          <div>
            <p className="eyebrow">{it.eyebrow}</p>
            <h2>{it.title}</h2>
          </div>
          <p className="lead">{it.lead}</p>
        </div>

        <div className="igrid">
          {GROUPS.map((g, gi) => (
            <div className="igroup" key={gi} data-reveal style={{ "--i": gi }}>
              <div className="igroup__head">
                <span className="igroup__icon">
                  <Icon name={g.icon} size={19} />
                </span>
                <h3>{it.groups[gi]}</h3>
                <span className="igroup__count">{g.items.length}</span>
              </div>
              <ul className="ilist">
                {order(g.items).map((x) => (
                  <li key={x.name} dir="ltr">
                    <BrandIcon icon={x.icon} site={x.site} via={x.via} text={x.text} color={x.color} label={x.name} />
                    <span className="ilist__name">{x.name}</span>
                    <span className="ilist__region" dir="auto">{region[x.cc] || region.all}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="legal-note">{it.note}</p>
      </div>
    </section>
  );
}
