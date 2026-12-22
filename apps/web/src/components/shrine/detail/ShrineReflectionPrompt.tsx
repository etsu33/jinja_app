

"use client";

import { useEffect, useMemo, useState } from "react";

import { createShrineReflection } from "@/lib/api/reflections";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import {
  recommendationAnalyticsProperties,
  type RecommendationAnalyticsProvenance,
} from "../../../../../../packages/shared/recommendationAnalyticsProvenance";

type Props = {
  shrineId: number | string;
  historyTheme?: string | null;
  threadId?: string | null;
  ctx?: string | null;
  accessLevel?: "anonymous" | "free" | "premium" | null;
  onSaved?: () => void;
  analyticsProvenance?: RecommendationAnalyticsProvenance;
  recommendationInstanceId?: string | null;
};

const PROMPT_TEXT = "参拝して、今どんな変化がありましたか？";

export function ShrineReflectionPrompt({
  shrineId,
  historyTheme = null,
  threadId = null,
  ctx = null,
  accessLevel = null,
  onSaved,
  analyticsProvenance,
  recommendationInstanceId = null,
}: Props) {
  const mode = ctx === "concierge" ? "need" : undefined;
  // PR-C (docs/analytics/compass-analytics-contract.md): only "compass" is
  // distinguished; concierge/map/direct keep "shrine_detail" unchanged. A
  // later, separate page visit (no ctx=compass in that URL) correctly falls
  // back to "shrine_detail" -- Compass provenance is not persisted, so it
  // cannot legitimately survive to a Reflection outside the same page render.
  const source = ctx === "compass" ? "compass" : "shrine_detail";
  const [answer, setAnswer] = useState("");
  const [moodBefore, setMoodBefore] = useState("");
  const [moodAfter, setMoodAfter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");

  const trimmedAnswer = answer.trim();
  const answerLength = useMemo(() => trimmedAnswer.length, [trimmedAnswer]);
  const saved = status === "saved";
  // 保存済みのまま押せると同じ内容の記録が重複するため、書き直すまで押せなくする。
  const canSubmit = answerLength > 0 && !submitting && !saved;

  function handleEdit(setValue: (value: string) => void, value: string) {
    setValue(value);
    setStatus("idle");
  }

  useEffect(() => {
    trackSearchEvent("reflection_prompt_view", {
      source,
      shrineId,
      threadId: threadId ?? undefined,
      historyTheme: historyTheme ?? undefined,
      reflectionFormType: "mood_delta",
      reflectionContext: "visit_done",
      mode,
      accessLevel,
      recommendationInstanceId,
      ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
    });
  }, [accessLevel, analyticsProvenance, historyTheme, mode, recommendationInstanceId, shrineId, source, threadId]);

  async function handleSubmit() {
    if (!canSubmit) return;

    try {
      setSubmitting(true);
      setStatus("idle");

      const numericThreadId = threadId != null ? Number(threadId) : undefined;

      await createShrineReflection(shrineId, {
        thread_id: numericThreadId != null && Number.isFinite(numericThreadId) ? numericThreadId : undefined,
        history_theme: historyTheme ?? "",
        prompt: PROMPT_TEXT,
        answer: trimmedAnswer,
        mood_before: moodBefore || undefined,
        mood_after: moodAfter || undefined,
      });

      trackSearchEvent("reflection_saved", {
        source,
        shrineId,
        threadId: threadId ?? undefined,
        historyTheme: historyTheme ?? undefined,
        reflectionFormType: "mood_delta",
        reflectionContext: "visit_done",
        answerLength,
        moodBefore: moodBefore || undefined,
        moodAfter: moodAfter || undefined,
        mode,
        accessLevel,
        recommendationInstanceId,
        ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
      });

      setStatus("saved");
      onSaved?.();
    } catch {
      setStatus("error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] p-4">
      <p className="text-sm font-semibold text-[var(--kt-color-text-primary)]">参拝後の振り返り</p>
      <p className="mt-1 text-xs leading-5 text-[var(--kt-color-text-secondary)]">{PROMPT_TEXT}</p>

      <textarea
        value={answer}
        onChange={(event) => handleEdit(setAnswer, event.target.value)}
        disabled={submitting}
        rows={4}
        placeholder="例：少し落ち着いた / 次にやることが見えた / まだ迷いはあるけれど一度区切れた"
        className="mt-3 w-full rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-3 py-2 text-sm text-[var(--kt-color-text-primary)] outline-none placeholder:text-[var(--kt-color-text-muted)] focus:border-[var(--kt-color-border-focus)]"
      />

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input
          value={moodBefore}
          onChange={(event) => handleEdit(setMoodBefore, event.target.value)}
          disabled={submitting}
          placeholder="参拝前の気分 任意"
          className="rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-3 py-2 text-sm text-[var(--kt-color-text-primary)] outline-none placeholder:text-[var(--kt-color-text-muted)] focus:border-[var(--kt-color-border-focus)]"
        />
        <input
          value={moodAfter}
          onChange={(event) => handleEdit(setMoodAfter, event.target.value)}
          disabled={submitting}
          placeholder="参拝後の気分 任意"
          className="rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-3 py-2 text-sm text-[var(--kt-color-text-primary)] outline-none placeholder:text-[var(--kt-color-text-muted)] focus:border-[var(--kt-color-border-focus)]"
        />
      </div>

      {saved ? (
        <p className="mt-3 text-xs font-semibold text-[var(--kt-color-status-success)]">振り返りを保存しました。</p>
      ) : null}
      {status === "error" ? (
        <p className="mt-3 text-xs font-semibold text-[var(--kt-color-status-error)]">振り返りの保存に失敗しました。</p>
      ) : null}

      <button
        type="button"
        disabled={!canSubmit}
        onClick={handleSubmit}
        className="mt-3 w-full rounded-2xl bg-[var(--kt-color-action-primary)] px-4 py-2 text-sm font-semibold text-[var(--kt-color-action-primary-text)] hover:bg-[var(--kt-color-action-primary-hover)] disabled:cursor-not-allowed disabled:bg-[var(--kt-color-action-disabled)] disabled:text-[var(--kt-color-text-muted)]"
      >
        {submitting ? "保存中..." : saved ? "保存しました" : "振り返りを保存する"}
      </button>
    </div>
  );
}
