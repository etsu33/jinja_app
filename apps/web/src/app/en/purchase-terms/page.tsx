// apps/web/src/app/en/purchase-terms/page.tsx
//
// 旅行パスの条件の英語の要約（限定公開）。文はえつこさんの確定版（2026-11-30）。
// 正本は日本語の利用規約・プライバシーポリシー・特定商取引法に基づく表記で、食い違うときは日本語が優先する。
// 値段・期間は lib/billing/passes.ts と日本語の利用規約 5-2 と一致させる。
// 色は既存の Semantic Token のみを使い、新規Tokenは追加しない。

import type { Metadata } from "next";
import Link from "next/link";

import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Travel Pass — Key Terms | KAMI MUSUBI",
  description: "Key terms for the KAMI MUSUBI Travel Pass: pricing, validity, payment, refunds, and your data.",
  robots: { index: false, follow: false },
};

const PASSES = [
  { name: "1-Day Pass", price: "US$2.99", period: "24 hours" },
  { name: "7-Day Pass", price: "US$7.99", period: "168 hours" },
  { name: "14-Day Pass", price: "US$11.99", period: "336 hours" },
] as const;

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-20">
      <h2 className="text-sm font-semibold text-[var(--kt-color-text-primary)]">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">{children}</div>
    </section>
  );
}

const linkClass = "underline underline-offset-2";

export default function EnPurchaseTermsPage() {
  return (
    <article lang="en" className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">KAMI MUSUBI Travel Pass — Key Terms</h1>
      <p className="mt-3 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
        Enjoy Premium access during your stay in Japan with a one-time purchase. Choose the pass that best fits your
        travel plans.
      </p>

      <Section title="About the Travel Pass">
        <ul className="list-disc space-y-1 pl-5">
          <li>The Travel Pass unlocks all Premium features for a fixed period.</li>
          <li>No subscription. No automatic renewal. No recurring charges.</li>
          <li>Your Premium access expires automatically at the end of your pass period.</li>
        </ul>
      </Section>

      <Section title="Pricing and Validity (Web)">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--kt-color-border-default)] text-[var(--kt-color-text-primary)]">
              <th scope="col" className="py-2 font-semibold">Travel Pass</th>
              <th scope="col" className="py-2 text-right font-semibold">Price</th>
              <th scope="col" className="py-2 pl-4 font-semibold">Access Period</th>
            </tr>
          </thead>
          <tbody>
            {PASSES.map((pass) => (
              <tr key={pass.name} className="border-b border-[var(--kt-color-border-default)]">
                <td className="py-2">{pass.name}</td>
                <td className="py-2 text-right">{pass.price}</td>
                <td className="py-2 pl-4">{pass.period}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your pass becomes active once your payment is successfully completed.</li>
          <li>
            The displayed price includes all applicable charges from KAMI MUSUBI. Your card issuer may apply currency
            conversion or foreign transaction fees.
          </li>
          <li>
            If you purchase another Travel Pass while your current pass is active, the additional access period will be
            added to your remaining time.
          </li>
          <li>For App Store purchases, the applicable price is the price displayed in the App Store.</li>
        </ul>
      </Section>

      <Section title="Payment">
        <p>
          Web payments are processed securely by Stripe using a credit card. KAMI MUSUBI does not store your full card
          number.
        </p>
        <p>Purchases made through the App Store are subject to Apple&apos;s applicable payment and purchase terms.</p>
      </Section>

      <Section id="refund" title="Refund Policy">
        <p>Travel Pass purchases are generally non-refundable, except where required by applicable law.</p>
        <p>
          If you are charged twice for the same purchase, or if you are unable to access your purchased pass due to a
          technical issue on our side, please contact us for assistance and a refund.
        </p>
        <p>If a pass is refunded, the access period granted by that purchase will be adjusted accordingly.</p>
        <p>Refund requests for App Store purchases are handled by Apple in accordance with its refund policies.</p>
      </Section>

      <Section id="privacy" title="Your Data and Privacy">
        <p>
          To manage your purchase and Premium access, we retain relevant transaction information, including your
          payment identifier, pass type, purchase amount, Stripe customer ID for web purchases, and Premium expiration
          date.
        </p>
        <p>
          Deleting your account will end your Premium access, even if time remains on your pass. Your pass purchase
          records (pass type, amount, payment identifier, and expiry) are deleted together with your account. Information
          held by Stripe is handled in accordance with Stripe&apos;s privacy policy and other terms.
        </p>
        <p>
          For more information, please refer to our{" "}
          <Link href="/privacy" className={linkClass}>
            Privacy Policy
          </Link>
          .
        </p>
      </Section>

      <Section title="About Shrine Recommendations">
        <p>
          KAMI MUSUBI provides shrine recommendations and cultural information to support your exploration of Japan.
        </p>
        <p>
          Our recommendations are for informational purposes only. We do not guarantee spiritual benefits, the
          fulfillment of wishes, or any particular outcome from visiting a shrine.
        </p>
      </Section>

      <Section title="Contact and Legal Information">
        <p>For questions about your purchase or Travel Pass, please contact:</p>
        <p>
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
            {CONTACT_EMAIL}
          </a>
        </p>
        <p>Related documents:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <Link href="/terms" className={linkClass}>
              Terms of Service (Japanese)
            </Link>
          </li>
          <li>
            <Link href="/privacy" className={linkClass}>
              Privacy Policy (Japanese)
            </Link>
          </li>
          <li>
            <Link href="/tokushoho" className={linkClass}>
              Legal Disclosure under the Specified Commercial Transactions Act (Japanese)
            </Link>
          </li>
        </ul>
        <p>
          This English summary is provided for your convenience. The Japanese versions of our legal documents are the
          official versions and prevail in the event of any inconsistency, to the extent permitted by applicable law.
        </p>
        <p>Nothing in this summary limits your rights under applicable consumer protection laws.</p>
      </Section>
    </article>
  );
}
