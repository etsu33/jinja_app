"use client";

// 旅行パス（1日・7日・14日、自動更新なし）の購入。英語の購入画面（/en/billing/upgrade）で使う。
// 2026-11-30 の決定で、Web は表示言語で売る商品を分ける（日本語は月額、英語は旅行パス）。
// 正本：ドライブ「KAMI MUSUBI インバウンド向け・旅行パスの方針」の「Web とモバイル」。
// 決済のあとの戻り先は英語の画面（/en/billing/success・cancel）。

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { startBillingCheckout } from "@/lib/api/billing";
import { BILLING_PASSES, type BillingPassType } from "@/lib/billing/passes";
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
      router.push(buildLoginHref(currentPath, { locale: "en" }));
      return;
    }

    try {
      setSubmittingPass(passType);
      setError(null);
      const session = await startBillingCheckout(passType, { locale: "en" });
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
      setError("We could not open the checkout. Please try again in a moment.");
      setSubmittingPass(null);
    }
  };

  return (
    <>
      {/* デザイン：えつこさんのイメージ（2026-11-30）。藍色の面に、値段だけ落ち着いた金色。 */}
      <section className="rounded-2xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] p-5 shadow-sm">
        <p className="text-center text-[11px] tracking-wide text-[var(--kt-color-premium-accent)]">KAMI MUSUBI</p>
        <h1 className="mt-2 text-center text-xl font-semibold text-[var(--kt-color-text-primary)]">Travel Pass</h1>
        <p className="mt-2 text-center text-sm text-[var(--kt-color-text-secondary)]">Discover Japan at your own pace.</p>
        <p className="mt-2 text-center text-xs text-[var(--kt-color-premium-accent)]">
          <span aria-hidden="true">✓ </span>One-time payment. No subscription.
        </p>

        <ul className="mt-5 space-y-3">
          {BILLING_PASSES.map((pass) => (
            <li key={pass.type}>
              <button
                type="button"
                onClick={() => void startCheckout(pass.type)}
                disabled={auth.loading || submitting}
                className="flex w-full items-start justify-between rounded-xl border border-[var(--kt-color-premium-accent)]/40 bg-[var(--kt-color-surface-emphasis)] px-4 py-3 text-left"
              >
                <span>
                  <span className="block text-sm font-semibold text-[var(--kt-color-text-primary)]">{pass.labelEn}</span>
                  <span className="mt-1 block text-xs text-[var(--kt-color-text-secondary)]">{pass.accessEn}</span>
                </span>
                <span className="text-base font-semibold text-[var(--kt-color-premium-accent)]">
                  {submittingPass === pass.type ? "Opening checkout…" : pass.priceLabel}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <ul className="mt-5 space-y-2 border-t border-[var(--kt-color-border-default)] pt-4 text-sm text-[var(--kt-color-text-secondary)]">
          {["Full access to Premium features", "No automatic renewal", "Access starts after successful payment"].map((item) => (
            <li key={item} className="flex gap-2">
              <span aria-hidden="true" className="text-[var(--kt-color-premium-accent)]">
                ✓
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {/* Legal導線はCTAより必ず弱く見せる（面を持たせず、文字も一段落とす）。 */}
        <p className="mt-4 text-center text-[11px] leading-5 text-[var(--kt-color-text-muted)]">
          Prices in USD. Credit card only. Purchases are generally non-refundable, subject to applicable law.
        </p>
        <p className="mt-1 text-center text-[11px] leading-5 text-[var(--kt-color-text-muted)]">
          <Link href="/en/purchase-terms" className="underline underline-offset-2 hover:text-[var(--kt-color-text-secondary)]">
            Travel Pass Terms
          </Link>
          {" · "}
          <Link href="/en/purchase-terms#refund" className="underline underline-offset-2 hover:text-[var(--kt-color-text-secondary)]">
            Refund Policy
          </Link>
          {" · "}
          <Link href="/en/purchase-terms#privacy" className="underline underline-offset-2 hover:text-[var(--kt-color-text-secondary)]">
            Privacy
          </Link>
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
