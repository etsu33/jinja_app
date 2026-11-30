// apps/web/src/app/billing/page.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { useBilling } from "@/features/billing/hooks/useBilling";
import { BillingRequestError, startBillingPortal } from "@/lib/api/billing";
import { formatPassExpiry } from "@/lib/billing/passes";

type PortalError = "no-web-subscription" | "failed";

// 月額プランの解約・支払い方法の変更は Stripe Customer Portal に任せる。
// Web で月額プランを申し込んでいない（App Store で申し込んだ・旅行パスだけ）ときは 409 が返る。
function ManagePlanButton() {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<PortalError | null>(null);

  const open = async () => {
    if (opening) return;
    try {
      setOpening(true);
      setError(null);
      const session = await startBillingPortal();
      window.location.assign(session.portal_url);
    } catch (e) {
      setError(e instanceof BillingRequestError && e.status === 409 ? "no-web-subscription" : "failed");
      setOpening(false);
    }
  };

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => void open()}
        disabled={opening}
        className="inline-flex items-center justify-center rounded-md border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-3 py-2 text-xs font-semibold text-[var(--kt-color-text-primary)]"
      >
        {opening ? "管理画面を準備中…" : "月額プランの解約・支払い方法の変更"}
      </button>
      {error === "no-web-subscription" ? (
        <p role="alert" className="mt-2 text-xs leading-5 text-[var(--kt-color-text-secondary)]">
          Webでの月額プランのお申し込みが見つかりません。App Storeでお申し込みの場合は、iPhoneの「設定」の「サブスクリプション」から解約できます。
        </p>
      ) : null}
      {error === "failed" ? (
        <p role="alert" className="mt-2 text-xs leading-5 text-[var(--kt-color-status-error)]">
          管理画面を開けませんでした。時間をおいて再度お試しください。
        </p>
      ) : null}
    </div>
  );
}

function Spinner() {
  return <div className="py-6 text-center text-sm text-[var(--kt-color-text-secondary)]">読み込み中…</div>;
}
function ErrorView({ message }: { message: string }) {
  return <div className="py-6 text-center text-sm text-[var(--kt-color-status-error)]">{message}</div>;
}

export default function BillingPage() {
  const billing = useBilling();

  if (billing.loading) return <Spinner />;
  if (billing.error) return <ErrorView message={billing.error} />;
  if (!billing.status) return <Spinner />;

  const { plan, is_active, current_period_end, cancel_at_period_end } = billing.status;
  const isPremiumActive = plan === "premium" && is_active;
  const expiryLabel = isPremiumActive ? formatPassExpiry(current_period_end) : null;

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-base font-semibold text-[var(--kt-color-text-primary)]">プレミアム</h1>
      <p className="mt-1 text-xs text-[var(--kt-color-text-secondary)]">現在のプラン状況を確認できます。</p>

      <div className="mt-4 rounded-xl border bg-[var(--kt-color-surface-default)] p-4 shadow-sm">
        <div className="text-xs text-[var(--kt-color-text-secondary)]">現在のプラン</div>
        <div className="mt-1 text-lg font-semibold text-[var(--kt-color-text-primary)]">{isPremiumActive ? "Premium（有効）" : "Free"}</div>
        {expiryLabel ? (
          <p className="mt-2 text-xs text-[var(--kt-color-text-secondary)]">
            {cancel_at_period_end
              ? `解約済みです。${expiryLabel}までご利用いただけます。`
              : `現在の期間の終わり：${expiryLabel}`}
          </p>
        ) : null}

        <div className="mt-4 flex gap-2">
          <Link
            href="/billing/upgrade"
            className="inline-flex items-center justify-center rounded-md bg-[var(--kt-color-action-primary)] px-3 py-2 text-xs font-semibold text-[var(--kt-color-action-primary-text)]"
          >
            Premiumについて見る
          </Link>

          <Link
            href="/concierge"
            className="inline-flex items-center justify-center rounded-md border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-3 py-2 text-xs font-semibold text-[var(--kt-color-text-primary)]"
          >
            コンシェルジュへ戻る
          </Link>
        </div>

        {isPremiumActive ? <ManagePlanButton /> : null}
      </div>

    </div>
  );
}
