import LegalPage, { ContactLines } from "../../components/legal/LegalPage";
import { PUBLIC_ROBOTS, SITE_INFO } from "../../lib/siteInfo";

const DAYS = SITE_INFO.refundDays;

export const metadata = {
  title: "Refund policy",
  description: `MadeMinds ${DAYS}-day full refund: ask within ${DAYS} days of paying the $50 store fee and we refund all of it, no questions asked.`,
  robots: PUBLIC_ROBOTS,
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title={`${DAYS}-day refund policy`}
      updated="10 December 2026"
      current="/refund-policy"
      intro={`If MadeMinds isn't right for you, you can have your money back. Here is exactly how the ${DAYS}-day refund works.`}
    >
      <div className="mm-legal__box">
        <p>
          <strong>The short version:</strong> ask within {DAYS} days of paying the $50 store fee and we refund the full $50.
          No forms, no questions, no deductions.
        </p>
      </div>

      <h2>1. What is covered</h2>
      <ul>
        <li>The one-time $50 MadeMinds Store payment — refunded in full.</li>
        <li>
          The first payment of a Multi-Brand ERP subscription (monthly or yearly) — refunded in full if you ask within {DAYS} days
          of that first payment.
        </li>
      </ul>

      <h2>2. The {DAYS}-day window</h2>
      <p>
        The {DAYS} days start on the date your payment goes through (the date on your receipt) and include weekends and holidays.
        Day 1 is the day after you pay. Your request counts as on time if it reaches us by the end of day {DAYS}, even if we
        process it later.
      </p>
      <p>
        You don&apos;t need to give a reason, and it doesn&apos;t matter whether your store has already been built or published.
      </p>

      <h2>3. How to ask for a refund</h2>
      <p>Send us one message with the email address or phone number you paid with:</p>
      <ContactLines />

      <h2>4. How you get the money back</h2>
      <ul>
        <li>We refund to the same card, wallet or account you paid with.</li>
        <li>We send the refund within 5 business days of your request and confirm it to you by email or WhatsApp.</li>
        <li>
          Your bank or payment provider may take a few more days to show it. MadeMinds keeps no part of the $50, but we can&apos;t
          refund fees your own bank charged you (for example currency-conversion fees).
        </li>
      </ul>

      <h2>5. What happens to your store</h2>
      <p>
        After the refund your store is taken offline. Before that, you can ask us to export your products, orders and customer
        list so you keep your data. A custom domain you bought from another registrar stays yours.
      </p>

      <h2>6. After {DAYS} days</h2>
      <ul>
        <li>The $50 store payment is not refundable after {DAYS} days. There is no monthly fee to cancel.</li>
        <li>
          Multi-Brand ERP subscriptions can be cancelled at any time. Cancelling stops the next charge and you keep access until
          the end of the period you already paid for. Past periods are not refunded.
        </li>
        <li>
          Fees charged by your payment processor or courier on your sales go to them, not to MadeMinds, so we can&apos;t refund
          those.
        </li>
      </ul>

      <h2>7. Your legal rights</h2>
      <p>
        This policy adds to, and does not reduce, any rights you have under the consumer law of your country.
      </p>
    </LegalPage>
  );
}
