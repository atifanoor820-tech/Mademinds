import Link from "next/link";
import LegalPage, { ContactLines, LEGAL_UPDATED } from "../../components/legal/LegalPage";
import { PUBLIC_ROBOTS } from "../../lib/siteInfo";

export const metadata = {
  title: "Refund policy",
  description: "When MadeMinds fees can be refunded: no monthly fee for the first 3 months or 30 orders, cancel any time in that period, first paid month free if we launch late, and the setup fee is non-refundable.",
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
          <strong>The short version:</strong> you pay only the setup fee to launch. There is no monthly fee for the first 3 months or
          your first 30 orders, whichever comes first, and you can cancel any time in that period. The setup fee is non-refundable,
          because it pays for work we have already done.
        </p>
      </div>

      <h2>1. Try it before you pay</h2>
      <p>
        After a demo call you get 7 days of free access to a demo admin panel. You can add products, test a cash-on-delivery
        order and see the reports before you decide.
      </p>

      <h2>2. Setup fee</h2>
      <p>
        The setup fee covers designing and building your store. You pay 50% to start and the remaining 50% when your store goes
        live. It is non-refundable.
      </p>

      <h2>3. Your free launch period: 3 months or 30 orders</h2>
      <p>
        Your monthly fee is zero for the first 3 months after your store goes live or for your first 30 orders, whichever comes
        first. If you&apos;re not happy in that time, tell us and we cancel your plan. You owe nothing further, and you can take a
        full CSV export of your data.
      </p>

      <h2>4. If we launch late</h2>
      <p>
        If your store isn&apos;t live within 7 working days of us receiving your content, and the delay is our fault, your first
        paid month is free as well.
      </p>

      <h2>5. After the free launch period</h2>
      <p>
        Your monthly fee starts only after 3 months or 30 orders and is paid in advance each month. From then on the plan term is
        at least 6 months. You can export your data at any
        time.
      </p>

      <h2>6. How to cancel</h2>
      <p>Send us one message with the email address or phone number on your account:</p>
      <ContactLines />

      <h2>7. Orders placed before 1 January 2027</h2>
      <p>Earlier orders keep the price and refund terms that applied when you paid.</p>

      <h2>8. Your legal rights</h2>
      <p>
        This policy adds to, and does not reduce, any rights you have under the consumer law of your country. See also our{" "}
        <Link href="/terms">terms of service</Link>.
      </p>
    </LegalPage>
  );
}
