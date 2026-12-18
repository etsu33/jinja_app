// apps/web/src/features/home/components/HomeActionCard.tsx
//
// Home の入口カード。アイコン・題名・一行の補足だけを持つ最小のカードで、
// 装飾要素は足さない（世界観は余白と明度差で表す）。
//
// variant（Visual Direction v1・B3、2026-12-15）:
//   - featured: 看板の機能（コンパス）。幅いっぱいで、金のアイコンと「開く」の一行を持つ。
//   - default : 神社を探す入口（地図・一覧）。2カラムの等価なカード。
//   - compact : 優先度を下げた入口（ランキング）。機能と行き先は変えず、1行の控えめな表示にする。
"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight, type LucideIcon } from "lucide-react";

type HomeActionCardProps = {
  href: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  onClick?: () => void;
  variant?: "default" | "featured" | "compact";
  /** featured のときだけ使う、題名の上の小さな英字ラベル */
  eyebrow?: string;
  /** featured のときだけ使う、カード下の行き先の一行 */
  actionLabel?: string;
};

export function HomeActionCard({
  href,
  icon: Icon,
  title,
  subtitle,
  onClick,
  variant = "default",
  eyebrow,
  actionLabel,
}: HomeActionCardProps) {
  if (variant === "featured") {
    return (
      <Link
        href={href}
        onClick={onClick}
        className="flex items-center gap-5 rounded-[1.5rem] border border-[color-mix(in_oklab,var(--kt-color-action-primary)_45%,var(--home-border))] bg-[var(--home-surface)] p-5 transition hover:border-[var(--kt-color-action-primary)] hover:bg-[var(--home-surface-elevated)]"
      >
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full border border-[color-mix(in_oklab,var(--kt-color-action-primary)_55%,transparent)]">
          <Icon className="size-8 text-[var(--kt-color-action-primary)]" strokeWidth={1.25} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          {eyebrow ? (
            <span className="block text-[9px] font-medium tracking-[0.3em] text-[var(--kt-color-action-primary)]">{eyebrow}</span>
          ) : null}
          <span
            className="mt-1.5 block text-[17px] font-semibold leading-snug text-[var(--home-text-primary)]"
            style={{ fontFamily: "var(--home-font-display)" }}
          >
            {title}
          </span>
          <span className="mt-1 block text-[12px] leading-5 text-[var(--home-text-secondary)]">{subtitle}</span>
          {actionLabel ? (
            <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--kt-color-action-primary)]">
              {actionLabel}
              <ArrowRight className="size-3.5" aria-hidden />
            </span>
          ) : null}
        </span>
      </Link>
    );
  }

  if (variant === "compact") {
    return (
      <Link
        href={href}
        onClick={onClick}
        className="flex items-center gap-3 rounded-xl border border-[var(--home-border)] px-4 py-3 transition hover:border-[var(--home-border-strong)] hover:bg-[var(--home-surface)]"
      >
        <Icon className="size-4 shrink-0 text-[var(--home-text-muted)]" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-medium text-[var(--home-text-secondary)]">{title}</span>
          <span className="block text-[11px] leading-5 text-[var(--home-text-muted)]">{subtitle}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-[var(--home-text-muted)]" aria-hidden />
      </Link>
    );
  }

  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-[var(--home-border)] bg-[var(--home-surface)] p-4 transition hover:border-[var(--home-border-strong)] hover:bg-[var(--home-surface-elevated)]"
    >
      <Icon className="size-[18px] text-[var(--home-text-secondary)]" aria-hidden />
      <div className="mt-4">
        <p className="text-[13px] font-medium text-[var(--home-text-primary)]">{title}</p>
        <p className="mt-1 text-[11px] leading-5 text-[var(--home-text-secondary)]">{subtitle}</p>
      </div>
    </Link>
  );
}
