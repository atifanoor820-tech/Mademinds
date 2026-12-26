import Link from "next/link";
import LegalPage, { ContactLines, LEGAL_UPDATED } from "../../components/legal/LegalPage";
import { PUBLIC_ROBOTS, SITE_INFO } from "../../lib/siteInfo";

const DAYS = SITE_INFO.tryDays;

export const metadata = {
  title: "Refund policy",
  description: `When MadeMinds fees can be refunded: cancel the monthly plan in the first ${DAYS} days after launch, first month free if we launch late, and the setup fee is non-refundable.`,
  robots: PUBLIC_ROBOTS,
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund and cancellation policy"
      updated={LEGAL_UPDATED}
      current="/refund-policy"
      intro="What you can cancel, what we refund and what we don't, so there are no surprises after you pay."
    >
      <div className="mm-legal__box">
        <p>
          <strong>The short version:</strong> the setup fee is non-refundable, because it pays for work we have already done. If
          you&apos;re not happy in the first {DAYS} days after launch, you can cancel the monthly plan with no further commitment.
        </p>
      </div>

      <h2>1. Try it before you pay</h2>
      <p>
        After a demo call you get 7 days of free access to a demo admin panel. You can add products, test a cash-on-delivery
        order and see the reports before you decide.
      </p>

      <h2>2. Setup fee</h2>
      <p>The setup fee covers designing and building your store. It is non-refundable.</p>

      <h2>3. The first {DAYS} days after launch</h2>
      <p>
        If you&apos;re not happy in the first {DAYS} days after your store goes live, tell us and we cancel the monthly plan. You
        owe nothing further and you can take a full CSV export of your data.
      </p>

      <h2>4. If we launch late</h2>
      <p>
        If your store isn&apos;t live within 7 working days of us receiving your content, and the delay is our fault, your first
        month is free.
      </p>

      <h2>5. After {DAYS} days</h2>
      <p>The minimum commitment is 6 months, starting on day {DAYS + 1} after launch.</p>

      <h2>6. How to cancel</h2>
      <p>Send us one message with the email address or phone number on your account:</p>
      <ContactLines />

      <h2>7. Orders placed before 20 December 2026</h2>
      <p>Earlier orders keep the price and refund terms that applied when you paid.</p>

      <h2>8. Your legal rights</h2>
      <p>
        This policy adds to, and does not reduce, any rights you have under the consumer law of your country. See also our{" "}
        <Link href="/terms">terms of service</Link>.
      </p>
    </LegalPage>
  );
}
