"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useLocale, type Locale } from "@/lib/i18n/locale";
import { buildLoginHref } from "@/lib/nav/login";

// 英語のページ（/en の下）では英語で出す。
// 英語には日本語のマイページの代わりに My Pass（/en/billing：パスの有効期限）を出す（2026-11-30 決定）。
const HEADER: Record<Locale, { accountLabel: string; accountHref: string; logout: string; login: string }> = {
  ja: { accountLabel: "マイページ", accountHref: "/mypage?tab=profile", logout: "ログアウト", login: "ログイン" },
  en: { accountLabel: "My Pass", accountHref: "/en/billing", logout: "Log out", login: "Log in" },
};

export function HeaderAuthButtons() {
  const { isLoggedIn, loading, logout } = useAuth();

  const pathname = usePathname();
  const sp = useSearchParams();
  const locale = useLocale();
  const copy = HEADER[locale];

  const loginHref = useMemo(() => {
    const current = pathname + (sp?.toString() ? `?${sp.toString()}` : "");
    return buildLoginHref(current, { locale });
  }, [pathname, sp, locale]);

  return (
    <div className="flex items-center gap-1.5 md:gap-2">
      <Link
        href={copy.accountHref}
        // ナビゲーションは静かに保つ。goldは各ページの主アクションのために温存し、
        // 全ページ常設のヘッダーリンクがCTA階層の最上位を占めないようにする。
        className="rounded-md border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-2 py-2 text-xs md:px-3 font-medium text-[var(--kt-color-text-secondary)]"
      >
        {copy.accountLabel}
      </Link>

      {!loading && isLoggedIn && (
        <button
          type="button"
          onClick={async () => {
            await logout();
            // 英語のページからは英語の My Pass へ戻す（日本語のトップへ飛ばさない）
            window.location.href = locale === "en" ? "/en/billing" : "/";
          }}
          className="rounded-md border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-2 py-2 text-xs md:px-3 font-medium text-[var(--kt-color-text-secondary)]"
        >
          {copy.logout}
        </button>
      )}

      {!loading && !isLoggedIn && (
        <Link href={loginHref} className="rounded-md bg-[var(--kt-color-action-primary)] px-2 py-2 text-xs md:px-3 font-medium text-[var(--kt-color-action-primary-text)]">
          {copy.login}
        </Link>
      )}
    </div>
  );
}
