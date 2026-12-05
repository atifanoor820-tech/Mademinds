const paths = {
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowUpRight: <path d="M7 17L17 7M8 7h9v9" />,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  store: (
    <>
      <path d="M3.5 9.5L5 4h14l1.5 5.5" />
      <path d="M4 10v10h16V10" />
      <path d="M3.5 9.5c0 1.6 1.2 2.8 2.8 2.8s2.9-1.2 2.9-2.8c0 1.6 1.2 2.8 2.8 2.8s2.8-1.2 2.8-2.8c0 1.6 1.3 2.8 2.9 2.8s2.8-1.2 2.8-2.8" />
      <path d="M9.5 20v-4.5h5V20" />
    </>
  ),
  card: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
      <path d="M2.5 10h19M6 14.5h4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.4 2.6 3.7 5.6 3.7 9s-1.3 6.4-3.7 9c-2.4-2.6-3.7-5.6-3.7-9S9.6 5.6 12 3z" />
    </>
  ),
  languages: (
    <path d="M4 5.5h9M8.5 3.5v2M6 5.5c.8 3 2.8 5.5 6 7M11 5.5c-.8 3.5-3.3 6.3-7 8M13 20.5l4-9.5 4 9.5M14.4 17.2h5.2" />
  ),
  box: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  truck: (
    <>
      <path d="M2.5 6h11v10h-11zM13.5 9.5h4l3 3.5V16h-7" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  download: <path d="M12 3.5v11.5M7 10l5 5 5-5M4.5 20h15" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5M12 14.5v2.5" />
    </>
  ),
  chart: <path d="M4 4v16h16M8.5 16v-5M13 16V8M17.5 16v-3" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  menu: <path d="M4 7.5h16M4 12h16M4 16.5h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  type: <path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6" />,
  shield: <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM8.7 12l2.4 2.4 4.3-4.6" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2.5l2.2 11h10.6L20.5 8H6.4" />
      <circle cx="9" cy="19.5" r="1.3" />
      <circle cx="17" cy="19.5" r="1.3" />
    </>
  ),
  shirt: <path d="M8.5 3.5L4 6l1.8 4 2.2-1V20h8V9l2.2 1L20 6l-4.5-2.5c-.6 1.6-1.9 2.5-3.5 2.5S9.1 5.1 8.5 3.5z" />,
  cpu: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
      <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
    </>
  ),
  drop: <path d="M12 3.5s6 6.3 6 10.5a6 6 0 01-12 0c0-4.2 6-10.5 6-10.5zM9.5 14.5a2.5 2.5 0 002.5 2.5" />,
  home: <path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />,
  hand: <path d="M7 12.5V6.8a1.4 1.4 0 012.8 0V11M9.8 10V5.4a1.4 1.4 0 012.8 0V10.5M12.6 10.5V6.2a1.4 1.4 0 012.8 0V12M15.4 11V8.6a1.4 1.4 0 012.8 0V14c0 3.9-2.6 6.5-6.2 6.5-2.6 0-4.1-1.1-5.4-3.2L4.4 13a1.5 1.5 0 012.5-1.6L8 13" />,
  coffee: <path d="M4.5 9h12v5.5a5 5 0 01-5 5h-2a5 5 0 01-5-5zM16.5 10.5h1.2a2.3 2.3 0 010 4.6h-1.4M8 3.5c-.6.8-.6 1.7 0 2.5M11.5 3.5c-.6.8-.6 1.7 0 2.5" />,
  gem: <path d="M7 4h10l4 5.5L12 20 3 9.5zM3 9.5h18M9.5 4L8 9.5l4 10.5 4-10.5L14.5 4" />,
  star: <path d="M12 3.3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.7l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />,
  verified: <path d="M12 2.8l2.3 1.7 2.8-.1.9 2.7 2.3 1.6-.9 2.7.9 2.7-2.3 1.6-.9 2.7-2.8-.1L12 21.2l-2.3-1.7-2.8.1-.9-2.7-2.3-1.6.9-2.7-.9-2.7 2.3-1.6.9-2.7 2.8.1zM8.8 12l2.2 2.2 4.2-4.4" />,
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19c.6-3 2.9-4.8 5.5-4.8s4.9 1.8 5.5 4.8M15.5 5.6a3 3 0 010 5.8M17.5 14.6c1.7.6 2.8 2.2 3.1 4.4" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8l1.6 2.3 2.7-.6.6 2.7 2.4 1.4-1.1 2.5 1.1 2.5-2.4 1.4-.6 2.7-2.7-.6L12 21.2l-1.6-2.3-2.7.6-.6-2.7-2.4-1.4L5.8 12 4.7 9.5l2.4-1.4.6-2.7 2.7.6z" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.2V4.5a1 1 0 011-1h7.7l8.3 8.3a1.4 1.4 0 010 2l-6.2 6.2a1.4 1.4 0 01-2 0z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  megaphone: <path d="M4 10v4a1 1 0 001 1h2l7 4V5L7 9H5a1 1 0 00-1 1zM17.5 9a4 4 0 010 6M7 15l1.5 5h2.5l-1-4.5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.3-4.3" />
    </>
  ),
  bell: <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 004 0" />,
  grip: <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />,
  monitor: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M9 20h6M12 16.5V20" />
    </>
  ),
  phone: <rect x="7" y="3" width="10" height="18" rx="2.5" />,
  heart: <path d="M12 20s-7.5-4.6-9-9.3C1.9 7.3 4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3 0 5.1 2.8 4 6.2-1.5 4.7-9 9.3-9 9.3z" />,
  palette: <path d="M12 3a9 9 0 100 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.7-1.7H16a5 5 0 005-5C21 6.4 17 3 12 3zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01M17 11h.01" />,
  bolt: <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />,
  layout: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M3 9h18M9 9v11" />
    </>
  ),
  receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" />,
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  pen: <path d="M4 20l4.5-1 10-10a2.1 2.1 0 00-3-3l-10 10zM14 7.5l2.5 2.5" />,
  refresh: <path d="M20 11a8 8 0 00-14.6-4.5M4 4v3.5h3.5M4 13a8 8 0 0014.6 4.5M20 20v-3.5h-3.5" />,
};

const DIR = new Set(["arrowRight", "arrowUpRight", "chevronLeft", "chevronRight"]);

export default function Icon({ name, size = 22, stroke = 1.6, className = "" }) {
  return (
    <svg
      className={`icon ${DIR.has(name) ? "icon--dir " : ""}${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/* Product line drawings used inside store mockups (48×48) */
const products = {
  tee: <path d="M17 8l-8 4.5 3 7 4.5-2V40h15V17.5l4.5 2 3-7L31 8c-1 3-3.5 4.6-7 4.6S18 11 17 8z" />,
  headphones: (
    <>
      <path d="M10 30v-5a14 14 0 0128 0v5" />
      <rect x="8" y="28" width="7.5" height="12" rx="2.5" />
      <rect x="32.5" y="28" width="7.5" height="12" rx="2.5" />
    </>
  ),
  vase: (
    <>
      <path d="M19 8h10M20.5 8c0 5-6.5 8-6.5 18 0 8 4.3 14 10 14s10-6 10-14c0-10-6.5-13-6.5-18" />
      <path d="M15 24h18M14.5 30h19" />
    </>
  ),
  file: <path d="M13 6h15l8 8v28H13zM28 6v8h8M19 24h11M19 30h11M19 36h7" />,
  bottle: (
    <>
      <rect x="13" y="18" width="22" height="23" rx="4" />
      <path d="M20 18v-5h8v5M18 8h12v5H18" />
      <circle cx="24" cy="29.5" r="5" />
    </>
  ),
  sneaker: <path d="M6 33c0-5 1-10 2-14h8c1 4 5 6 9 6l9 2c5 1 8 4 8 7v3H6zM6 35h36M17 22.5l3 1.5M20.5 20.5l2 2.5" />,
  candle: (
    <>
      <rect x="15" y="20" width="18" height="20" rx="3" />
      <path d="M24 20v-4M24 8.5c2.2 2.5 2.6 4.3 0 7-2.6-2.7-2.2-4.5 0-7zM15 27h18" />
    </>
  ),
  watch: (
    <>
      <circle cx="24" cy="24" r="10" />
      <path d="M24 19v5l3.5 2.5M19 15l1.5-8h7l1.5 8M19 33l1.5 8h7l1.5-8" />
    </>
  ),
  basket: <path d="M7 19h34l-4 20H11zM15 19l6-11M33 19l-6-11M17 25v8M24 25v8M31 25v8" />,
  font: <path d="M10 38L20 10h2l10 28M14 28h14M32 38V24a5 5 0 0110 0v14M32 31h10" />,
};

export function Product({ name, size = 48 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {products[name]}
    </svg>
  );
}

