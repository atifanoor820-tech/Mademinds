/** Browser title of a store page. Used by the server (what Google reads) and by StorefrontShell, so both agree. */
export function storeTitle({ title = "", brandName = "", homeTitle = "", titleSuffix = "" }) {
  const base = title ? (title.includes(brandName) ? title : `${title} | ${brandName}`) : homeTitle || brandName;
  // The suffix is saved without its leading space ("| My Brand"), and is left out when the title already says it.
  const words = titleSuffix.replace(/^[^p{L}p{N}]+/u, "").trim();
  // document.title reads back with single spaces; return the same form.
  return (words && !base.includes(words) ? `${base} ${titleSuffix}` : base).replace(/\s+/g, " ").trim();
}
