"use client";

import Link from "next/link";

import NearbyShrineCardListClient from "@/features/map/components/NearbyShrineCardListClient";

type NearbySectionProps = {
  showNearbyList?: boolean;
};

export function NearbySection({ showNearbyList = false }: NearbySectionProps) {
  return (
    <section className="rounded-3xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] p-4 sm:p-5">
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-[0.2em] text-[var(--kt-color-text-muted)]">NEARBY</p>
        <h2 className="text-sm font-medium text-[var(--kt-color-text-primary)]">近くで探す</h2>
        <p className="text-xs leading-6 text-[var(--kt-color-text-secondary)]">
          今いる場所から行きやすい神社を確認できます。
        </p>
      </div>

      <div className="mt-4">
        {showNearbyList ? (
          <NearbyShrineCardListClient />
        ) : (
          <Link
            href="/map"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--kt-color-border-strong)] px-5 text-sm font-medium text-[var(--kt-color-text-primary)] transition hover:bg-[var(--kt-color-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
          >
            近くの神社を見る
          </Link>
        )}
      </div>
    </section>
  );
}
