"use client";

import { PricingContext } from "../../lib/usePricing";

/** Puts the prices the server worked out into the first HTML, for search engines and so that nothing loads twice. */
export default function PricingSeed({ quote, children }) {
  return <PricingContext value={quote}>{children}</PricingContext>;
}
