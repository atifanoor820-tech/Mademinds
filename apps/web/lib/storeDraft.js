/*
 * The store editor's content ("values"): the part of a store's settings that shapes its home page.
 * Published values live directly in the store settings; unpublished work in settings.storeDraft.values and
 * the last few published versions in settings.storeVersions.
 */
import { isHex } from "./storeDesign.js";

const str = (v) => (v === undefined || v === null ? "" : String(v));
const list = (v) => (Array.isArray(v) ? v : []);
const links = (v) => list(v).filter((l) => l && typeof l === "object").map((l) => ({ label: str(l.label), href: str(l.href) }));

const HERO_KEYS = [
  "heroEyebrow",
  "heroHeading",
  "heroSupportingText",
  "heroDesktopImage",
  "heroPrimaryButtonText",
  "heroPrimaryButtonLink",
  "heroSecondaryButtonText",
  "heroSecondaryButtonLink",
];
export const MAX_VERSIONS = 5;

export function valuesFromSettings(settings = {}) {
  const s = settings || {};
  const values = {
    announcementEnabled: Boolean(s.announcementEnabled),
    announcements: list(s.announcements).map((a) => ({ text: str(typeof a === "string" ? a : a?.text) })).filter((a) => a.text),
    heroEnabled: s.heroEnabled === undefined ? true : Boolean(s.heroEnabled),
    homeAuto: s.homeAuto !== false, // default design: all products and blog posts after the sections
    heroTextAlignment: s.heroTextAlignment === "center" ? "center" : "left",
    heroOverlayIntensity: Number(s.heroOverlayIntensity ?? 35),
    homepageSections: list(s.homepageSections).filter((x) => x && typeof x === "object").map((x, i) => (x.id ? x : { ...x, id: `sec-${i + 1}` })),
    storeTheme: s.storeTheme?.id ? { id: s.storeTheme.id, colors: { ...(s.storeTheme.colors || {}) } } : null,
    accentColor: isHex(s.accentColor) ? s.accentColor : isHex(s.branding?.accentColor) ? s.branding.accentColor : "#2447C5",
    storeDesign: {
      headingFont: str(s.storeDesign?.headingFont),
      bodyFont: str(s.storeDesign?.bodyFont),
      buttonShape: str(s.storeDesign?.buttonShape),
    },
    storeMenu: { header: links(s.storeMenu?.header), footer: links(s.storeMenu?.footer) },
    themeContent: s.themeContent && typeof s.themeContent === "object" ? s.themeContent : {},
    storePages: s.storePages && typeof s.storePages === "object" ? s.storePages : {},
  };
  for (const k of HERO_KEYS) values[k] = str(s[k]);
  return values;
}

/** A blank home page in the default design. Menus and the texts of the other pages stay. */
export function blankValues(values) {
  return {
    ...values,
    storeTheme: null,
    storeDesign: { headingFont: "", bodyFont: "", buttonShape: "" },
    announcementEnabled: false,
    heroEnabled: false,
    homeAuto: false,
    homepageSections: [],
  };
}

/** The home page would show nothing between its header and footer. */
export const isBlankHome = (values) =>
  !values.storeTheme && !values.heroEnabled && !values.homeAuto && !values.homepageSections.some((s) => s.visible !== false);

/** Settings patch that puts `values` live. The version being replaced is kept so it can be restored. */
export function publishPatch(settings, values, now = new Date().toISOString()) {
  const { accentColor, ...rest } = values;
  const accent = values.storeTheme?.colors?.accent || accentColor;
  const announcements = values.announcements.filter((a) => a.text.trim());
  return {
    ...rest,
    announcements,
    announcementEnabled: values.announcementEnabled && announcements.length > 0,
    heroMobileImage: values.heroDesktopImage,
    branding: { ...(settings.branding || {}), accentColor: accent },
    storeVersions: [{ savedAt: now, values: valuesFromSettings(settings) }, ...list(settings.storeVersions)].slice(0, MAX_VERSIONS),
    storeDraft: null,
  };
}

/** `values` in the shape of the public store API, for the live preview. Mirrors mapPublicStore in the API. */
export function previewStore(values) {
  const content = values.storeTheme ? values.themeContent[values.storeTheme.id] : null;
  return {
    theme: values.storeTheme,
    accentColor: values.storeTheme?.colors?.accent || values.accentColor,
    design: values.storeDesign,
    menu: {
      header: values.storeMenu.header.filter((l) => l.label.trim()),
      footer: values.storeMenu.footer.filter((l) => l.label.trim()),
    },
    themeContent: { texts: content?.texts || {}, images: content?.images || {}, hidden: content?.hidden || [] },
    announcements: values.announcementEnabled ? values.announcements.filter((a) => a.text.trim()) : [],
    hero: {
      enabled: values.heroEnabled,
      desktopImage: values.heroDesktopImage,
      mobileImage: values.heroDesktopImage,
      eyebrow: values.heroEyebrow,
      heading: values.heroHeading,
      supportingText: values.heroSupportingText,
      primaryButtonText: values.heroPrimaryButtonText,
      primaryButtonLink: values.heroPrimaryButtonLink,
      secondaryButtonText: values.heroSecondaryButtonText,
      secondaryButtonLink: values.heroSecondaryButtonLink,
      textAlignment: values.heroTextAlignment,
      overlayIntensity: values.heroOverlayIntensity,
    },
    homepageSections: values.homepageSections,
    homeAuto: values.homeAuto,
    storePages: values.storePages,
  };
}

/** Public store data with the editor's unpublished content on top. */
export function withPreview(store, patch) {
  if (!patch) return store;
  const { accentColor, ...rest } = patch;
  return { ...store, ...rest, branding: { ...(store.branding || {}), accentColor } };
}
