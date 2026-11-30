import Link from "next/link";

export default function EnBillingCancelPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">Checkout canceled</h1>
      <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
        You have not been charged. You can buy a pass whenever you are ready.
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <Link
          href="/en/billing/upgrade"
          className="inline-flex items-center justify-center rounded-md bg-[var(--kt-color-surface-emphasis)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          Back to the Travel Pass
        </Link>
        <Link
          href="/en/concierge"
          className="inline-flex items-center justify-center rounded-md border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          Back to find a shrine
        </Link>
      </div>
    </div>
  );
}
