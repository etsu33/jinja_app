import Link from "next/link";

import ReflectionCard from "@/features/mypage/components/ReflectionCard";
import { takeHubPreview } from "@/features/mypage/lib/hubPreview";
import type { ShrineReflection } from "@/lib/api/reflections";

type Props = {
  reflections: ShrineReflection[];
  fetchFailed: boolean;
};

export default function RecentReflectionsSection({ reflections, fetchFailed }: Props) {
  // Backend（GET /api/reflections/）の -created_at 順をそのまま使う。
  const visible = takeHubPreview(reflections);

  return (
    <section
      aria-labelledby="mypage-recent-reflections-title"
      className="rounded-2xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="mypage-recent-reflections-title"
          className="text-sm font-medium text-[var(--kt-color-text-secondary)]"
        >
          最近の振り返り
        </h2>
        {!fetchFailed && visible.length > 0 ? (
          <Link
            href="/mypage/reflections"
            aria-label="振り返りをすべて見る"
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-4 text-xs text-[var(--kt-color-text-secondary)] transition hover:bg-[var(--kt-color-background-subtle)] hover:text-[var(--kt-color-text-primary)]"
          >
            すべて見る
          </Link>
        ) : null}
      </header>

      {fetchFailed ? (
        <p role="alert" className="mt-3 text-sm text-[var(--kt-color-status-error)]">
          振り返りを読み込めませんでした。
        </p>
      ) : visible.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {visible.map((reflection) => (
            <li key={reflection.id}>
              <ReflectionCard reflection={reflection} preview />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] p-4 text-sm text-[var(--kt-color-text-secondary)]">
          参拝後の振り返りが、ここに残ります。
        </p>
      )}
    </section>
  );
}
