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
import { ShrineDeityNames, ShrineHistoryPanel } from "@/components/shrine/detail/ShrineFactSection";
import ShrineHighlightSection from "@/components/shrine/detail/ShrineHighlightSection";
import { RecommendationMetaSection } from "@/components/shrine/detail/RecommendationMetaSection";
import ShrineDetailHeroCard from "@/components/shrine/detail/ShrineDetailHeroCard";
import DetailDisclosureBlock from "@/components/shrine/DetailDisclosureBlock";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  SHRINE_DETAIL_DEFAULT_TAB,
  SHRINE_DETAIL_TAB_PANEL_ATTR,
  SHRINE_DETAIL_TABS,
  ShrineDetailTabsContext,
  findShrineDetailTabFor,
  isShrineDetailTabValue,
  type ShrineDetailTabValue,
} from "@/components/shrine/detail/shrineDetailTabsContext";
import { MessageCircle } from "lucide-react";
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

// 「ご縁」タブの最初に置く、この神社の意味（有効な個人の文脈があり、Premium のときだけ）。
function ShrineDetailPersonalMeaningLead(props: {
  heroMeaningCopy?: string | null;
  hasPersonalContext: boolean;
  isPremiumActive: boolean;
}) {
  const resolvedHeroMeaningCopy = props.heroMeaningCopy?.trim() || null;
  if (!props.hasPersonalContext || !props.isPremiumActive || !resolvedHeroMeaningCopy) return null;

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--kt-color-text-muted)]">この神社の意味</p>
      <p className="text-[15px] leading-7 text-[var(--kt-color-text-primary)]">{resolvedHeroMeaningCopy}</p>
    </div>
  );
}

// 有効な個人の文脈が無いときの「ご縁」タブ（承認記録 §12 D5。文言は承認済みのもの）。
function ShrineDetailGoenEmptyState() {
  return (
    <div data-testid="shrine-detail-goen-empty" className="space-y-3 py-2">
      <h2 className="font-[family-name:var(--kt-world-font-display)] text-xl font-semibold text-[var(--kt-color-text-primary)]">
        神社とのご縁
      </h2>
      <p className="text-sm leading-7 text-[var(--kt-color-text-secondary)]">
        相談を通じて、この神社との接点を探すことができます。
      </p>
      <Link
        href="/concierge"
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--kt-radius-panel)] bg-[var(--kt-color-action-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--kt-color-text-inverse)] hover:bg-[var(--kt-color-action-primary-hover)]"
      >
        相談する
      </Link>
    </div>
  );
}

// 概要タブの1行（左に項目名、右に中身）。カードで囲まず、区切り線で並べる（承認記録 §12 D4）。
function OverviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-[var(--kt-color-border-default)] py-4 first:border-t-0 first:pt-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <dt className="pt-1 text-sm font-semibold text-[var(--kt-color-action-primary)]">{label}</dt>
      <dd className="min-w-0 text-sm leading-6 text-[var(--kt-color-text-secondary)]">{children}</dd>
    </div>
  );
}

function TabEmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-sm leading-6 text-[var(--kt-color-text-muted)]">{children}</p>;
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
  representativePhoto = null,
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
  routeActionNode = null,
  actionState,
  directionSupportCopy = null,
  factSection = null,
  highlightSection = null,
  guestMode,
  hasPersonalContext,
}: {
  cardProps: ShrineCardAdapterProps;
  heroImageUrl?: string | null;
  representativePhoto?: import("@/lib/api/types").RepresentativePhoto | null;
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
  // 経路を開くリンク（page 側で GoogleMapRouteLink を作って渡す）。見出しの面のすぐ下に置く（§12 D2）。
  routeActionNode?: React.ReactNode;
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
  const hasPremiumSections = premiumSections.length > 0;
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

  // 承認記録 §12 D6・補足判断：登録済みで公開対象のご利益は、推薦の文脈に関係なく概要タブにすべて出す
  // （件数の上限や「など」での省略はしない）。どのご利益を出すかの選び方は今までどおり。
  const benefitChipLabels =
    benefitTagObjs.length > 0
      ? benefitTagObjs.map((t) => ({ key: String(t.id), label: t.label })).filter((t) => Boolean(t.label))
      : benefitLabels.map((label) => ({ key: label, label }));

  // 4タブ（§12 D1）。最初は概要。個人向けの表示の計測（card_view）は、ご縁タブを開いて
  // 実際に見えたときだけ送る（計測される表示と見えている DOM を一致させる）。
  const [activeTab, setActiveTab] = useState<ShrineDetailTabValue>(SHRINE_DETAIL_DEFAULT_TAB);
  const [goenTabOpened, setGoenTabOpened] = useState(false);
  const selectTab = React.useCallback((value: ShrineDetailTabValue) => {
    setActiveTab(value);
    if (value === "goen") setGoenTabOpened(true);
  }, []);
  const tabsContextValue = useMemo(() => ({ activeTab, selectTab }), [activeTab, selectTab]);
  const [questionOpen, setQuestionOpen] = useState(false);

  // #id 付きで開いたとき（由緒・歴史や見どころへの直リンク）は、その行き先のタブを開く。
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.hash) return;
    let targetId = "";
    try {
      targetId = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const targetTab = findShrineDetailTabFor(document.getElementById(targetId));
    if (!targetTab || targetTab === SHRINE_DETAIL_DEFAULT_TAB) return;
    selectTab(targetTab);
    window.requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ block: "start" }));
  }, [selectTab]);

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

  const personalCardsVisible = personalContextEnabled && goenTabOpened;

  useEffect(() => {
    if (personalCardsVisible && hasContextReasonSections) {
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

    if (personalCardsVisible) freeMeaningBlockCardIds.forEach((cardId) => {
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

    if (personalCardsVisible && hasPremiumSections) {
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

    if (personalCardsVisible) premiumMeaningBlockCardIds.forEach((cardId) => {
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

    if (personalCardsVisible && recommendationMeta?.rankTitle && recommendationMeta?.rankBody) {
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

    if (personalCardsVisible && stateDelta && previousComparisonVisibility !== "hidden") {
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
    personalCardsVisible,
    historyTheme,
  ]);

  // 見どころのリンク・表示の計測に使う神社id（Highlights PR-5）
  const highlightShrineId = typeof cardProps.shrineId === "number" ? cardProps.shrineId : null;

  // Determine if after-visit copy should be shown
  const showAfterVisitCopy =
    actionState === "visited" || actionState === "reflected";

  // ShrineDetailStateDeltaSection only if actionState is "visited" or "reflected"
  const showStateDeltaSection = showAfterVisitCopy;

  const deities = factSection?.deities ?? [];
  const histories = factSection?.histories ?? [];
  const hasHighlights = (highlightSection?.items.length ?? 0) > 0;
  const address = cardProps.address?.trim() || null;

  const visitBlock = (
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
    </div>
  );

  const visitButton = !hasVisitHistory ? (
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
      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-strong)] bg-transparent px-4 py-2.5 text-sm font-semibold text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)] disabled:opacity-60"
    >
      {visitSubmitting ? "記録中..." : "参拝しました"}
    </button>
  ) : null;

  const heroActions =
    routeActionNode || resolvedSaveActionNode ? (
      <div className="space-y-2">
        <div className="flex items-stretch gap-2">
          {routeActionNode ? <div className="min-w-0 flex-[2]">{routeActionNode}</div> : null}
          {resolvedSaveActionNode ? (
            <div className={routeActionNode ? "w-11 shrink-0 sm:w-auto sm:flex-1" : "w-full"}>{resolvedSaveActionNode}</div>
          ) : null}
        </div>

        {resolvedSaveActionNode ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-[var(--kt-color-text-muted)]">
            <span>お気に入りから見返せます</span>
            <Link href="/favorites" className="font-semibold text-[var(--kt-color-saved-text)] hover:underline">
              保存した神社を見る
            </Link>
          </p>
        ) : null}

        {favoriteNoticeState === "saved" ? (
          <p className="text-xs font-semibold text-[var(--kt-color-saved-text)]">{FAVORITE_LABELS.saved}</p>
        ) : null}

        {favoriteNoticeState === "removed" ? (
          <p className="text-xs font-semibold text-[var(--kt-color-text-secondary)]">{FAVORITE_LABELS.removed}</p>
        ) : null}
      </div>
    ) : null;

  return (
    <article className="space-y-5">
      {/* 見出しの面：題名はここだけ。経路とお気に入りはすぐ下（承認記録 §12 D2・D3）。 */}
      <ShrineDetailHeroCard title={cardProps.title} address={address} imageUrl={heroImageUrl} photo={representativePhoto} actions={heroActions} />

      {directionSupportCopy ? (
        <div className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] px-4 py-3">
          <p className="text-xs leading-5 text-[var(--kt-color-text-muted)]">{directionSupportCopy}</p>
        </div>
      ) : null}

      <ShrineDetailTabsContext.Provider value={tabsContextValue}>
        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            if (isShrineDetailTabValue(value)) selectTab(value);
          }}
          className="gap-0"
        >
          <TabsList className="h-auto w-full justify-between rounded-none border-b border-[var(--kt-color-border-default)] bg-transparent p-0 text-[var(--kt-color-text-muted)]">
            {SHRINE_DETAIL_TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="relative h-auto min-h-[44px] flex-1 rounded-none border-0 border-b-2 border-transparent bg-transparent px-1 py-2.5 text-sm font-semibold text-[var(--kt-color-text-muted)] shadow-none hover:text-[var(--kt-color-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--kt-color-action-primary)] data-[state=active]:border-[var(--kt-color-action-primary)] data-[state=active]:bg-transparent data-[state=active]:text-[var(--kt-color-action-primary)] data-[state=active]:shadow-none dark:text-[var(--kt-color-text-muted)] dark:data-[state=active]:border-[var(--kt-color-action-primary)] dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-[var(--kt-color-action-primary)] sm:text-base"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* 開いていないタブも DOM に残し（forceMount）、hidden 属性で隠す。由緒・歴史と見どころの
              間の #id リンクの行き先を失わないため。隠れている間は IntersectionObserver も反応しない。 */}
          <TabsContent
            value="overview"
            forceMount
            {...{ [SHRINE_DETAIL_TAB_PANEL_ATTR]: "overview" }}
            hidden={activeTab !== "overview"}
            className="pt-4"
          >
            <dl>
              {deities.length > 0 ? (
                <OverviewRow label="御祭神">
                  <ShrineDeityNames deities={deities} />
                </OverviewRow>
              ) : null}

              {address ? (
                <OverviewRow label="所在地">
                  <p className="text-[var(--kt-color-text-primary)]">{address}</p>
                </OverviewRow>
              ) : null}

              <OverviewRow label="ご利益">
                {benefitChipLabels.length > 0 ? (
                  <ul className="flex flex-wrap gap-2">
                    {benefitChipLabels.map((benefit) => (
                      <li
                        key={benefit.key}
                        className="inline-flex items-center rounded-[var(--kt-radius-pill)] bg-[var(--kt-color-background-subtle)] px-3 py-1 text-sm text-[var(--kt-color-text-secondary)]"
                      >
                        {benefit.label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[var(--kt-color-text-muted)]">ご利益情報は準備中です。</p>
                )}
              </OverviewRow>

              {showGoshuinSection ? (
                <div id="goshuins" className="scroll-mt-24">
                  <OverviewRow label="公開御朱印">
                    <PublicGoshuinSection
                      variant="plain"
                      items={publicGoshuinsPreview}
                      addGoshuinHref={addGoshuinHref}
                      sendingLabel={undefined}
                      limit={3}
                      seeAllHref={publicGoshuinsViewAllHref ? publicGoshuinsViewAllHref : null}
                      seeAllLabel="すべて見る"
                    />
                  </OverviewRow>
                </div>
              ) : null}
            </dl>
          </TabsContent>

          <TabsContent
            value="history"
            forceMount
            {...{ [SHRINE_DETAIL_TAB_PANEL_ATTR]: "history" }}
            hidden={activeTab !== "history"}
            className="pt-5"
          >
            {histories.length > 0 ? (
              <ShrineHistoryPanel histories={histories} shrineId={highlightShrineId} />
            ) : (
              <TabEmptyNote>由緒・歴史の情報は準備中です。</TabEmptyNote>
            )}
          </TabsContent>

          <TabsContent
            value="highlights"
            forceMount
            {...{ [SHRINE_DETAIL_TAB_PANEL_ATTR]: "highlights" }}
            hidden={activeTab !== "highlights"}
            className="pt-5"
          >
            {highlightSection && hasHighlights ? (
              <ShrineHighlightSection section={highlightSection} shrineId={highlightShrineId} variant="plain" />
            ) : (
              <TabEmptyNote>見どころの情報は準備中です。</TabEmptyNote>
            )}
          </TabsContent>

          <TabsContent
            value="goen"
            forceMount
            {...{ [SHRINE_DETAIL_TAB_PANEL_ATTR]: "goen" }}
            hidden={activeTab !== "goen"}
            className="space-y-6 pt-5"
          >
            {personalContextEnabled ? (
              <>
                <ShrineDetailPersonalMeaningLead
                  heroMeaningCopy={heroMeaningCopy}
                  hasPersonalContext={personalContextEnabled}
                  isPremiumActive={isPremiumActive}
                />

                {showStateDeltaSection ? (
                  <ShrineDetailStateDeltaSection stateDelta={stateDelta} isPremiumActive={isPremiumActive} />
                ) : null}

                {hasContextReasonSections ? <ShrineDetailSections sections={contextReasonSections} /> : null}

                {personalMeaningVisibility === "visible" && hasPremiumSections ? (
                  <ShrineDetailSections sections={premiumSections} />
                ) : null}

                {personalMeaningVisibility === "teaser" && hasPremiumSections ? (
                  <PremiumUpgradePrompt
                    shrineId={cardProps.shrineId}
                    ctx={ctx}
                    tid={tid}
                    historyTheme={historyTheme}
                    gatedSemanticCardIds={premiumMeaningBlockCardIds}
                    guestMode={guestMode}
                  />
                ) : null}

                {/* recommendation_meta（PR-N3b）: Meaning のあとに弱い階層で置く。描画条件は
                    recommendation_meta の card_view と同じ（rankTitle && rankBody）。 */}
                {recommendationMeta?.rankTitle && recommendationMeta?.rankBody ? (
                  <RecommendationMetaSection recommendationMeta={recommendationMeta} />
                ) : null}

                {!hasContextReasonSections && !hasPremiumSections ? <ShrineDetailGoenEmptyState /> : null}
              </>
            ) : (
              <ShrineDetailGoenEmptyState />
            )}
          </TabsContent>
        </Tabs>
      </ShrineDetailTabsContext.Provider>

      {/* タブの外の共通の操作：神社への質問と参拝の記録（承認記録 §12 D7）。 */}
      <section aria-label="この神社への操作" className="space-y-3 border-t border-[var(--kt-color-border-default)] pt-5">
        {showAfterVisitCopy ? (
          <div className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-status-success-border)] bg-[var(--kt-color-surface-default)] p-3">
            <p className="text-sm font-semibold text-[var(--kt-color-status-success)]">参拝お疲れさまでした</p>
            <p className="mt-1 text-xs text-[var(--kt-color-text-secondary)]">
              あなたの参拝が記録されました。次回の相談で前回の行動として振り返ることができます。
            </p>
          </div>
        ) : null}

        <div className={visitButton ? "grid gap-2 sm:grid-cols-2" : "grid gap-2"}>
          <button
            type="button"
            aria-expanded={questionOpen}
            aria-controls="shrine-detail-question"
            onClick={() => setQuestionOpen((open) => !open)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-strong)] bg-transparent px-4 py-2.5 text-sm font-semibold text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)]"
          >
            <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
            この神社について質問する
          </button>
          {visitButton}
        </div>

        {/* Deep Dive Q&A。readiness/Fact選択/Source選択はすべてBackend Authority
            (POST /api/deep-dive/ask/)。表示可否を先読みしない。 */}
        <div id="shrine-detail-question" hidden={!questionOpen}>
          {questionOpen ? <ShrineDeepDivePrompt shrineId={cardProps.shrineId} /> : null}
        </div>

        {visitBlock}
      </section>
    </article>
  );
}
