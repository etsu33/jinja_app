"use client";

import { Suspense, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useBilling } from "@/features/billing/hooks/useBilling";
import { trackBillingEvent } from "@/lib/analytics/billing";
import { formatPassExpiryEn } from "@/lib/billing/passes";
import { readUpgradeEntryContext, toBillingAnalyticsAttribution } from "@/lib/billing/upgradeEntryContext";

// 英語の購入画面（/en/billing/upgrade）から決済したあとの完了画面。
// 分析のイベントは日本語の完了画面（app/billing/success/page.tsx）と同じ。
function EnBillingSuccessContent() {
  const searchParams = useSearchParams();
  const billing = useBilling();
  const sessionId = searchParams.get("checkout_session_id") ?? searchParams.get("session_id");
  const isPremiumActive = billing.status?.plan === "premium" && billing.status.is_active === true;
  const expiryLabel = isPremiumActive ? formatPassExpiryEn(billing.status?.current_period_end) : null;
  const checkoutSuccessTrackedRef = useRef(false);
  const premiumActiveTrackedRef = useRef(false);

  useEffect(() => {
    if (checkoutSuccessTrackedRef.current) return;
    checkoutSuccessTrackedRef.current = true;
    trackBillingEvent("checkout_success", {
      checkoutSessionId: sessionId,
      ...toBillingAnalyticsAttribution(readUpgradeEntryContext()),
    });
  }, [sessionId]);

  useEffect(() => {
    if (!isPremiumActive || premiumActiveTrackedRef.current) return;
    premiumActiveTrackedRef.current = true;
    trackBillingEvent("premium_active", {
      checkoutSessionId: sessionId,
      ...toBillingAnalyticsAttribution(readUpgradeEntryContext()),
    });
  }, [isPremiumActive, sessionId]);

  if (!sessionId) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-6">
        <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">We could not find your checkout</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">Please start your purchase again.</p>
        <Link
          href="/en/billing/upgrade"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-[var(--kt-color-surface-emphasis)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          Back to the Travel Pass
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">
        {isPremiumActive ? "Your pass is active" : "Confirming your payment"}
      </h1>

      {billing.loading ? (
        <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">Checking your plan…</p>
      ) : isPremiumActive ? (
        <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
          {expiryLabel ? `Valid until ${expiryLabel}` : "Your plan has been updated."}
        </p>
      ) : (
        <div className="mt-4 rounded-xl border border-[var(--kt-color-notice-border)] bg-[var(--kt-color-notice-bg)] p-4 text-sm leading-6 text-[var(--kt-color-notice-text)]">
          Your payment is being confirmed. Please wait a moment and check again.
        </div>
      )}

      {billing.error ? (
        <p className="mt-3 text-sm text-red-600">We could not check your plan. Please try again.</p>
      ) : null}

      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void billing.refresh()}
          className="inline-flex items-center justify-center rounded-md bg-[var(--kt-color-surface-emphasis)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          Check again
        </button>
        <Link
          href={isPremiumActive ? "/en/concierge" : "/en/billing/upgrade"}
          className="inline-flex items-center justify-center rounded-md border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          {isPremiumActive ? "Find a shrine" : "Back to the Travel Pass"}
        </Link>
      </div>
    </div>
  );
}

export default function EnBillingSuccessPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-md px-4 py-6">
          <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">Checking your plan…</p>
        </main>
      }
    >
      <EnBillingSuccessContent />
    </Suspense>
  );
}
