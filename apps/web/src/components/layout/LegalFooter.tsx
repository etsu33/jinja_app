"use client";

// apps/web/src/components/layout/LegalFooter.tsx
//
// 全ページ共通のLegal導線。RootLayoutに一度だけ置く。
//
// 責務の分離:
//   - Home専用の HomeContactFooter とは別物。あちらは Home本文の締めくくり、
//     こちらはサイト全体の規約・ポリシーへの到達保証。
//   - 各ページが個別に巨大なLegalリンクブロックを持たないための正本。
//
// 従属性の担保:
//   - スティッキーにしない（main の内容の後ろに一度だけ現れる）
//   - 文字サイズと彩度を落とし、面も持たせない。CTAより必ず弱く見せる
// 色は既存の Semantic Token のみを使い、新規Tokenは追加しない
// （中立色は KAMI MUSUBI Worldview Token を経由して解決される）。

import Link from "next/link";

import { CONTACT_MAILTO_HREF } from "@/lib/contact";
import { useLocale, type Locale } from "@/lib/i18n/locale";

const LINK_CLASS =
  "text-[var(--kt-color-text-secondary)] underline-offset-4 transition hover:text-[var(--kt-color-text-primary)] hover:underline";

type FooterLink = { href: string; label: string; mailto?: boolean };

// 英語のページ（/en の下）では英語で出す。規約・プライバシー・特商法は日本語版しかないため (Japanese) と書く。
const FOOTER: Record<Locale, { ariaLabel: string; links: FooterLink[] }> = {
  ja: {
    ariaLabel: "規約とポリシー",
    links: [
      { href: "/terms", label: "利用規約" },
      { href: "/privacy", label: "プライバシーポリシー" },
      { href: "/tokushoho", label: "特定商取引法に基づく表記" },
      { href: CONTACT_MAILTO_HREF, label: "お問い合わせ", mailto: true },
    ],
  },
  en: {
    ariaLabel: "Terms and policies",
    links: [
      { href: "/en/purchase-terms", label: "Travel Pass Terms" },
      { href: "/terms", label: "Terms of Service (Japanese)" },
      { href: "/privacy", label: "Privacy Policy (Japanese)" },
      { href: "/tokushoho", label: "Legal Disclosure (Japanese)" },
      { href: CONTACT_MAILTO_HREF, label: "Contact", mailto: true },
    ],
  },
};

export function LegalFooter() {
  const { ariaLabel, links } = FOOTER[useLocale()];

  return (
    <footer
      aria-label={ariaLabel}
      className="mt-12 border-t border-[var(--kt-color-border-default)] bg-[var(--kt-world-ground-deep)] px-4 py-6"
    >
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {links.map((link) =>
          link.mailto ? (
            <a key={link.label} href={link.href} className={LINK_CLASS}>
              {link.label}
            </a>
          ) : (
            <Link key={link.label} href={link.href} className={LINK_CLASS}>
              {link.label}
            </Link>
          ),
        )}
      </nav>
    </footer>
  );
}

export default LegalFooter;
