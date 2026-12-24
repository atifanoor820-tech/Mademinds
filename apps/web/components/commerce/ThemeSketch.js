import { BUTTON_SHAPES, FONTS, isHex, onColour } from "../../lib/storeDesign";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { THEMES } from "../landing/themesData";

const TILES = { featured_products: 4, product_row: 4, image_cards: 3, gallery: 4, steps: 3, pillars: 3, logos: 5, stats: 3, testimonials: 3 };
const HALVES = new Set(["split_feature", "before_after", "contact"]);
const BANDS = new Set(["marquee", "promo_banner", "countdown", "slideshow", "video", "newsletter"]);

/** Small drawing of a theme from its colours, letters and sections. `look`: see packageLook in lib/marketplaceThemes.js. */
export default function ThemeSketch({ look }) {
  const base = THEMES.find((t) => t.id === look.storeTheme?.id)?.palette || {};
  const pick = (...list) => list.find(isHex);
  const page = pick(look.colors?.background, base.background) || "#fafafc";
  const ink = pick(look.colors?.text, base.text) || "#11141c";
  const accent = pick(look.colors?.accent, look.accentColor, base.accent) || "#c4511f";
  const font = FONTS.find((f) => f.id === look.storeDesign?.headingFont)?.stack;
  const radius = BUTTON_SHAPES.find((b) => b.id === look.storeDesign?.buttonShape)?.radius || "8px";
  const image = resolveRealAssetUrl(look.heroImage);
  return (
    <div className="tsSketch" aria-hidden="true" style={{ "--ts-page": page, "--ts-ink": ink, "--ts-accent": accent, "--ts-on": onColour(accent), "--ts-radius": radius }}>
      <div className="tsBar"><i /><span /><span /><b /></div>
      {look.heroEnabled && (
        <div className="tsHero" style={image ? { backgroundImage: `linear-gradient(#0006, #0006), url("${encodeURI(image)}")`, color: "#fff" } : undefined}>
          <strong style={{ fontFamily: font }}>{look.heroHeading || "Aa"}</strong>
          <em>Shop</em>
        </div>
      )}
      {look.sections.slice(0, 4).map((type, i) =>
        TILES[type] ? (
          <div key={i} className="tsRow">{Array.from({ length: TILES[type] }, (_, k) => <span key={k} />)}</div>
        ) : HALVES.has(type) ? (
          <div key={i} className="tsRow tsRow--half"><span /><u /></div>
        ) : BANDS.has(type) ? (
          <div key={i} className="tsBand" />
        ) : (
          <div key={i} className="tsText"><u /><u /></div>
        ),
      )}
    </div>
  );
}
