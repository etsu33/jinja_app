"use client";
/**
 * ShrineDetailArticle
 *
 * UI section responsibility (fixed contract)
 *
 * ① 推薦判断
 * - list.primaryPhrase / list.secondaryPhrase / rank.*
 * - なぜこの神社が候補に入ったのかを表示する
 * - 推薦判断の主理由 / 補助理由 / 1位理由を扱う
 * - 状態整理や行動意味はここに混ぜない
 *
 * ② 状態整理
 * - detail.consultationSummary
 * - 今どういう状態なのかを表示する
 * - 判断が散りやすい理由 / 今の優先順位を扱う
 * - 神社説明や推薦判断はここに混ぜない
 *
 * ③ この神社で受け取る意味
 * - detail.shrineMeaning
 * - 今この神社と今の状態がどう重なるかを表示する
 * - 参拝するときの視点（行動意味）はここに混ぜない
 *
 * ④ 参拝するときの視点
 * - detail.actionMeaning
 * - 参拝時にどう向き合うかを独立したsectionとして表示する
 * - 推薦判断や状態整理、神社情報はここに混ぜない
 *
 * 神社情報（補足）
 * - Shrine API / shrine detail model 側
 * - ご利益 / 象徴 / 相性タグ / 基本情報を補助表示する
 * - 説得の主戦場にしない
 *
 * note:
 * - 詳細画面は「①推薦判断 → ②状態整理 → ③この神社で受け取る意味 → ④参拝するときの視点」の順で理解を進める
 * - heroMeaningCopy は ③ の入口コピーとして扱う
 * - 比較情報は本文ではなく補助導線として扱う
 * - 比較はデフォルト非表示にし、必要な時だけ開く
 * - 比較カードは主導線（①〜④）の下に置く
 */
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";

import PublicGoshuinSection, { type PublicGoshuinItem } from "@/components/shrine/detail/PublicGoshuinSection";
import ShrineActionSection from "@/components/shrine/detail/ShrineActionSection";
import ShrineJudgeSection from "@/components/shrine/detail/ShrineJudgeSection";
import ShrineProposalSection from "@/components/shrine/detail/ShrineProposalSection";
import ShrineReasonSection from "@/components/shrine/detail/ShrineReasonSection";
import ShrineSupplementSection from "@/components/shrine/detail/ShrineSupplementSection";
import ShrineFactSection from "@/components/shrine/detail/ShrineFactSection";
import ShrineHighlightSection from "@/components/shrine/detail/ShrineHighlightSection";
import { RecommendationMetaSection } from "@/components/shrine/detail/RecommendationMetaSection";
import ShrineDetailHeroCard from "@/components/shrine/detail/ShrineDetailHeroCard";
import DetailDisclosureBlock from "@/components/shrine/DetailDisclosureBlock";
import { FAVORITE_LABELS } from "@/lib/ui/labels";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buildLoginHref } from "@/lib/nav/login";


import type { ShrineTag } from "@/lib/shrine/tags/types";
import type { ShrineCardAdapterProps } from "@/components/shrine/buildShrineCardProps";
import type {
  DetailFactSection,
  DetailHighlightSection,
  ShrineDetailSectionModel,
} from "@/components/shrine/detail/types";

import { resolveAccessLevel } from "@/lib/premium/accessLevel";
import { getVisibilityForCard, type CardId, type CardVisibilityState } from "@/lib/premium/cardVisibility";
import { trackCardEvent } from "@/lib/analytics/cardEvents";
import type { StateDelta } from "@/lib/concierge/stateComparison";
import { toNeedTagLabels } from "@/lib/concierge/needTagLabelMap";

import { addVisit, getVisits, type Visit } from "@/lib/api/visits";

import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import { ShrineReflectionPrompt } from "@/components/shrine/detail/ShrineReflectionPrompt";
import { ShrineDeepDivePrompt } from "@/components/shrine/detail/ShrineDeepDivePrompt";
import {
  recommendationAnalyticsProperties,
  type RecommendationAnalyticsProvenance,
} from "../../../../../../packages/shared/recommendationAnalyticsProvenance";


function ShrineDetailSections({ sections }: { sections: ShrineDetailSectionModel[] }) {
  // PR-G3 (docs/design/premium-meaning-ui-direction.md §6, Direction C): the
  // interpretation layer reads as one editorial narrative -- borderless
  // sections separated by whitespace, not a stack of repeated cards. Shrine
  // facts (ShrineFactSection) keep their card so the fact / interpretation
  // boundary stays visible. No content / analytics / Premium change.
  return (
    <div className="space-y-6">
      {sections.map((section, index) => {
        const key = `${section.kind}:${index}`;

        switch (section.kind) {
          case "reason":
            return <ShrineReasonSection key={key} section={section} variant="plain" />;
          case "proposal":
            return <ShrineProposalSection key={key} section={section} variant="plain" />;
          case "meaning":
            return <ShrineJudgeSection key={key} section={section} variant="plain" />;
          case "action":
            return <ShrineActionSection key={key} section={section} variant="plain" />;
          case "supplement":
            return <ShrineSupplementSection key={key} section={section} variant="plain" />;
          default:
            return null;
        }
      })}
    </div>
  );
}

function buildContextReasonSections(args: {
  sections: ShrineDetailSectionModel[];
  visibility: "hidden" | "partial" | "teaser" | "visible";
}) {
  const { sections, visibility } = args;

  if (visibility === "hidden") {
    return sections.filter((section) => section.kind !== "reason");
  }

  if (visibility === "partial") {
    const firstReasonSectionIndex = sections.findIndex((section) => section.kind === "reason");
    return sections.filter((section, index) => section.kind !== "reason" || index === firstReasonSectionIndex);
  }

  return sections;
}

type ShrineDetailTrackedCardId =
  | "context_reason"
  | "personal_meaning"
  | "saved_record"
  | "consultation_summary"
  | "shrine_meaning"
  | "action_meaning";

type ShrineDetailCardViewEvent = "card_view" | "card_partial_view";

function shrineDetailCardViewEvent(visibility: CardVisibilityState): ShrineDetailCardViewEvent {
  return visibility === "partial" || visibility === "teaser" ? "card_partial_view" : "card_view";
}

/**
 * Firing-layer dedupe key for a Shrine Detail `card_view` / `card_partial_view`.
 *
 * One impression per (event x cardId x visibility x accessLevel) within a single
 * Shrine Detail page view + result context (shrineId + recommendationInstanceId).
 * The `Set` that stores these keys lives on a ref for the lifetime of the
 * component instance, so a spurious re-render, a React Strict Mode double-invoke,
 * or an async state settle does NOT re-emit; a genuine navigation remounts the
 * component and starts a fresh set.
 */
function shrineDetailCardViewKey(input: {
  event: ShrineDetailCardViewEvent;
  cardId: CardId;
  visibility: CardVisibilityState;
  accessLevel: "anonymous" | "free" | "premium";
  shrineId?: number | string;
  recommendationInstanceId?: string | null;
}): string {
  return [
    input.event,
    input.cardId,
    input.visibility,
    input.accessLevel,
    input.shrineId ?? "",
    input.recommendationInstanceId ?? "",
  ].join("::");
}

function trackShrineDetailCardView(args: {
  cardId: CardId;
  accessLevel: "anonymous" | "free" | "premium";
  visibility: CardVisibilityState;
  payloadSource?: "v2" | "fallback";
  shrineId?: number | string;
  historyTheme?: string | null;
  // Result <-> Detail duplicate-exposure join key (with shrineId) -- see
  // docs/audit/recommendation-result-detail-instrumentation-contract.md §7.
  recommendationInstanceId?: string | null;
  // Firing-layer dedupe: the caller's per-page-view key set. A repeat impression
  // for the same key is a no-op (schema / payload / event name unchanged).
  seen: Set<string>;
}) {
  if (args.visibility === "hidden") return;

  const event = shrineDetailCardViewEvent(args.visibility);
  const key = shrineDetailCardViewKey({
    event,
    cardId: args.cardId,
    visibility: args.visibility,
    accessLevel: args.accessLevel,
    shrineId: args.shrineId,
    recommendationInstanceId: args.recommendationInstanceId ?? null,
  });
  if (args.seen.has(key)) return;
  args.seen.add(key);

  trackCardEvent({
    event,
    cardId: args.cardId,
    source: "shrine_detail",
    accessLevel: args.accessLevel,
    visibility: args.visibility,
    shrineId: args.shrineId,
    historyTheme: args.historyTheme,
    payloadSource: args.payloadSource,
    recommendationInstanceId: args.recommendationInstanceId ?? null,
  });
}

function collectMeaningBlockCardIds(sections: ShrineDetailSectionModel[]): ShrineDetailTrackedCardId[] {
  const ids = new Set<ShrineDetailTrackedCardId>();

  sections.forEach((section) => {
    if (section.kind !== "meaning") return;

    section.items.forEach((item) => {
      if (item.key === "consultation_summary") ids.add("consultation_summary");
      if (item.key === "shrine_meaning") ids.add("shrine_meaning");
      if (item.key === "action_meaning") ids.add("action_meaning");
    });
  });

  return [...ids];
}

function PremiumUpgradePrompt({
  shrineId,
  ctx,
  tid,
  historyTheme,
  gatedSemanticCardIds = [],
  guestMode,
}: {
  shrineId?: number | string | null;
  ctx?: string | null;
  tid?: string | number | null;
  historyTheme?: string | null;
  // Which semantic Meaning CardIds are gated for this Guest/Free render (i.e.
  // fire a `card_partial_view` from the Shrine Detail analytics effect). Each
  // gets a visible teaser line so the semantic exposure event corresponds to
  // something the user can actually read (PR-N3, Mother Ship Policy B). The
  // `personal_meaning` umbrella event corresponds to this whole surface.
  gatedSemanticCardIds?: ShrineDetailTrackedCardId[];
  // SSR-resolved auth context for this request (from getShrineFavoriteInitialState:
  // true = no auth context / 401). Authoritative on /shrines/[id], where
  // AuthProvider intentionally does NOT auto-fetch /api/users/me
  // (AuthProvider.shouldAutoFetchMe) -- so the client `useAuth()` heuristic can
  // read an authenticated Free user as a guest and route them through /auth/login.
  // Prefer this when provided; fall back to the client heuristic only when absent.
  guestMode?: boolean;
}) {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const isGuestUser = typeof guestMode === "boolean" ? guestMode : !authLoading && !isLoggedIn;
  // CTA-A responsibility = Meaning Depth: the deep recommendation reason,
  // personal meaning and action meaning for this shrine. Continuity ("前回との
  // 違い") is CTA-B and lives on the state-delta card.
  // - anonymous          : login copy, login flow (returnTo=/billing/upgrade kept)
  // - authenticated Free  : upgrade copy, direct /billing/upgrade (no login hop)
  const href = isGuestUser ? buildLoginHref("/billing/upgrade") : "/billing/upgrade";
  const ctaLabel = isGuestUser ? "ログインして意味を深掘りする" : "この神社を選ぶ意味を深掘りする";

  const gated = new Set(gatedSemanticCardIds);

  return (
    // One restrained Premium seam (Direction C): soft premium-surface tint, no
    // border / shadow / badge / lock icon; CTA is a text link, not a filled
    // button. Mirrors the Concierge PremiumSeam (PR-G2). Tokens only (dark-safe).
    <section
      data-testid="shrine-detail-premium-teaser"
      className="rounded-[var(--kt-radius-panel)] bg-[var(--kt-color-premium-surface)] px-4 py-4"
    >
      <div className="space-y-2">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--kt-color-premium-accent)]">
          ここから、より深い意味へ
        </p>

        {/* Umbrella (personal_meaning) — this surface as a whole. */}
        <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
          {isGuestUser
            ? "この神社が選ばれた深い理由と、あなたにとっての意味を深められます。"
            : "この神社が選ばれた深い理由と、あなたにとっての意味を、Premiumで深掘りできます。"}
        </p>

        {/* Per-semantic teasers — one line per gated semantic CardId that fires
            a card_partial_view for this render. Approved copy reused from the
            Concierge PremiumSeam where it exists. */}
        {gated.has("shrine_meaning") ? (
          <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
            この神社が選ばれた深い理由は、Premiumで読めます。
          </p>
        ) : null}
        {gated.has("action_meaning") ? (
          <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
            参拝で意識することの意味づけは、Premiumで読めます。
          </p>
        ) : null}
        {gated.has("consultation_summary") ? (
          <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
            相談内容とのつながりの整理は、Premiumで読めます。
          </p>
        ) : null}

        <Link
          href={href}
          className="inline-flex items-center text-sm font-semibold text-[var(--kt-color-premium-accent)] underline underline-offset-2 hover:opacity-80"
          onClick={() =>
            trackCardEvent({
              event: "premium_preview_click",
              cardId: "premium_preview",
              source: "shrine_detail",
              accessLevel: isGuestUser ? "anonymous" : "free",
              visibility: "teaser",
              ctaType: "continue_with_premium",
              shrineId: shrineId ?? undefined,
              historyTheme,
              threadId: tid != null ? String(tid) : undefined,
              mode: ctx === "concierge" ? "need" : undefined,
            })
          }
        >
          {ctaLabel}
        </Link>
      </div>
    </section>
  );
}

function ShrineDetailHeroHeader(props: {
  title: string;
  heroMeaningCopy?: string | null;
  address?: string | null;
  hasPersonalContext: boolean;
  isPremiumActive: boolean;
}) {
  const resolvedHeroMeaningCopy = props.heroMeaningCopy?.trim() || null;
  const showPersonalMeaning = props.hasPersonalContext && props.isPremiumActive && Boolean(resolvedHeroMeaningCopy);

  return (
    <section className="rounded-[var(--kt-radius-card)] border bg-[var(--kt-color-surface-default)] p-5 shadow-[var(--kt-shadow-medium)]">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--kt-color-text-primary)]">{props.title}</h1>

        {showPersonalMeaning ? (
          <>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--kt-color-text-muted)]">この神社の意味</p>
            <p className="text-[15px] leading-7 text-[var(--kt-color-text-primary)]">{resolvedHeroMeaningCopy}</p>
          </>
        ) : null}

        {props.address ? <p className="text-[11px] leading-5 text-[var(--kt-color-text-muted)]">{props.address}</p> : null}
      </div>
    </section>
  );
}


function renderStateDeltaTagSentence(tags: string[] | undefined | null, emptyText: string) {
  if (!Array.isArray(tags) || tags.length === 0) {
    return emptyText;
  }

  if (tags.length === 1) {
    return `「${tags[0]}」が見えています。`;
  }

  return `「${tags.join("」「")}」が見えています。`;
}

type VisitSummary = {
  visitCount: number;
  latestVisitedAt: string | null;
};

function getVisitShrineId(visit: Visit): number | string | null {
  const shrine = visit.shrine as any;
  if (typeof shrine === "number" || typeof shrine === "string") return shrine;
  return shrine?.id ?? shrine?.shrine_id ?? null;
}

function getVisitTime(value: string | null) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function buildVisitSummary(visits: Visit[], shrineId: number | string): VisitSummary {
  const currentShrineId = String(shrineId);
  const matchedVisits = visits.filter((visit) => {
    const visitShrineId = getVisitShrineId(visit);
    return visitShrineId != null && String(visitShrineId) === currentShrineId;
  });

  const latestVisitedAt = matchedVisits.reduce<string | null>((latest, visit) => {
    if (!latest) return visit.visited_at;
    return getVisitTime(visit.visited_at) > getVisitTime(latest) ? visit.visited_at : latest;
  }, null);

  return {
    visitCount: matchedVisits.length,
    latestVisitedAt,
  };
}

function ShrineDetailStateDeltaSection({
  stateDelta,
  isPremiumActive,
}: {
  stateDelta?: StateDelta | null;
  isPremiumActive: boolean;
}) {
  if (!stateDelta) return null;

  const changedNeedTags = toNeedTagLabels(stateDelta.changedNeedTags ?? []);
  const continuedNeedTags = toNeedTagLabels(stateDelta.continuedNeedTags ?? []);

  if (!isPremiumActive) {
    return (
      <section className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-premium-border)] bg-[var(--kt-color-premium-surface)] p-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-[0.08em] text-[var(--kt-color-premium-accent)]">前回との違い</p>
          <p className="text-sm font-semibold leading-6 text-[var(--kt-color-premium-accent)]">Premiumでは、前回からの変化をこの神社選びとあわせて確認できます。</p>
          <p className="text-xs leading-6 text-[var(--kt-color-text-secondary)]">今回強く出たテーマや、変わらず残っているテーマを見返せます。</p>
          <Link href="/billing/upgrade?source=shrine_detail_state_delta&funnelStep=comparison_preview" className="inline-flex rounded-[var(--kt-radius-card)] bg-[var(--kt-color-premium-accent)] px-4 py-2 text-sm font-semibold text-[var(--kt-color-text-inverse)] hover:opacity-90">
            前回との違いを見る
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] p-4 shadow-[var(--kt-shadow-medium)]">
      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.08em] text-[var(--kt-color-text-muted)]">前回との違い</p>
          <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
            {stateDelta.summary ??
              "今回の相談内容から、前回との違いを整理しています。相談を重ねるほど、変化の見え方が安定します。"}
          </p>
        </div>

        {stateDelta.transitionNarrative?.summary ? (
          <div className="rounded-[var(--kt-radius-card)] bg-[var(--kt-color-surface-elevated)] p-3">
            <p className="text-xs font-semibold text-[var(--kt-color-text-muted)]">前回から変わったこと</p>
            <p className="mt-1 text-sm font-semibold leading-6 text-[var(--kt-color-text-primary)]">
              {stateDelta.transitionNarrative.title}
            </p>
            <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">{stateDelta.transitionNarrative.summary}</p>
          </div>
        ) : null}

        {stateDelta.actionReflection ? (
          <div className="rounded-[var(--kt-radius-card)] bg-[var(--kt-color-premium-surface)] p-3">
            <p className="text-xs font-semibold text-[var(--kt-color-premium-accent)]">前回の行動</p>
            <p className="mt-1 text-sm font-semibold leading-6 text-[var(--kt-color-text-primary)]">{stateDelta.actionReflection.title}</p>
            <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">{stateDelta.actionReflection.summary}</p>
            <p className="mt-2 text-xs font-semibold text-[var(--kt-color-premium-accent)]">{stateDelta.actionReflection.nextActionLabel}</p>
          </div>
        ) : null}

        <DetailDisclosureBlock
          title="テーマの内訳"
          summary="今優先したいこと・変わらず残っていること"
          defaultOpen={false}
        >
          <div className="space-y-3">
            <div className="rounded-[var(--kt-radius-card)] bg-[var(--kt-color-background-subtle)] p-3">
              <p className="text-xs font-semibold text-[var(--kt-color-text-muted)]">今優先したいこと</p>
              <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                {renderStateDeltaTagSentence(
                  changedNeedTags,
                  "今回は新しく強まったテーマを断定するより、今見えている流れを優先して整理しています。",
                )}
              </p>
            </div>

            <div className="rounded-[var(--kt-radius-card)] bg-[var(--kt-color-background-subtle)] p-3">
              <p className="text-xs font-semibold text-[var(--kt-color-text-muted)]">変わらず残っていること</p>
              <p className="mt-2 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                {renderStateDeltaTagSentence(
                  continuedNeedTags,
                  "今回は前回と同じテーマが中心に続くというより、別の方向に意識が向き始めています。",
                )}
              </p>
            </div>
          </div>
        </DetailDisclosureBlock>
      </div>
    </section>
  );
}



export default function ShrineDetailArticle({
  cardProps,
  heroImageUrl,
  heroMeaningCopy,
  benefitLabels,
  tags: _tags = [],
  addGoshuinHref,
  publicGoshuinsPreview = [],
  publicGoshuinsViewAllHref = "",
  showGoshuinSection = false,
  sections = [],
  freeDisplaySections = [],
  premiumDisplaySections = [],
  isPremiumActive = false,
  recommendationMeta = null,
  stateDelta = null,
  ctx = null,
  tid = null,
  historyTheme = null,
  analyticsProvenance,
  recommendationInstanceId = null,
  meaningPayloadSource = "fallback",
  saveActionNode,
  actionState,
  directionSupportCopy = null,
  factSection = null,
  highlightSection = null,
  guestMode,
  hasPersonalContext,
}: {
  cardProps: ShrineCardAdapterProps;
  heroImageUrl?: string | null;
  heroMeaningCopy?: string | null;
  benefitLabels: string[];
  tags?: ShrineTag[];
  publicGoshuinsPreview: PublicGoshuinItem[];
  publicGoshuinsViewAllHref: string;
  addGoshuinHref?: string | null;
  showGoshuinSection?: boolean;
  sections?: ShrineDetailSectionModel[];
  freeDisplaySections?: { section: ShrineDetailSectionModel }[];
  premiumDisplaySections?: { section: ShrineDetailSectionModel }[];
  isPremiumActive?: boolean;
  recommendationMeta?: {
    rankTitle?: string | null;
    rankBody?: string | null;
    rankComparison?: {
      is_top?: boolean;
      gap_from_top?: number;
    } | null;
  } | null;
  stateDelta?: StateDelta | null;
  ctx?: string | null;
  tid?: string | number | null;
  historyTheme?: string | null;
  analyticsProvenance?: RecommendationAnalyticsProvenance;
  recommendationInstanceId?: string | null;
  meaningPayloadSource?: "v2" | "fallback";
  saveActionNode?: React.ReactNode;
  actionState?: "none" | "detail_viewed" | "saved" | "route_opened" | "visited" | "reflected" | null;
  directionSupportCopy?: string | null;
  factSection?: DetailFactSection | null;
  highlightSection?: DetailHighlightSection | null;
  // SSR-resolved auth context (true = anonymous / no valid session). Passed to
  // the Premium CTA so an authenticated Free user is not shown the login CTA.
  guestMode?: boolean;
  hasPersonalContext?: boolean;
}) {

  // Keep direct component consumers backward-compatible; the shrine page passes
  // the authoritative false value for ordinary/compass detail views.
  const personalContextEnabled = hasPersonalContext !== false;

  const hasLayeredSections = freeDisplaySections.length > 0 || premiumDisplaySections.length > 0;
  const freeSections = hasLayeredSections ? freeDisplaySections.map((item) => item.section) : sections;
  const premiumSections = premiumDisplaySections.map((item) => item.section);
  const hasFreeSections = freeSections.length > 0;
  const hasPremiumSections = premiumSections.length > 0;
  // 個人の文脈が無いときは意味のセクションを描かないため、ご利益（客観的な情報）の表示条件も
  // 「描かれるセクションがあるか」で判定する（B5：通常の閲覧では客観的な情報を優先する）。
  const hasSections = personalContextEnabled && (hasFreeSections || (isPremiumActive && hasPremiumSections));

  const accessLevel = resolveAccessLevel(
    {
      plan: isPremiumActive ? "premium" : "free",
      is_active: isPremiumActive,
    },
    true,
  );

  const contextReasonVisibility = getVisibilityForCard("context_reason", accessLevel);
  const personalMeaningVisibility = getVisibilityForCard("personal_meaning", accessLevel);
  const savedRecordVisibility: CardVisibilityState = "visible";
  const recommendationMetaVisibility = getVisibilityForCard("recommendation_meta", accessLevel);
  const previousComparisonVisibility: CardVisibilityState = isPremiumActive
    ? getVisibilityForCard("previous_comparison", accessLevel)
    : "teaser";

  const contextReasonSections = buildContextReasonSections({
    sections: freeSections,
    visibility: contextReasonVisibility,
  });
  const hasContextReasonSections = contextReasonSections.length > 0;
  const freeMeaningBlockCardIds = collectMeaningBlockCardIds(contextReasonSections);
  const premiumMeaningBlockCardIds = collectMeaningBlockCardIds(premiumSections);
  const freeMeaningBlockCardIdKey = freeMeaningBlockCardIds.join("|");
  const premiumMeaningBlockCardIdKey = premiumMeaningBlockCardIds.join("|");

  const benefitTagObjs = _tags.filter(
    (t) => t.type === "benefit" && (t.confidence === "high" || t.confidence === "mid"),
  );

  const benefitSummary =
    benefitTagObjs.length > 0
      ? benefitTagObjs
          .map((t) => t.label)
          .filter(Boolean)
          .slice(0, 2)
          .join(" / ")
      : benefitLabels.length > 0
        ? benefitLabels.slice(0, 2).join(" / ")
        : "準備中";

  const [favoriteNoticeState, setFavoriteNoticeState] = useState<"saved" | "removed" | null>(null);
  const [visitSubmitting, setVisitSubmitting] = useState(false);
  const [visitError, setVisitError] = useState(false);
  const visitSubmittingRef = React.useRef(false);
  // Firing-layer dedupe for card_view / card_partial_view. Lives for this
  // component instance (this Shrine Detail page view); a genuine navigation
  // remounts and resets it. See trackShrineDetailCardView / shrineDetailCardViewKey.
  const firedCardViewKeysRef = React.useRef<Set<string>>(new Set());
  const [visitSummary, setVisitSummary] = useState<VisitSummary>({ visitCount: 0, latestVisitedAt: null });
  const hasVisitHistory = visitSummary.visitCount > 0;

  const resolvedSaveActionNode = useMemo(() => {
    if (!saveActionNode || !React.isValidElement(saveActionNode)) return saveActionNode;

    return React.cloneElement(saveActionNode as React.ReactElement<any>, {
      onToggleSuccess: (nextFav: boolean) => {
        setFavoriteNoticeState(nextFav ? "saved" : "removed");
      },
    });
  }, [saveActionNode]);

  useEffect(() => {
    if (!cardProps.shrineId) return;

    let cancelled = false;

    (async () => {
      try {
        const visits = await getVisits();
        if (cancelled) return;
        setVisitSummary(buildVisitSummary(visits, cardProps.shrineId));
      } catch {
        if (!cancelled) setVisitSummary({ visitCount: 0, latestVisitedAt: null });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cardProps.shrineId]);

  useEffect(() => {
    if (personalContextEnabled && hasContextReasonSections) {
      trackShrineDetailCardView({
        cardId: "context_reason",
        accessLevel,
        visibility: contextReasonVisibility,
        shrineId: cardProps.shrineId,
        historyTheme,
        payloadSource: meaningPayloadSource,
        recommendationInstanceId,
        seen: firedCardViewKeysRef.current,
      });
    }

    if (personalContextEnabled) freeMeaningBlockCardIds.forEach((cardId) => {
      trackShrineDetailCardView({
        cardId,
        accessLevel,
        visibility: contextReasonVisibility,
        shrineId: cardProps.shrineId,
        historyTheme,
        payloadSource: meaningPayloadSource,
        recommendationInstanceId,
        seen: firedCardViewKeysRef.current,
      });
    });

    if (personalContextEnabled && hasPremiumSections) {
      trackShrineDetailCardView({
        cardId: "personal_meaning",
        accessLevel,
        visibility: personalMeaningVisibility,
        shrineId: cardProps.shrineId,
        historyTheme,
        payloadSource: meaningPayloadSource,
        recommendationInstanceId,
        seen: firedCardViewKeysRef.current,
      });
    }

    if (personalContextEnabled) premiumMeaningBlockCardIds.forEach((cardId) => {
      trackShrineDetailCardView({
        cardId,
        accessLevel,
        visibility: personalMeaningVisibility,
        shrineId: cardProps.shrineId,
        historyTheme,
        payloadSource: meaningPayloadSource,
        recommendationInstanceId,
        seen: firedCardViewKeysRef.current,
      });
    });

    if (resolvedSaveActionNode) {
      trackShrineDetailCardView({
        cardId: "saved_record",
        accessLevel,
        visibility: savedRecordVisibility,
        shrineId: cardProps.shrineId,
        historyTheme,
        payloadSource: meaningPayloadSource,
        recommendationInstanceId,
        seen: firedCardViewKeysRef.current,
      });
    }

    if (personalContextEnabled && recommendationMeta?.rankTitle && recommendationMeta?.rankBody) {
      const recommendationMetaEvent = shrineDetailCardViewEvent(recommendationMetaVisibility);
      const recommendationMetaKey = shrineDetailCardViewKey({
        event: recommendationMetaEvent,
        cardId: "recommendation_meta",
        visibility: recommendationMetaVisibility,
        accessLevel,
        shrineId: cardProps.shrineId,
      });
      if (!firedCardViewKeysRef.current.has(recommendationMetaKey)) {
        firedCardViewKeysRef.current.add(recommendationMetaKey);
        trackCardEvent({
          event:
            recommendationMetaVisibility === "partial" || recommendationMetaVisibility === "teaser"
              ? "card_partial_view"
              : "card_view",
          cardId: "recommendation_meta",
          source: "shrine_detail",
          accessLevel,
          visibility: recommendationMetaVisibility,
          shrineId: cardProps.shrineId,
          historyTheme,
          payloadSource: meaningPayloadSource,
        });
      }
    }

    if (personalContextEnabled && stateDelta && previousComparisonVisibility !== "hidden") {
      const previousComparisonEvent = shrineDetailCardViewEvent(previousComparisonVisibility);
      const previousComparisonKey = shrineDetailCardViewKey({
        event: previousComparisonEvent,
        cardId: "previous_comparison",
        visibility: previousComparisonVisibility,
        accessLevel,
        shrineId: cardProps.shrineId,
      });
      if (!firedCardViewKeysRef.current.has(previousComparisonKey)) {
        firedCardViewKeysRef.current.add(previousComparisonKey);
        trackCardEvent({
          event:
            previousComparisonVisibility === "partial" || previousComparisonVisibility === "teaser"
              ? "card_partial_view"
              : "card_view",
          cardId: "previous_comparison",
          source: "shrine_detail",
          accessLevel,
          visibility: previousComparisonVisibility,
          shrineId: cardProps.shrineId,
          historyTheme,
          payloadSource: meaningPayloadSource,
        });
      }
    }
  }, [
    accessLevel,
    cardProps.shrineId,
    contextReasonVisibility,
    freeMeaningBlockCardIdKey,
    freeMeaningBlockCardIds,
    hasContextReasonSections,
    hasPremiumSections,
    meaningPayloadSource,
    personalMeaningVisibility,
    premiumMeaningBlockCardIdKey,
    premiumMeaningBlockCardIds,
    previousComparisonVisibility,
    recommendationInstanceId,
    recommendationMeta?.rankBody,
    recommendationMeta?.rankTitle,
    recommendationMetaVisibility,
    resolvedSaveActionNode,
    savedRecordVisibility,
    stateDelta,
    personalContextEnabled,
    historyTheme,
  ]);

  // 見どころのリンク・表示の計測に使う神社id（Highlights PR-5）
  const highlightShrineId = typeof cardProps.shrineId === "number" ? cardProps.shrineId : null;

  // Determine if after-visit copy should be shown
  const showAfterVisitCopy =
    actionState === "visited" || actionState === "reflected";

  // ShrineDetailStateDeltaSection only if actionState is "visited" or "reflected"
  const showStateDeltaSection = showAfterVisitCopy;

  return (
    <article className="space-y-4">
      <section className="space-y-5">
        <ShrineDetailHeroHeader
          title={cardProps.title}
          heroMeaningCopy={heroMeaningCopy}
          hasPersonalContext={personalContextEnabled}
          isPremiumActive={isPremiumActive}
          address={cardProps.address ?? null}
        />
        <ShrineDetailHeroCard title={cardProps.title} imageUrl={heroImageUrl} />
        {directionSupportCopy ? (
          <div className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] px-4 py-3">
            <p className="text-xs leading-5 text-[var(--kt-color-text-muted)]">{directionSupportCopy}</p>
          </div>
        ) : null}
        {personalContextEnabled && showStateDeltaSection ? (
          <ShrineDetailStateDeltaSection stateDelta={stateDelta} isPremiumActive={isPremiumActive} />
        ) : null}
        {/* 参拝後文言 (after-visit copy) */}
        {showAfterVisitCopy ? (
          <div className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-status-success-border)] bg-[var(--kt-color-surface-default)] p-3 mt-2">
            <p className="text-sm font-semibold text-[var(--kt-color-status-success)]">参拝お疲れさまでした</p>
            <p className="mt-1 text-xs text-[var(--kt-color-text-secondary)]">
              あなたの参拝が記録されました。次回の相談で前回の行動として振り返ることができます。
            </p>
          </div>
        ) : null}
      </section>

      {/* 神社Fact（祭神・由緒・歴史）。PR-G3: Fact -> Interpretation の順で読ませるため
          Hero直後・解釈レイヤーの前に置く。Interpretation/Recommendation/Actionとは
          独立した表示責務で、Fact は spine としてカード表示を維持する（Fact/Meaning境界）。
          Premium gatingの対象にせず、Knowledge未登録（deities/historiesとも空）ならnullで非表示。 */}
      {factSection ? <ShrineFactSection section={factSection} shrineId={highlightShrineId} /> : null}

      {/* 見どころ（Highlights PR-5）。Fact（由緒・歴史）のすぐ下・解釈レイヤーの前に置き、
          読んだ話を境内のどこで確かめられるかを示す。Fact と同じく Premium で隠さない。
          由緒・歴史が無い神社でも、見どころがあれば単独で表示する。 */}
      {highlightSection ? <ShrineHighlightSection section={highlightSection} shrineId={highlightShrineId} /> : null}

      {personalContextEnabled && hasContextReasonSections ? <ShrineDetailSections sections={contextReasonSections} /> : null}

      {personalContextEnabled && personalMeaningVisibility === "visible" && hasPremiumSections ? (
        <ShrineDetailSections sections={premiumSections} />
      ) : null}

      {personalContextEnabled && personalMeaningVisibility === "teaser" && hasPremiumSections ? (
        <PremiumUpgradePrompt
          shrineId={cardProps.shrineId}
          ctx={ctx}
          tid={tid}
          historyTheme={historyTheme}
          gatedSemanticCardIds={premiumMeaningBlockCardIds}
          guestMode={guestMode}
        />
      ) : null}

      {/* recommendation_meta（PR-N3b）: なぜこの順位/推薦位置なのかの補足。
          Meaning のあと・Evidence / supporting-detail 領域に、弱い階層で表示する
          （Meaning body でも Fact でも Premium seam でもない）。描画条件は既存の
          recommendation_meta analytics event と同じ（rankTitle && rankBody）にして、
          計測される exposure が常に visible DOM と一致するようにする。event/CardId/
          payload は不変。 */}
      {personalContextEnabled && recommendationMeta?.rankTitle && recommendationMeta?.rankBody ? (
        <RecommendationMetaSection recommendationMeta={recommendationMeta} />
      ) : null}

      {/* Deep Dive Q&A。readiness/Fact選択/Source選択はすべてBackend Authority
          (POST /api/deep-dive/ask/)。Frontend側でreadinessを先読みして表示可否を
          判断しない(質問してみるまでnot_readyかどうかは分からない扱いにする)ため、
          factSectionの有無に関わらず常に表示する。 */}
      <ShrineDeepDivePrompt shrineId={cardProps.shrineId} />

      {resolvedSaveActionNode ? (
        <section className="pt-4">
          <div className="overflow-hidden rounded-[var(--kt-radius-card)] border border-[var(--kt-color-saved-border)] bg-[var(--kt-color-surface-default)]">
            <div className="space-y-2 p-4">
              {resolvedSaveActionNode}
              <p className="text-xs leading-5 text-[var(--kt-color-text-secondary)]">あとで記録から見返せます</p>
              <Link
                href="/favorites"
                className="inline-flex items-center text-sm font-semibold text-[var(--kt-color-saved-text)] hover:underline"
              >
                保存した神社を見る
              </Link>

              {favoriteNoticeState === "saved" ? (
                <p className="text-xs font-semibold text-[var(--kt-color-saved-text)]">{FAVORITE_LABELS.saved}</p>
              ) : null}

              {favoriteNoticeState === "removed" ? (
                <p className="text-xs font-semibold text-[var(--kt-color-text-secondary)]">{FAVORITE_LABELS.removed}</p>
              ) : null}
            </div>

            <div className="border-t border-[var(--kt-color-border-default)] p-4">
              <div className="space-y-2">
                {hasVisitHistory ? (
                  <div className="rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-status-success-border)] bg-[var(--kt-color-status-success-surface)] p-3">
                    <p className="text-sm font-semibold text-[var(--kt-color-status-success)]">参拝を記録しました</p>
                    <p className="mt-1 text-xs text-[var(--kt-color-text-secondary)]">次回の相談で、前回の行動として振り返れます。</p>
                  </div>
                ) : (
                  <p className="text-xs leading-5 text-[var(--kt-color-text-muted)]">参拝後に記録できます</p>
                )}

                {hasVisitHistory ? (
                  <ShrineReflectionPrompt
                    shrineId={cardProps.shrineId}
                    historyTheme={historyTheme}
                    threadId={tid != null ? String(tid) : null}
                    ctx={ctx}
                    accessLevel={accessLevel}
                    analyticsProvenance={analyticsProvenance}
                    recommendationInstanceId={recommendationInstanceId}
                  />
                ) : null}

                {visitError ? (
                  <div className="rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-status-error)] bg-[var(--kt-color-surface-default)] p-3">
                    <p className="text-sm font-semibold text-[var(--kt-color-status-error)]">参拝記録に失敗しました</p>
                  </div>
                ) : null}

                {!hasVisitHistory ? (
                  <button
                    type="button"
                    disabled={visitSubmitting}
                    onClick={async () => {
                      if (visitSubmittingRef.current) return;
                      visitSubmittingRef.current = true;
                      setVisitSubmitting(true);
                      setVisitError(false);
                      try {
                        await addVisit(cardProps.shrineId, tid);
                        // PR-C (docs/analytics/compass-analytics-contract.md):
                        // only "compass" is distinguished; concierge/map/direct
                        // keep the existing "shrine_detail" value unchanged.
                        trackSearchEvent("visit_done", {
                          source: ctx === "compass" ? "compass" : "shrine_detail",
                          shrineId: cardProps.shrineId,
                          threadId: tid != null ? String(tid) : undefined,
                          historyTheme: historyTheme ?? undefined,
                          accessLevel,
                          mode: ctx === "concierge" ? "need" : undefined,
                          recommendationInstanceId,
                          ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
                        });
                        const now = new Date().toISOString();
                        setVisitSummary((current) => ({
                          visitCount: current.visitCount + 1,
                          latestVisitedAt: now,
                        }));
                      } catch {
                        setVisitError(true);
                      } finally {
                        visitSubmittingRef.current = false;
                        setVisitSubmitting(false);
                      }
                    }}
                    className="w-full rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 py-2 text-sm font-semibold text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)] disabled:opacity-60"
                  >
                    {visitSubmitting ? "記録中..." : "参拝しました"}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {showGoshuinSection ? (
        <section id="goshuins">
          <PublicGoshuinSection
            items={publicGoshuinsPreview}
            addGoshuinHref={addGoshuinHref}
            sendingLabel={undefined}
            limit={3}
            seeAllHref={publicGoshuinsViewAllHref ? publicGoshuinsViewAllHref : null}
            seeAllLabel="すべて見る"
          />
        </section>
      ) : null}

      {!hasSections ? (
        <div className="space-y-2">
          <DetailDisclosureBlock title="ご利益" summary={benefitSummary} defaultOpen={false}>
            {benefitTagObjs.length ? (
              <div className="flex flex-wrap gap-1">
                {benefitTagObjs.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center rounded-[var(--kt-radius-pill)] bg-[var(--kt-color-background-subtle)] px-2 py-0.5 text-xs text-[var(--kt-color-text-secondary)]"
                  >
                    {t.label}
                  </span>
                ))}
              </div>
            ) : benefitLabels.length ? (
              <div className="flex flex-wrap gap-1">
                {benefitLabels.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center rounded-[var(--kt-radius-pill)] bg-[var(--kt-color-background-subtle)] px-2 py-0.5 text-xs text-[var(--kt-color-text-secondary)]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--kt-color-text-muted)]">ご利益情報は準備中です。</p>
            )}
          </DetailDisclosureBlock>
        </div>
      ) : null}
    </article>
  );
}
