"use client";

import Link from "next/link";
import { Suspense } from "react";

// 「今できること」だけを書く。将来予定・拡張予定はここに入れない。
const PREMIUM_VALUES = [
  "何度でも相談できる",
  "なぜ今、この神社なのかを深く知る",
  "前回からの自分の変化を振り返る",
] as const;

function BillingUpgradeContent() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <section className="space-y-2">
        <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">KAMI MUSUBI Premium</h1>
        <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
          一度の答えではなく、変化を重ねていくために。
        </p>
      </section>

      <section className="mt-6 rounded-2xl border bg-[var(--kt-color-surface-default)] p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-[var(--kt-color-text-primary)]">Premiumでできること</h2>
        <ul className="mt-3 space-y-3 text-sm text-[var(--kt-color-text-secondary)]">
          {PREMIUM_VALUES.map((value) => (
            <li key={value} className="flex gap-2">
              <span aria-hidden="true" className="mt-[2px] text-[var(--kt-color-premium-accent)]">
                ●
              </span>
              <span>{value}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 2026-11-30 の決定：日本語の画面では月額（780円）だけを売る。月額の購入（PR2）ができるまでは、
          旅行パスの購入を外して、準備中の案内だけを出す。旅行パスは英語の画面で売る。 */}
      <section className="mt-4 rounded-2xl border bg-[var(--kt-color-surface-default)] p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-[var(--kt-color-text-primary)]">お申し込みについて</h2>
        <p className="mt-1 text-xs leading-5 text-[var(--kt-color-text-secondary)]">
          現在、Premiumの新しいお申し込みを準備しています。準備が整うまで、新規のお申し込みはお休みしています。
        </p>
      </section>

      <div className="mt-6 flex flex-col gap-2">
        {/* Legal導線はCTAより必ず弱く見せる（面を持たせず、文字も一段落とす）。
            サイト全体の正本は RootLayout の LegalFooter で、ここは購入直前に
            条件を確認できるようにするための最小の再掲に留める。 */}
        <p className="text-[11px] leading-5 text-[var(--kt-color-text-muted)]">
          ご購入の前に
          <Link href="/terms" className="mx-1 underline underline-offset-2 hover:text-[var(--kt-color-text-secondary)]">
            利用規約
          </Link>
          、
          <Link href="/privacy" className="mx-1 underline underline-offset-2 hover:text-[var(--kt-color-text-secondary)]">
            プライバシーポリシー
          </Link>
          と
          <Link href="/tokushoho" className="mx-1 underline underline-offset-2 hover:text-[var(--kt-color-text-secondary)]">
            特定商取引法に基づく表記
          </Link>
          をご確認ください。
        </p>
        <Link
          href="/billing"
          className="inline-flex items-center justify-center rounded-md border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 py-3 text-sm font-semibold text-[var(--kt-color-text-primary)]"
        >
          プラン状況を確認する
        </Link>
      </div>
    </div>
  );
}

export default function BillingUpgradePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-md px-4 py-6">
          <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">購入画面を準備しています...</p>
        </main>
      }
    >
      <BillingUpgradeContent />
    </Suspense>
  );
}
