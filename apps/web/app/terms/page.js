import Link from "next/link";
import LegalPage, { ContactLines } from "../../components/legal/LegalPage";
import { PUBLIC_ROBOTS, SITE_INFO } from "../../lib/siteInfo";

export const metadata = {
  title: "Terms of service",
  description: "The terms for using MadeMinds: what you pay, what we build and host, your responsibilities as a seller, and how either side can end the service.",
  robots: PUBLIC_ROBOTS,
};

export default function TermsPage() {
  const { legalName, country } = SITE_INFO.company;
  return (
    <LegalPage
      title="Terms of service"
      updated="10 December 2026"
      current="/terms"
      intro={`These terms are an agreement between you and ${legalName} ("MadeMinds", "we", "us"), the company that runs MadeMinds. By creating an account, ordering a store or using the MadeMinds dashboard, you agree to them.`}
    >
      <h2>1. What MadeMinds provides</h2>
      <p>
        MadeMinds builds online stores for sellers and gives them a dashboard to run orders, inventory, couriers and payments.
        For the MadeMinds Store plan our team designs and sets up your store, uploads your catalogue and launches it, usually in{" "}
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
          <strong>MadeMinds Store:</strong> $50, paid once. There is no monthly fee for a standard store.
        </li>
        <li>
          <strong>Multi-Brand ERP:</strong> $49 a month billed monthly, or $39 a month billed yearly ($468 a year). It renews
          automatically until you cancel.
        </li>
        <li>
          <strong>No revenue share:</strong> we take no percentage of your sales. Payment processors and couriers you connect
          charge their own fees under their own terms, and those payments go to them directly.
        </li>
        <li>Prices are in US dollars unless shown otherwise. Taxes may be added where the law requires.</li>
      </ul>

      <h2>4. Refunds</h2>
      <p>
        Every $50 store comes with a {SITE_INFO.refundDays}-day full refund. The details are in our{" "}
        <Link href="/refund-policy">refund policy</Link>.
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
        <li>You can stop using MadeMinds at any time and ask us to export your data.</li>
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
