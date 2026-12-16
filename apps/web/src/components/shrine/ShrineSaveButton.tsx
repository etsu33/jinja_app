"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFavorite } from "@/hooks/useFavorite";
import { buildShrineHref } from "@/lib/nav/buildShrineHref";
import { buildLoginHref } from "@/lib/nav/login";
import { useAuth } from "@/lib/auth/AuthProvider";
import { track } from "@/lib/analytics/track";
import {
  recommendationAnalyticsProperties,
  type RecommendationAnalyticsProvenance,
} from "../../../../../packages/shared/recommendationAnalyticsProvenance";

type Props = {
  shrineId: number;
  ctx?: "map" | "concierge" | "compass" | null;
  tid?: string | null;
  nextPath?: string;
  guestMode?: boolean;
  variant?: "default" | "subtle" | "hero";
  // ログイン済み・未保存時のラベル。呼び出し側で文脈に合わせて上書きする（既定は Shrine Detail と同じ）。
  idleLabel?: string;
  initial?: {
    fav: boolean;
    favorite_id: number | null;
  };
  onToggleSuccess?: (nextFav: boolean) => void;
  analyticsProvenance?: RecommendationAnalyticsProvenance;
  recommendationInstanceId?: string | null;
};

export default function ShrineSaveButton({
  shrineId,
  ctx = null,
  tid = null,
  nextPath,
  guestMode,
  variant = "default",
  idleLabel = "あとで見返すために保存",
  initial,
  onToggleSuccess,
  analyticsProvenance,
  recommendationInstanceId = null,
}: Props) {
  const router = useRouter();
  const { isLoggedIn, loading } = useAuth();
  const [err, setErr] = useState<string | null>(null);

  const effectiveGuestMode = typeof guestMode === "boolean" ? guestMode : !loading && !isLoggedIn;
  const accessLevel = effectiveGuestMode ? "anonymous" : "free";

  const { fav, busy, toggle } = useFavorite({
    shrineId,
    guestMode: effectiveGuestMode,
    initial,
  });

  const onClick = async () => {
    setErr(null);
    try {
      const prevFav = fav;
      const nextFav = !prevFav;
      await toggle();
      // PR-C (docs/analytics/compass-analytics-contract.md): source only
      // distinguishes "compass" from everything else. Concierge/map/direct
      // keep their existing "shrine_detail" value unchanged -- widening this
      // to a full ctx-derived value is out of PR-C's scope.
      const source = ctx === "compass" ? "compass" : "shrine_detail";
      track("favorite_click", {
        shrineId,
        ctx,
        tid,
        nextFav,
        source,
        cardId: "saved_record",
        accessLevel,
        recommendationInstanceId,
        ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
      });

      if (nextFav) {
        track("shrine_decision", {
          shrineId,
          action: "save",
          ctx,
          tid,
          source,
          recommendationInstanceId,
          ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
        });
      }

      onToggleSuccess?.(nextFav);
    } catch (e: any) {
      const status = e?.response?.status ?? e?.status;
      if (status === 401) {
        const next = nextPath ?? buildShrineHref(shrineId);
        router.push(buildLoginHref(next));
        return;
      }
      setErr("保存の更新に失敗しました");
    }
  };

  // "subtle" variant: Recommendation Result Hero-only (docs/product/
  // recommendation-result-information-architecture.md §6/§11/§15 PR3). This must read
  // as clearly subordinate to the Hero's Primary CTA ("神社の詳細を見る", solid
  // bg-action-primary) -- a text-link, not a bordered/filled button, so it never
  // competes with it. Shrine Detail's own Save button uses the "default" variant below,
  // unaffected by this styling.
  // "hero" variant: Shrine Detail の見出しの面のすぐ下、経路の隣に置く副のボタン
  // （Visual Direction v1 承認記録 §12 D2・§10.2：透明の背景に強い線の枠と生成りの文字、保存済みは淡い金）。
  // 狭い画面ではアイコンだけを見せ、文字は読み上げ用に残す。
  const buttonClass =
    variant === "hero"
      ? `inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--kt-radius-panel)] border px-4 py-2.5 text-sm font-semibold transition
          ${
            fav
              ? "border-[var(--kt-color-saved-border)] text-[var(--kt-color-saved-text)]"
              : "border-[var(--kt-color-border-strong)] text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)]"
          }
          bg-transparent disabled:opacity-60`
      : variant === "subtle"
      ? `inline-flex w-full items-center justify-center px-1 py-1.5 text-xs font-semibold underline underline-offset-2 transition
          ${
            fav
              ? "text-[var(--kt-color-saved-text)]"
              : "text-[var(--kt-color-text-muted)] hover:text-[var(--kt-color-text-secondary)]"
          }
          disabled:opacity-60`
      : `inline-flex w-full items-center justify-center rounded-[var(--kt-radius-panel)] border px-4 py-3 text-sm font-semibold transition
          ${
            fav
              ? "border-[var(--kt-color-saved-border)] bg-[var(--kt-color-saved-background)] text-[var(--kt-color-saved-text)]"
              : "border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)]"
          }
          disabled:opacity-60`;

  const label = busy
    ? "保存中…"
    : fav
      ? "保存しました"
      : effectiveGuestMode
        ? "ログインしてあとで見返す"
        : idleLabel;

  return (
    <div className="space-y-2">
      <button type="button" onClick={onClick} disabled={busy} className={buttonClass} aria-pressed={fav}>
        {variant === "hero" ? (
          <>
            <Bookmark aria-hidden="true" className="size-4 shrink-0" fill={fav ? "currentColor" : "none"} />
            <span className="sr-only sm:not-sr-only">{label}</span>
          </>
        ) : (
          label
        )}
      </button>

      {err ? <p className="text-xs text-[var(--kt-color-status-error)]">{err}</p> : null}
    </div>
  );
}
