import Link from "next/link";
import LegalPage, { ContactLines, LEGAL_UPDATED } from "../../components/legal/LegalPage";
import { PUBLIC_ROBOTS, SITE_INFO } from "../../lib/siteInfo";

export const metadata = {
  title: "Terms of service",
  description: "The terms for using MadeMinds: what you pay, what we build and host, your responsibilities as a seller, and how either side can end the service.",
  robots: PUBLIC_ROBOTS,
};

export default function TermsPage() {
  const { country } = SITE_INFO.company;
  return (
    <LegalPage
      title="Terms of service"
      updated={LEGAL_UPDATED}
      current="/terms"
      intro={`These terms are an agreement between you and ${SITE_INFO.brand} ("we", "us"). By creating an account, ordering a store or using the MadeMinds dashboard, you agree to them.`}
    >
      <h2>1. What MadeMinds provides</h2>
      <p>
        MadeMinds builds online stores for sellers and gives them a dashboard to run orders, inventory, couriers and payments.
        Our team designs and sets up your store, uploads the number of products included in your plan and launches it, usually in{" "}
        {SITE_INFO.launchTime} after we have your products, photos and details. Hosting, SSL and platform updates are included.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must be at least 18 and able to enter a contract for your business.</li>
        <li>Give us accurate details and keep your password and two-factor codes private.</li>
        <li>You are responsible for what happens under your account, including by team members you invite.</li>
      </ul>

      <h2>3. Prices and payment</h2>
      <ul>
        <li>
          <strong>Plans:</strong> Launch, Growth and Scale each have a one-time setup fee and a monthly fee. The prices and limits
          are on our <Link href="/pricing">pricing page</Link>, in the currency of your country.
        </li>
        <li>
          <strong>Paying monthly:</strong> 50% of the setup fee is due to start, and the remaining 50% when your store goes live.
          There is no monthly fee for the first 3 months after launch or your first 30 orders, whichever comes first (the
          &quot;free launch period&quot;). After that the monthly fee is paid in advance each month.
        </li>
        <li>
          <strong>How to pay:</strong> in Pakistan by bank transfer, JazzCash or Easypaisa. In other countries by Payoneer
          invoice, with a card or bank transfer.
        </li>
        <li>
          <strong>Commitment:</strong> none during the free launch period. Once the monthly fee starts, the minimum term is 6 months.
        </li>
        <li>
          <strong>Price changes:</strong> your monthly fee is fixed in your agreement. We give at least 30 days&apos; notice of any
          change.
        </li>
        <li>
          <strong>Plan limits:</strong> we tell you at 80% of a limit and give you a 14-day grace period. Orders are never blocked.
          Going over your product, staff or storage limit needs an add-on or a bigger plan.
        </li>
        <li>
          <strong>No revenue share:</strong> we take no percentage of your sales. Payment processors and couriers you connect
          charge their own fees under their own terms, and those payments go to them directly.
        </li>
        <li>Prices exclude any applicable taxes.</li>
        <li>Orders placed before 1 January 2027 keep the price and terms that applied when you paid.</li>
      </ul>

      <h2>4. Refunds</h2>
      <p>
        The setup fee is non-refundable. During the free launch period you can cancel at any time with no further
        commitment. The details are in our <Link href="/refund-policy">refund policy</Link>.
      </p>

      <h2>5. Your store and your content</h2>
      <ul>
        <li>
          You own your products, photos, text, brand and customer data. You give us permission to host, copy and show them only to
          run your store and provide the service.
        </li>
        <li>
          You are the seller to your customers. You are responsible for your products, prices, delivery, returns, taxes and for
          following the consumer, tax and data laws of the countries you sell in.
        </li>
        <li>
          Don&apos;t use MadeMinds to sell anything illegal, counterfeit or unsafe, to mislead buyers, or to send spam. We may
          suspend a store that does.
        </li>
      </ul>

      <h2>6. Payouts</h2>
      <p>
        Money from your sales goes from your payment processor or courier straight to your own account. MadeMinds never holds
        your funds, so payout timing and any disputes or chargebacks are handled with that provider.
      </p>

      <h2>7. Availability and changes</h2>
      <p>
        We work to keep MadeMinds running at all times, but we can&apos;t promise it will never be interrupted, for example
        during maintenance or outages at our hosting providers. We may improve or change features; if a change takes away
        something important you paid for, we&apos;ll tell you first.
      </p>

      <h2>8. Ending the service</h2>
      <ul>
        <li>
          During the free launch period, and after the minimum term, you can stop using MadeMinds at any time. You can export your data
          whenever you like.
        </li>
        <li>
          We may suspend or close an account that breaks these terms or the law, or doesn&apos;t pay. Where possible we&apos;ll
          warn you first and give you time to export your data.
        </li>
      </ul>

      <h2>9. Liability</h2>
      <p>
        MadeMinds is provided as it is. As far as the law allows, we are not liable for lost profits or indirect losses, and our
        total liability to you is limited to what you paid us in the 12 months before the claim. Nothing here limits liability
        that the law does not allow us to limit.
      </p>

      <h2>10. Law</h2>
      <p>
        These terms are governed by the laws of {country}. If a problem comes up, please contact us first; most things are
        solved with one message.
      </p>

      <h2>11. Changes to these terms</h2>
      <p>
        If we change these terms we&apos;ll update the date at the top and, for important changes, tell you by email before they
        apply. See also our <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>12. Contact</h2>
      <ContactLines />
    </LegalPage>
  );
}
