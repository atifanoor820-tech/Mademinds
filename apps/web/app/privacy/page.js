import LegalPage, { ContactLines, LEGAL_UPDATED } from "../../components/legal/LegalPage";
import { PUBLIC_ROBOTS, SITE_INFO } from "../../lib/siteInfo";

export const metadata = {
  title: "Privacy policy",
  description: "What personal data MadeMinds collects, why, who it is shared with, how long it is kept, and how to see or delete yours.",
  robots: PUBLIC_ROBOTS,
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated={LEGAL_UPDATED}
      current="/privacy"
      intro={`This policy explains what personal data ${SITE_INFO.brand} ("we") collects when you visit our website, order a store or use the MadeMinds dashboard, and what we do with it.`}
    >
      <h2>1. What we collect</h2>
      <ul>
        <li>
          <strong>Details you give us:</strong> your name, email, phone or WhatsApp number, business name and the store brief,
          products and photos you send.
        </li>
        <li>
          <strong>Account and billing details:</strong> sign-in details, two-factor settings, team members you invite, and
          payment records. Card details are handled by our payment provider; we don&apos;t store full card numbers.
        </li>
        <li>
          <strong>Usage data:</strong> pages visited, device and browser type, and error logs, used to keep the service working
          and secure.
        </li>
        <li>
          <strong>Chat on our own pages:</strong> the chat box on mademinds.site is run by Orbat AI. It receives your messages, any
          name or email you give it, the pages you open here, and your browser, language and time zone.
        </li>
        {process.env.NEXT_PUBLIC_CLARITY_ID ? (
          <li>
            <strong>How our own pages are used:</strong> clicks, scrolling and page recordings on mademinds.site, collected with
            Microsoft Clarity to improve the site. Text typed into forms is masked. Stores built on MadeMinds are not recorded.
          </li>
        ) : null}
        <li>
          <strong>Your preferences:</strong> your chosen language and light/dark mode are saved in your browser. If you pick a
          country for prices, a cookie remembers it for one year. It is not used to track you.
        </li>
      </ul>

      <h2>2. Your customers&apos; data</h2>
      <p>
        When you run a store on MadeMinds, the orders, addresses and contact details of your buyers belong to you. We process
        them only on your behalf, to run your store, send order messages and book couriers. Each store&apos;s data is kept
        separate from other stores and can be exported by you at any time.
      </p>

      <h2>3. Why we use it</h2>
      <ul>
        <li>To build, host and support your store and account.</li>
        <li>To take payments, send receipts and handle refunds.</li>
        <li>To reply when you contact us by email or WhatsApp.</li>
        <li>To keep MadeMinds secure, prevent fraud and fix problems.</li>
        <li>To send you service updates. Marketing emails only with your consent, and you can unsubscribe at any time.</li>
      </ul>

      <h2>4. Who we share it with</h2>
      <p>We never sell personal data. We share it only with services that help us run MadeMinds, and only as much as they need:</p>
      <ul>
        <li>Hosting and database providers that store the service.</li>
        <li>Payment processors and couriers you choose to connect to your store.</li>
        <li>Email and WhatsApp messaging providers used to send messages.</li>
        <li>Authorities, when the law requires it.</li>
      </ul>
      <p>Some of these providers are outside your country; we use them only with appropriate safeguards.</p>

      <h2>5. How long we keep it</h2>
      <p>
        We keep your data while your account is active. After you close it we delete or anonymise it within 90 days, except
        records we must keep longer by law, such as invoices.
      </p>

      <h2>6. Security</h2>
      <p>
        Data is sent over HTTPS, stores are isolated from each other, and dashboard sign-in supports two-factor
        authentication. No system is perfectly secure, but we work to protect your data and will tell you promptly if a breach
        affects you.
      </p>

      <h2>7. Your rights</h2>
      <p>
        You can ask to see, correct, export or delete your personal data, or object to how we use it. Contact us below and we
        will reply within 30 days. If you are a buyer from a MadeMinds store, please contact that store first, as it controls
        your order data.
      </p>

      <h2>8. Children</h2>
      <p>MadeMinds is for businesses and is not meant for anyone under 18.</p>

      <h2>9. Changes</h2>
      <p>If we change this policy we&apos;ll update the date at the top and, for important changes, let you know by email.</p>

      <h2>10. Contact</h2>
      <ContactLines />
    </LegalPage>
  );
}
