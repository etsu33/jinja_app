"use client";

// 狭い画面（md 未満）でヘッダーの常設ナビをまとめるメニュー。
// 項目は primaryNavItems.ts の1か所で定義し、広い画面の HeaderPrimaryNav と同じものを出す。
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PRIMARY_NAV_ITEMS, isPrimaryNavItemActive } from "./primaryNavItems";

export default function HamburgerMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="メニューを開く"
          className="rounded-md p-2 text-[var(--kt-color-text-secondary)] transition hover:text-[var(--kt-color-action-primary)]"
        >
          <Menu className="size-5" aria-hidden />
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        className="z-[110] w-72 border-l border-[var(--kt-color-border-default)] bg-[var(--kt-world-ground-deep)] p-6 text-[var(--kt-color-text-primary)]"
      >
        <SheetTitle className="text-sm font-medium tracking-[0.2em] text-[var(--kt-color-text-muted)]">MENU</SheetTitle>
        <nav aria-label="メニュー" className="mt-4 flex flex-col">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = isPrimaryNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={[
                  "border-b border-[var(--kt-color-border-default)] py-4 text-[15px]",
                  active ? "text-[var(--kt-color-action-primary)]" : "text-[var(--kt-color-text-primary)]",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
