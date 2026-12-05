"use client";

import {
  siVisa,
  siMastercard,
  siApplepay,
  siGooglepay,
  siPaypal,
  siAfterpay,
  siDhl,
  siFedex,
  siUps,
  siInstagram,
  siFacebook,
  siTiktok,
  siWhatsapp,
  siSnapchat,
  siMailchimp,
  siGoogleanalytics,
} from "simple-icons";
import Icon from "./Icon";
import BrandIcon, { CountryFlag } from "./BrandIcon";
import { useLang } from "@/i18n";

/* name, logo source, region (where the service is local) */
const GROUPS = [
  {
    icon: "card",
    items: [
      { name: "Visa", icon: siVisa },
      { name: "Mastercard", icon: siMastercard },
      { name: "Apple Pay", icon: siApplepay },
      { name: "Google Pay", icon: siGooglepay },
      { name: "PayPal", icon: siPaypal },
      { name: "mada", text: "mada", color: "#1C8D3F", cc: "SA" },
      { name: "stc bank (STC Pay)", site: "stcbank.com.sa", cc: "SA" },
      { name: "JazzCash", site: "jazzcash.com.pk", cc: "PK" },
      { name: "Easypaisa", site: "easypaisa.com.pk", via: "d", cc: "PK" },
      { name: "Tabby", site: "tabby.ai", cc: "AE" },
      { name: "Tamara", site: "tamara.co", cc: "SA" },
      { name: "Afterpay", icon: siAfterpay, cc: "AU" },
    ],
  },
  {
    icon: "truck",
    items: [
      { name: "Aramex", site: "aramex.com", via: "d", cc: "AE" },
      { name: "SMSA Express", site: "smsaexpress.com", cc: "SA" },
      { name: "DHL Express", icon: siDhl },
      { name: "FedEx", icon: siFedex },
      { name: "UPS", icon: siUps },
      { name: "TCS", text: "TCS", color: "#D2232A", cc: "PK" },
      { name: "Leopards Courier", site: "leopardscourier.com", cc: "PK" },
      { name: "Royal Mail", site: "royalmail.com", cc: "GB" },
      { name: "Canada Post", site: "canadapost-postescanada.ca", cc: "CA" },
      { name: "Australia Post", site: "auspost.com.au", cc: "AU" },
    ],
  },
  {
    icon: "megaphone",
    items: [
      { name: "Instagram Shopping", icon: siInstagram },
      { name: "Facebook Shops", icon: siFacebook },
      { name: "Google Shopping", site: "shopping.google.com" },
      { name: "TikTok Shop", icon: siTiktok },
      { name: "WhatsApp Business", icon: siWhatsapp },
      { name: "Snapchat Ads", icon: siSnapchat },
      { name: "Mailchimp", icon: siMailchimp },
      { name: "Google Analytics", icon: siGoogleanalytics },
    ],
  },
];

export default function Integrations() {
  const { t } = useLang();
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
                {g.items.map((x) => (
                  <li key={x.name} dir="ltr">
                    <BrandIcon icon={x.icon} site={x.site} via={x.via} text={x.text} color={x.color} label={x.name} />
                    <span className="ilist__name">{x.name}</span>
                    {x.cc && <CountryFlag cc={x.cc} height={13} className="ilist__flag" />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="ifoot" data-reveal>
          <p>
            <Icon name="layout" size={18} />
            {it.apps}
          </p>
          <a href="/integrations" className="btn btn--primary">
            {it.browse}
            <Icon name="arrowRight" size={16} />
          </a>
        </div>
        <p className="legal-note">{it.note}</p>
      </div>
    </section>
  );
}
