/*
 * Public facts about MadeMinds shown on the marketing site (footer, WhatsApp button,
 * team, legal pages). Edit them here; every page reads from this one file.
 *
 * Anything left empty is simply not shown, so nothing made-up ever reaches the site.
 */
export const SITE_INFO = {
  brand: "MadeMinds",

  // Company details shown in the footer and legal pages.
  company: {
    country: "Pakistan",
    registrationNo: "", // e.g. SECP company registration number
    address: "",
  },

  contact: {
    // WhatsApp number in international format, digits only, e.g. "923001234567".
    // NEXT_PUBLIC_WHATSAPP_NUMBER overrides it without a code change.
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "923713310372",
    whatsappMessage: "Hello MadeMinds, I want an online store. My business: \nMy city: ",
    // Mail for mademinds.site is hosted at Zoho. mademinds.com has no mail server, so never publish an address there.
    email: "support@mademinds.site",
  },

  // Registrations and memberships. One is shown only once its number is filled in, so a visitor can check it.
  registrations: [
    { id: "pseb", title: "PSEB Registered", sub: "Pakistan Software Export Board", logo: "/partners/pseb.png", number: "" },
    { id: "secp", title: "SECP Registered", sub: "Securities & Exchange Commission of Pakistan", logo: "/partners/secp.webp", number: "" },
    { id: "lcci", title: "LCCI Member", sub: "Lahore Chamber of Commerce & Industry", logo: "/partners/lcci.webp", number: "" },
    { id: "fcci", title: "FCCI Member", sub: "Faisalabad Chamber of Commerce & Industry", logo: "/partners/fcci.png", number: "" },
  ],

  // The one launch-time claim used across the site.
  launchTime: "5–7 working days",

  // The annual bundle is not offered while plans start with a free launch period: paying monthly then costs less in the
  // first year, so the bundle's "You save" would be wrong. True brings the switch back on the home page and /pricing.
  annualOffer: false,

  // The real team. Put photos in /public/team/ and set `photo: "/team/name.jpg"`.
  // Members without a name are not shown.
  team: [
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
  ],
};

export function whatsappNumber() {
  return String(SITE_INFO.contact.whatsapp || "").replace(/\D/g, "");
}

export function whatsappLink(message = SITE_INFO.contact.whatsappMessage) {
  const n = whatsappNumber();
  if (!n) return "";
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export function whatsappDisplay() {
  const n = whatsappNumber();
  return n ? `+${n}`.replace(/^\+92(\d{3})(\d{7})$/, "+92 $1 $2") : "";
}

/** The registrations a visitor can check. */
export function verifiedRegistrations() {
  return SITE_INFO.registrations.filter((r) => String(r.number || "").trim());
}

export function teamMembers() {
  return SITE_INFO.team.filter((m) => m && String(m.name || "").trim());
}

export function initialsOf(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// Public marketing pages opt back in to search engines (the root layout keeps the dashboard noindex).
export const PUBLIC_ROBOTS = { index: true, follow: true, "max-image-preview": "large" };

// Marketing pages listed in sitemap.xml.
export const PUBLIC_PAGES = [
  "/", "/about", "/features", "/how-it-works", "/integrations", "/pricing", "/start", "/themes",
  "/developers", "/developers/existing-website", "/docs", "/terms", "/privacy", "/refund-policy",
];
