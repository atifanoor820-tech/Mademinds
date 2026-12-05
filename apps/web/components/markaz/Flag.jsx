"use client";

/* Small inline SVG flags (3:2) for the language picker.
   English → United Kingdom, Español → Spain, العربية → UAE, اردو → Pakistan, हिन्दी → India */

const flags = {
  en: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.6" />
      <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.4" />
    </>
  ),
  es: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  ar: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="6.67" fill="#00732F" />
      <rect y="13.33" width="30" height="6.67" fill="#000" />
      <rect width="8" height="20" fill="#FF0000" />
    </>
  ),
  ur: (
    <>
      <rect width="30" height="20" fill="#01411C" />
      <rect width="7.5" height="20" fill="#fff" />
      <circle cx="19.5" cy="10" r="5.2" fill="#fff" />
      <circle cx="21" cy="8.8" r="4.6" fill="#01411C" />
      <path
        d="M22.6 6.2l.55 1.55 1.62.03-1.29.98.47 1.57-1.35-.93-1.35.93.47-1.57-1.29-.98 1.62-.03z"
        fill="#fff"
      />
    </>
  ),
  hi: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="6.67" fill="#FF9933" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.7" />
      <circle cx="15" cy="10" r="0.6" fill="#000080" />
    </>
  ),
};

import { useId } from "react";

export default function Flag({ code, size = 20, className = "" }) {
  const id = `flag-${code}-${useId().replace(/:/g, "")}`;
  return (
    <svg
      className={`flag ${className}`}
      width={size * 1.5}
      height={size}
      viewBox="0 0 30 20"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={id}>
          <rect width="30" height="20" rx="3" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>{flags[code]}</g>
      <rect x="0.25" y="0.25" width="29.5" height="19.5" rx="2.8" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="0.5" />
    </svg>
  );
}
