"use client";
import Link from "next/link";

import { useLocale, type Locale } from "@/lib/i18n/locale";

// ロゴは「今いる言語の入口」に戻す。英語のページ（/en の下）では英語の相談ページへ（2026-11-30 決定）。
// 英語のトップページ（/en）はまだ無い。作ったときは、ここの飛び先を見直す。
const HOME_HREF: Record<Locale, string> = {
  ja: "/",
  en: "/en/concierge",
};

export default function HomeLogoLink() {
  return (
    // 狭い画面でも1行に保つ（縮ませず、折り返さない）。
    <Link href={HOME_HREF[useLocale()]} className="shrink-0 whitespace-nowrap text-base font-bold">
      KAMI MUSUBI
    </Link>
  );
}
