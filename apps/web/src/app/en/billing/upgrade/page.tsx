"use client";

import { Suspense } from "react";
import { PassCheckoutSection } from "@/features/billing/components/PassCheckoutSection";

// 英語の購入画面。旅行パス（1日・7日・14日、自動更新なし）だけを売る（2026-11-30 決定）。
function EnBillingUpgradeContent() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <PassCheckoutSection returnPath="/en/billing/upgrade" />
    </div>
  );
}

export default function EnBillingUpgradePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-md px-4 py-6">
          <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">Loading…</p>
        </main>
      }
    >
      <EnBillingUpgradeContent />
    </Suspense>
  );
}
