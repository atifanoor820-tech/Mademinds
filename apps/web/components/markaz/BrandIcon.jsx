/* Brand logos for integrations / comparison.
   - `icon`: a Simple Icons object (CC0 SVG paths, simpleicons.org)
   - `site`: a domain — uses that site's own favicon (via Google or DuckDuckGo icon service)
   - `text`: wordmark fallback for brands with no published icon
   Logos are trademarks of their owners and are shown only to name the service. */

const lum = (hex) => {
  const n = parseInt(hex, 16);
  const r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

export function siteIcon(site, via = "g") {
  return via === "d"
    ? `https://icons.duckduckgo.com/ip3/${site}.ico`
    : `https://www.google.com/s2/favicons?domain=${site}&sz=128`;
}

export default function BrandIcon({ icon, site, via, text, color = "#20201e", size = 32, label = "" }) {
  const style = { width: size, height: size };
  if (icon) {
    const light = lum(icon.hex) > 0.72;
    return (
      <span className="bicon" style={{ ...style, background: light ? `#${icon.hex}` : "#fff" }} title={label || icon.title}>
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56} aria-hidden="true">
          <path d={icon.path} fill={light ? "#111" : `#${icon.hex}`} />
        </svg>
      </span>
    );
  }
  if (site) {
    return (
      <span className="bicon" style={style} title={label}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={siteIcon(site, via)} alt={label ? `${label} logo` : `${site} logo`} width={size} height={size} loading="lazy" decoding="async" />
      </span>
    );
  }
  return (
    <span className="bicon bicon--text" style={{ ...style, color }} title={label}>
      {text}
    </span>
  );
}

/* Real country flags (flagcdn.com, public-domain flag images) */
export function CountryFlag({ cc, height = 14, className = "" }) {
  const code = cc.toLowerCase();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`cflag ${className}`}
      src={`https://flagcdn.com/w80/${code}.png`}
      alt={cc}
      height={height}
      width={Math.round(height * 1.5)}
      loading="lazy"
      decoding="async"
    />
  );
}
