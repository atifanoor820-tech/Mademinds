import { siWhatsapp } from "simple-icons";
import { ASSETS } from "./homeContent";

/** The orange "m" with its star. Falls back to a drawn mark while the LOGO slot is empty. */
export function Logo({ className = "" }) {
  if (ASSETS.LOGO) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={ASSETS.LOGO} alt="" width={440} height={284} className={`hm-logo ${className}`} />;
  }
  return (
    <svg viewBox="0 0 32 32" className={`hm-logo ${className}`} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#C4511F" />
      <text x="15" y="22" textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight="600" fontSize="18" fill="#fff">m</text>
      <path d="M25 3l1.2 3.3L29.5 7.5l-3.3 1.2L25 12l-1.2-3.3L20.5 7.5l3.3-1.2z" fill="#fff" />
    </svg>
  );
}

/** The star of the logo on its own. */
export function Star({ className = "" }) {
  return (
    <svg viewBox="328 2 110 102" className={className} aria-hidden="true">
      <path d="M362 6L384 46L404 40L390 68L433 63L389 78L417 99L377 82L332 71L363 66Z" fill="#C4511F" />
    </svg>
  );
}

export function WhatsAppIcon({ size = 18 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={siWhatsapp.path} fill="currentColor" />
    </svg>
  );
}

export function Tag({ icon: Icon, children }) {
  return (
    <p className="hm-tag rise">
      <span>
        <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
      </span>
      {children}
    </p>
  );
}

/** A heading whose lines stay together where there is room. */
export function Lines({ lines }) {
  return lines.map((line, i) => (
    <span key={line} className="hm-line">
      {i ? " " : ""}
      {line}
    </span>
  ));
}
