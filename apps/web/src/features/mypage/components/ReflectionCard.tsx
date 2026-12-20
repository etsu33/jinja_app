import Link from "next/link";

import type { ShrineReflection } from "@/lib/api/reflections";
import { buildShrineHref } from "@/lib/nav/buildShrineHref";

type Props = {
  reflection: ShrineReflection;
  /** HUBのpreviewでは本文を3行までに抑える。 */
  preview?: boolean;
};

function formatDate(value: string | null | undefined): string {
  const date = new Date(value ?? "");
  if (!value || Number.isNaN(date.getTime())) return "日付未記録";
  return date.toLocaleDateString("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function formatMood(reflection: ShrineReflection): string {
  const before = reflection.mood_before?.trim();
  const after = reflection.mood_after?.trim();
  return [before ? `参拝前：${before}` : "", after ? `参拝後：${after}` : ""].filter(Boolean).join(" → ");
}

export default function ReflectionCard({ reflection, preview = false }: Props) {
  const mood = formatMood(reflection);

  return (
    <Link
      href={buildShrineHref(reflection.shrine)}
      className="block rounded-xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] p-4 transition hover:bg-[var(--kt-color-surface-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words text-sm font-semibold text-[var(--kt-color-text-primary)]">
          {reflection.shrine_name?.trim() || "神社名未設定"}
        </p>
        <p className="shrink-0 text-xs text-[var(--kt-color-text-muted)]">{formatDate(reflection.created_at)}</p>
      </div>
      <p
        className={`mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--kt-color-text-secondary)] ${preview ? "line-clamp-3" : ""}`}
      >
        {reflection.answer}
      </p>
      {mood ? <p className="mt-2 break-words text-xs text-[var(--kt-color-text-muted)]">{mood}</p> : null}
    </Link>
  );
}
