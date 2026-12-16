"use client";

// ヘッダーの常設ナビ（日本語版 Web）。広い画面（md 以上）では横に並べ、
// 狭い画面では HamburgerMenu にまとめる。項目と方針は primaryNavItems.ts を参照。
import Link from "next/link";
import { usePathname } from "next/navigation";

import HamburgerMenu from "@/components/navigation/HamburgerMenu";
import { PRIMARY_NAV_ITEMS, isPrimaryNavItemActive } from "@/components/navigation/primaryNavItems";
import { useLocale } from "@/lib/i18n/locale";

export function HeaderPrimaryNav() {
  const pathname = usePathname();
  const locale = useLocale();

  // 英語のページにはナビを出さない（承認範囲外）。
  if (locale !== "ja") return null;

  return (
    <>
      <ul aria-label="主なメニュー" className="hidden items-center gap-6 md:flex">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = isPrimaryNavItemActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "text-[13px] font-medium tracking-[0.04em] transition hover:text-[var(--kt-color-action-primary)]",
                  active ? "text-[var(--kt-color-action-primary)]" : "text-[var(--kt-color-text-secondary)]",
                ].join(" ")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      {/* 押せる大きさ（36px）は保ったまま、右の余白に少し重ねて幅を詰める */}
      <div className="order-last -mr-1.5 md:hidden">
        <HamburgerMenu />
      </div>
    </>
  );
}
