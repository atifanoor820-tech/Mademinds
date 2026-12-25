import { quoteForCountry } from "@/lib/pricing";
import { PRICING_COPY } from "./pricingCopy";

/** The prices in Pakistan as plain text, for readers without JavaScript. Everyone else gets their own country's prices. */
export default function PlainPrices() {
  const { plans } = quoteForCountry("PK");
  return (
    <noscript>
      <ul>
        {Object.entries(plans).map(([id, p]) => (
          <li key={id}>
            {PRICING_COPY.en.plans[id].name} in Pakistan: {p.setup} setup + {p.monthly}/month, or {p.annual} for setup and 12 months.
          </li>
        ))}
      </ul>
    </noscript>
  );
}
