"use client";

// 国内向けの月額プラン（780円、自動更新）の申し込み。2026-11-30 決定。
// 正本：ドライブ「KAMI MUSUBI インバウンド向け・旅行パスの方針」の「Web とモバイル」。
// 日本語の購入画面（/billing/upgrade）で使う。旅行パスは英語の画面で売る（PassCheckoutSection）。

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { BillingRequestError, startMonthlyCheckout } from "@/lib/api/billing";
import { MONTHLY_PLAN } from "@/lib/billing/monthly";
import {
  parseBillingFunnelSource,
  parseBillingFunnelStep,
  trackBillingEvent,
} from "@/lib/analytics/billing";
import { useAuth } from "@/lib/auth/AuthProvider";
import { saveUpgradeEntryContext } from "@/lib/billing/upgradeEntryContext";
import { buildLoginHref } from "@/lib/nav/login";

type Props = {
  /** ログインへ送るときに戻ってくる先 */
  returnPath: string;
};

type CheckoutError = "already-subscribed" | "failed";

export function MonthlyCheckoutSection({ returnPath }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<CheckoutError | null>(null);
  const upgradeClickTrackedRef = useRef(false);
  const checkoutStartedTrackedRef = useRef(false);
  const source = parseBillingFunnelSource(searchParams.get("source"));
  const funnelStep = parseBillingFunnelStep(searchParams.get("funnelStep"));
  const cardId = searchParams.get("cardId");
  const historyTheme = searchParams.get("historyTheme");

  const startCheckout = async () => {
    if (auth.loading || submitting) return;

    saveUpgradeEntryContext({
      entryPoint: source,
      entryStep: funnelStep,
      entryCardId: cardId,
      entryHistoryTheme: historyTheme,
    });

    if (!upgradeClickTrackedRef.current) {
      upgradeClickTrackedRef.current = true;
      trackBillingEvent("upgrade_click", { plan: "monthly", source, funnelStep, cardId, historyTheme });
    }

    if (!auth.isLoggedIn) {
      const currentPath = `${returnPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
      router.push(buildLoginHref(currentPath));
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const session = await startMonthlyCheckout();
      if (!checkoutStartedTrackedRef.current) {
        checkoutStartedTrackedRef.current = true;
        trackBillingEvent("checkout_started", {
          checkoutSessionId: session.session_id,
          plan: "monthly",
          source,
          funnelStep,
          cardId,
          historyTheme,
        });
      }
      window.location.assign(session.checkout_url);
    } catch (e) {
      setError(e instanceof BillingRequestError && e.status === 409 ? "already-subscribed" : "failed");
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="mt-4 rounded-2xl border bg-[var(--kt-color-surface-default)] p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-[var(--kt-color-text-primary)]">{MONTHLY_PLAN.label}</h2>
        <p className="mt-1 text-xs leading-5 text-[var(--kt-color-text-secondary)]">
          お申し込みの日から1か月ごとに自動で更新され、同じ料金をお支払いいただきます。
          いつでも「プラン状況」から解約でき、解約しても契約期間の終わりまでご利用いただけます。
        </p>
        <button
          type="button"
          onClick={() => void startCheckout()}
          disabled={auth.loading || submitting}
          className="mt-3 flex w-full items-center justify-between rounded-md bg-[var(--kt-color-surface-emphasis)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          <span>{MONTHLY_PLAN.label}</span>
          <span>{submitting ? "決済画面を準備中…" : `${MONTHLY_PLAN.priceLabel} / 月`}</span>
        </button>
        <p className="mt-2 text-[11px] leading-5 text-[var(--kt-color-text-muted)]">
          お支払いはクレジットカードのみです。表示価格がお支払いの総額です。
        </p>
      </section>

      {error === "already-subscribed" ? (
        <section role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          すでに月額プランをご利用中です。
          <Link href="/billing" className="mx-1 underline underline-offset-2">
            プラン状況
          </Link>
          をご確認ください。
        </section>
      ) : null}
      {error === "failed" ? (
        <section role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          決済画面を開始できませんでした。時間をおいて再度お試しください。
        </section>
      ) : null}
    </>
  );
}
