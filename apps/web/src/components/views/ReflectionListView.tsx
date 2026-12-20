"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import ReflectionCard from "@/features/mypage/components/ReflectionCard";
import type { ShrineReflection } from "@/lib/api/reflections";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buildLoginHref } from "@/lib/nav/login";

type Props = {
  reflections: ShrineReflection[];
  page: number;
  hasNext: boolean;
  fetchFailed: boolean;
};

const PANEL_CLASS =
  "rounded-2xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] p-6 text-sm text-[var(--kt-color-text-secondary)]";
const SECONDARY_CLASS =
  "inline-flex min-h-11 items-center rounded-full border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 text-sm text-[var(--kt-color-text-primary)] transition hover:bg-[var(--kt-color-background-subtle)]";

function pageHref(page: number): string {
  return page <= 1 ? "/mypage/reflections" : `/mypage/reflections?page=${page}`;
}

export default function ReflectionListView({ reflections, page, hasNext, fetchFailed }: Props) {
  const { loading, isLoggedIn } = useAuth();
  const router = useRouter();

  let content: ReactNode;
  if (loading) {
    content = (
      <p role="status" className="text-sm text-[var(--kt-color-text-muted)]">
        読み込み中…
      </p>
    );
  } else if (!isLoggedIn) {
    content = (
      <div className={PANEL_CLASS}>
        <p className="mb-3">ログインすると、これまでの振り返りを見返せます。</p>
        <Link
          href={buildLoginHref(pageHref(page))}
          className="inline-flex min-h-11 items-center rounded-full bg-[var(--kt-color-action-primary)] px-4 text-sm text-[var(--kt-color-action-primary-text)] transition hover:bg-[var(--kt-color-action-primary-hover)]"
        >
          ログインへ
        </Link>
      </div>
    );
  } else if (fetchFailed) {
    content = (
      <div className={PANEL_CLASS}>
        <p role="alert" className="mb-3 text-[var(--kt-color-status-error)]">
          振り返りを読み込めませんでした。
        </p>
        <button type="button" onClick={() => router.refresh()} className={SECONDARY_CLASS}>
          もう一度読み込む
        </button>
      </div>
    );
  } else if (reflections.length === 0) {
    content = <p className={PANEL_CLASS}>参拝後の振り返りが、ここに残ります。</p>;
  } else {
    content = (
      <ul className="space-y-3">
        {reflections.map((reflection) => (
          <li key={reflection.id}>
            <ReflectionCard reflection={reflection} />
          </li>
        ))}
      </ul>
    );
  }

  const showPager = !loading && isLoggedIn && (page > 1 || (!fetchFailed && hasNext));

  return (
    <main className="mx-auto max-w-3xl p-6 text-[var(--kt-color-text-primary)]">
      <h1 className="mb-4 text-xl font-semibold">振り返り</h1>
      {content}
      {showPager ? (
        <nav aria-label="振り返りのページ" className="mt-4 flex justify-between gap-3">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={SECONDARY_CLASS}>
              新しい記録
            </Link>
          ) : (
            <span />
          )}
          {!fetchFailed && hasNext ? (
            <Link href={pageHref(page + 1)} className={SECONDARY_CLASS}>
              以前の記録
            </Link>
          ) : null}
        </nav>
      ) : null}
    </main>
  );
}
