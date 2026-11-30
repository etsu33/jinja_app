"use client";

// 旅行パス（1日・7日・14日、自動更新なし）の購入。
// 2026-11-30 の決定で、Web は表示言語で売る商品を分ける（日本語は月額、英語は旅行パス）。
// 日本語の購入画面からは外し、英語の購入画面（PR3）で使うためにここへ切り出した。
// 正本：ドライブ「KAMI MUSUBI インバウンド向け・旅行パスの方針」の「Web とモバイル」。

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { startBillingCheckout } from "@/lib/api/billing";
import { BILLING_PASSES, type BillingPassType } from "@/lib/billing/passes";
import {
  parseBillingFunnelSource,
  parseBillingFunnelStep,
  trackBillingEvent,
  type BillingFunnelSource,
  type BillingFunnelStep,
} from "@/lib/analytics/billing";
import { useAuth } from "@/lib/auth/AuthProvider";

import { buildLoginHref } from "@/lib/nav/login";

const UPGRADE_ENTRY_CONTEXT_STORAGE_KEY = "upgrade:entry-context";

type UpgradeEntryContext = {
  entryPoint: BillingFunnelSource | null;
  entryStep: BillingFunnelStep | null;
  entryCardId: string | null;
  entryHistoryTheme: string | null;
};

function saveUpgradeEntryContext(entryContext: UpgradeEntryContext) {
  try {
    window.sessionStorage.setItem(
      UPGRADE_ENTRY_CONTEXT_STORAGE_KEY,
      JSON.stringify(entryContext),
    );
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[billing attribution]", error);
    }
  }
}

type Props = {
  /** ログインへ送るときに戻ってくる先 */
  returnPath: string;
};

export function PassCheckoutSection({ returnPath }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useAuth();
  const [submittingPass, setSubmittingPass] = useState<BillingPassType | null>(null);
  const submitting = submittingPass !== null;
  const [error, setError] = useState<string | null>(null);
  const upgradeClickTrackedRef = useRef(false);
  const checkoutStartedTrackedRef = useRef(false);
  const source = parseBillingFunnelSource(searchParams.get("source"));
  const funnelStep = parseBillingFunnelStep(searchParams.get("funnelStep"));
  const cardId = searchParams.get("cardId");
  const historyTheme = searchParams.get("historyTheme");

  const startCheckout = async (passType: BillingPassType) => {
    if (auth.loading || submitting) return;

    const entryContext = {
      entryPoint: source,
      entryStep: funnelStep,
      entryCardId: cardId,
      entryHistoryTheme: historyTheme,
    };

    saveUpgradeEntryContext(entryContext);

    if (!upgradeClickTrackedRef.current) {
      upgradeClickTrackedRef.current = true;
      trackBillingEvent("upgrade_click", {
        passType,
        source,
        funnelStep,
        cardId,
        historyTheme,
      });
    }

    if (!auth.isLoggedIn) {
      const currentPath = `${returnPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
      router.push(buildLoginHref(currentPath));
      return;
    }

    try {
      setSubmittingPass(passType);
      setError(null);
      const session = await startBillingCheckout(passType);
      if (!checkoutStartedTrackedRef.current) {
        checkoutStartedTrackedRef.current = true;
        trackBillingEvent("checkout_started", {
          checkoutSessionId: session.session_id,
          passType,
          source,
          funnelStep,
          cardId,
          historyTheme,
        });
      }
      window.location.assign(session.checkout_url);
    } catch {
      setError("決済画面を開始できませんでした。時間をおいて再度お試しください。");
      setSubmittingPass(null);
    }
  };

  return (
    <>
      <section className="mt-4 rounded-2xl border bg-[var(--kt-color-surface-default)] p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-[var(--kt-color-text-primary)]">旅行パス</h2>
        <p className="mt-1 text-xs leading-5 text-[var(--kt-color-text-secondary)]">
          買い切りのパスです。自動更新はありません。期限が来ると、無料プランに戻ります。
          期限が残っているうちに買い足すと、残りの期限に日数が足されます。
        </p>
        <ul className="mt-3 space-y-2">
          {BILLING_PASSES.map((pass) => (
            <li key={pass.type}>
              <button
                type="button"
                onClick={() => void startCheckout(pass.type)}
                disabled={auth.loading || submitting}
                className="flex w-full items-center justify-between rounded-md bg-[var(--kt-color-surface-emphasis)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
              >
                <span>{pass.label}</span>
                <span>{submittingPass === pass.type ? "決済画面を準備中…" : pass.priceLabel}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] leading-5 text-[var(--kt-color-text-muted)]">
          お支払いはクレジットカードのみです。価格は米ドルです。
        </p>
      </section>

      {error ? (
        <section role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </section>
      ) : null}

    </>
  );
}
