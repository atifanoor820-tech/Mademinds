/* Manrope is for headings. Inter, for everything else, comes from our own domain (app/fonts.css). */
/* Shared by the server-rendered page (app/page.js) and HomePage.js. */
export const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Manrope:wght@400..700&display=swap";

// The mode is shared with the other marketing pages, which save one on every visit. THEME_CHOSEN marks a real choice.
export const THEME_KEY = "mm-landing-theme";
export const THEME_CHOSEN = "mm-theme-chosen";

/** Runs while the HTML is read: saved mode before the first paint, fonts without holding the paint up. */
export const HEAD_SCRIPT = `(function(){var d=document.documentElement,t;try{t=localStorage.getItem('${THEME_CHOSEN}')&&localStorage.getItem('${THEME_KEY}')}catch(e){}if(t!=='dark'&&t!=='light')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.setAttribute('data-theme',t);var l=document.createElement('link');l.rel='stylesheet';l.href='${FONTS_URL}';document.head.appendChild(l)})()`;

/** For pages that did not run HEAD_SCRIPT. */
export function loadFonts() {
  if (document.querySelector(`link[rel="stylesheet"][href="${FONTS_URL}"]`)) return;
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: FONTS_URL }));
}
