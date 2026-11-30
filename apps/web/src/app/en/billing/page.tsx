"use client";

import Link from "next/link";
import { useBilling } from "@/features/billing/hooks/useBilling";
import { useAuth } from "@/lib/auth/AuthProvider";
import { formatPassExpiryEn, formatRemainingEn } from "@/lib/billing/passes";
import { buildLoginHref } from "@/lib/nav/login";

// 英語の My Pass。英語で旅行パスを買った人が、あとから有効期限を確かめるための画面。
// プラン状況の API は「有効かどうか」と「有効期限」だけを返す。パスの種類や、月額かパスかは出さない
// （2026-11-30 決定：バックエンドは変えず、期限と残りの日数だけを伝える）。

const PRIMARY_BUTTON =
  "mt-4 inline-flex items-center justify-center rounded-md bg-[var(--kt-color-action-primary)] px-4 py-2 text-sm font-semibold text-[var(--kt-color-action-primary-text)]";

function Card({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 rounded-xl border bg-[var(--kt-color-surface-default)] p-4 shadow-sm">{children}</div>;
}

function Message({ children, tone = "secondary" }: { children: React.ReactNode; tone?: "secondary" | "error" }) {
  const color = tone === "error" ? "text-[var(--kt-color-status-error)]" : "text-[var(--kt-color-text-secondary)]";
  return <div className={`py-6 text-center text-sm ${color}`}>{children}</div>;
}

export default function EnMyPassPage() {
  const auth = useAuth();
  const billing = useBilling();

  let body: React.ReactNode;
  if (auth.loading || (auth.isLoggedIn && billing.loading)) {
    body = <Message>Loading…</Message>;
  } else if (!auth.isLoggedIn) {
    body = (
      <Card>
        <p className="text-sm text-[var(--kt-color-text-secondary)]">Log in to see your Travel Pass.</p>
        <Link href={buildLoginHref("/en/billing", { locale: "en" })} className={PRIMARY_BUTTON}>
          Log in
        </Link>
      </Card>
    );
  } else if (billing.error || !billing.status) {
    body = <Message tone="error">We could not load your pass. Please try again later.</Message>;
  } else if (billing.status.plan === "premium" && billing.status.is_active) {
    const expiry = formatPassExpiryEn(billing.status.current_period_end);
    const remaining = formatRemainingEn(billing.status.current_period_end);
    body = (
      <Card>
        <div className="text-lg font-semibold text-[var(--kt-color-text-primary)]">Premium active</div>
        {expiry ? <p className="mt-2 text-sm text-[var(--kt-color-text-secondary)]">Valid until {expiry}</p> : null}
        {remaining ? (
          <p className="mt-1 text-sm font-semibold text-[var(--kt-color-premium-accent)]">{remaining}</p>
        ) : null}
      </Card>
    );
  } else {
    body = (
      <Card>
        <div className="text-lg font-semibold text-[var(--kt-color-text-primary)]">No active pass</div>
        <p className="mt-2 text-sm text-[var(--kt-color-text-secondary)]">
          Get a Travel Pass to unlock Premium features during your trip.
        </p>
        <Link href="/en/billing/upgrade" className={PRIMARY_BUTTON}>
          See Travel Passes
        </Link>
      </Card>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">My Pass</h1>
      {body}
      <p className="mt-6 text-xs text-[var(--kt-color-text-muted)]">
        <Link href="/en/purchase-terms" className="underline underline-offset-2">
          Travel Pass Terms
        </Link>
      </p>
    </div>
  );
}
