import { quoteForCountry } from "@/lib/pricing";
import { PRICING_COPY } from "./pricingCopy";

/** The prices in Pakistan as plain text, for readers without JavaScript. Everyone else gets their own country's prices. */
export default function PlainPrices() {
  const { plans, zero } = quoteForCountry("PK");
  return (
    <noscript>
      <ul>
        {Object.entries(plans).map(([id, p]) => (
          <li key={id}>
            {PRICING_COPY.en.plans[id].name} in Pakistan: {p.setup} setup ({p.monthlyStart} to start, {p.monthlyLaunch} at launch), {zero}/month for 3 months or 30 orders, then {p.monthly}/month.
          </li>
        ))}
      </ul>
    </noscript>
  );
}
