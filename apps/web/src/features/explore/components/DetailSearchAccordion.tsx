"use client";

import { type FormEvent, useId } from "react";

import type { GoriyakuTag } from "@/lib/api/tags";

type DetailSearchAccordionProps = {
  inputValue: string;
  onInputValueChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  goriyakuTags: readonly GoriyakuTag[];
  tagsLoading: boolean;
  tagsError: string | null;
  activeTag: string;
  activeGoriyakuTag: GoriyakuTag | null;
  onSelectTag: (tagName: string) => void;
};

export function DetailSearchAccordion({
  inputValue,
  onInputValueChange,
  onSubmit,
  goriyakuTags,
  tagsLoading,
  tagsError,
  activeTag,
  activeGoriyakuTag,
  onSelectTag,
}: DetailSearchAccordionProps) {
  const inputId = useId();

  return (
    <div className="space-y-4">
      <form role="search" onSubmit={onSubmit} className="space-y-2">
        <label htmlFor={inputId} className="block text-sm font-medium text-[var(--kt-color-text-primary)]">
          神社名・願いごとから探す
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="search"
            value={inputValue}
            onChange={(event) => onInputValueChange(event.currentTarget.value)}
            placeholder="神社名や願いごとを、そっと入力"
            className="min-h-11 min-w-0 flex-1 rounded-3xl border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 py-2 text-base text-[var(--kt-color-text-primary)] placeholder:text-sm placeholder:text-[var(--kt-color-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
          />
          <button
            type="submit"
            className="min-h-11 shrink-0 rounded-full px-5 text-sm bg-[var(--kt-color-action-primary)] font-medium text-[var(--kt-color-action-primary-text)] transition hover:bg-[var(--kt-color-action-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kt-color-background-base)]"
          >
            探す
          </button>
        </div>
      </form>

      <details className="rounded-3xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)]">
        <summary className="cursor-pointer rounded-3xl px-4 py-3 text-sm font-medium text-[var(--kt-color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]">
          詳しく探す
        </summary>

        <div className="space-y-2 px-4 pb-4">
          <p className="text-xs font-medium tracking-[0.2em] text-[var(--kt-color-text-muted)]">願いに近いもの</p>

          {tagsLoading ? (
            <p className="text-xs text-[var(--kt-color-text-muted)]">ご利益タグを読み込み中…</p>
          ) : tagsError ? (
            <p className="text-xs text-[var(--kt-color-status-error)]">{tagsError}</p>
          ) : goriyakuTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {goriyakuTags.slice(0, 8).map((tag) => {
                const isActive = tag.name === activeTag;

                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectTag(tag.name)}
                    className={[
                      "min-h-11 rounded-full border px-4 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]",
                      isActive
                        ? "border-[var(--kt-color-selection-border)] bg-[var(--kt-color-selection-background)] text-[var(--kt-color-action-primary)]"
                        : "border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] text-[var(--kt-color-text-secondary)] hover:bg-[var(--kt-color-surface-elevated)]",
                    ].join(" ")}
                  >
                    {tag.name}
                  </button>
                );
              })}
              {activeGoriyakuTag ? (
                <p className="w-full text-xs text-[var(--kt-color-text-secondary)]">
                  {activeGoriyakuTag.name}で表示中です。もう一度押すと解除できます。
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </details>
    </div>
  );
}
