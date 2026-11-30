"use client";

import { usePathname } from "next/navigation";

// 画面の言語。2026-11-30 の決定：英語のページは /en の下に置き、
// 全ページ共通の部品（ヘッダー・フッター）はアドレスで言語を切り替える。
// ページごとに置く部品（LoginForm など）は、フックではなくページから locale を渡す。
export type Locale = "ja" | "en";

export function localeFromPathname(pathname: string | null | undefined): Locale {
  if (!pathname) return "ja";
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "ja";
}

/** 今のページの言語。アドレスが /en で始まれば "en"、それ以外は "ja"。 */
export function useLocale(): Locale {
  return localeFromPathname(usePathname());
}
