import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import type { Shrine } from "@/lib/api/shrines";
import type { ConciergeBreakdown } from "@/lib/api/concierge";
import { getConciergeThreadServer, getConciergeThreadsServer } from "@/lib/api/concierge.server";
import { getBillingStatusServer } from "@/lib/api/billing.server";
import { getShrineDetailServer } from "@/lib/api/shrines.server";
import { fetchPublicGoshuinsForShrineServer } from "@/lib/api/publicGoshuins.server";
import { getShrineFavoriteInitialState } from "@/lib/server/favorites.server";

import { serverLog } from "@/lib/server/logging";
import { gmapsDirUrl } from "@/lib/maps";
import { toValidDestinationCoords } from "@/lib/maps/destinationContract";
import { buildShrineHref } from "@/lib/nav/buildShrineHref";
import { buildShrineClose } from "@/lib/navigation/shrineClose";
import { buildDeepReason } from "@/lib/concierge/buildDeepReason";
import { buildRecommendationReasonViewModel } from "@/lib/concierge/buildRecommendationReasonViewModel";
import { buildShrineDetailModel } from "@/lib/shrine/buildShrineDetailModel";
import {
  SHRINE_DETAIL_GENERIC_METADATA,
  buildShrineDetailMetadata,
} from "@/lib/shrine/buildShrineDetailMetadata";
import type { NarrativeFallback } from "@/lib/concierge/narrative/types";
import {
  pickExplanationPayloadFromThread,
  type PickedExplanationPayload,
} from "@/lib/concierge/pickExplanationPayloadFromThread";
import { pickBreakdownFromThread } from "@/lib/concierge/pickBreakdownFromThread";
import { pickReasonFromThread } from "@/lib/concierge/pickReasonFromThread";

import { pickModeFromThread } from "@/lib/concierge/pickModeFromThread";

import { ShrineDetailToast } from "@/components/shrine/ShrineDetailToast";
import { ShrineDetailViewTracker } from "@/components/shrine/ShrineDetailViewTracker";
import ShrineSaveButton from "@/components/shrine/ShrineSaveButton";
import GoogleMapRouteLink from "@/components/shrine/GoogleMapRouteLink";
import { MapPin } from "lucide-react";
import ShrineDetailShell from "@/components/shrine/ShrineDetailShell";
import ShrineDetailArticle from "@/components/shrine/detail/ShrineDetailArticle";
import ScrollToTopOnMount from "@/components/navigation/ScrollToTopOnMount";
import ShrineDetailLoading from "./loading";

import { getBenefitLabels } from "@/lib/shrine/getBenefitLabels";
import {
  buildNeedPrimaryShortCopy,
  isNeedDisplayTag,
  type NeedDisplayTag,
  type ShrineTone,
} from "@/features/concierge/copy/needDisplayCopy";

import { fetchShrineMeaningPayloadV2Server } from "@/lib/api/shrineMeaning.server";
import { collectMatchedBenefitNames } from "../../../../../../packages/shared/recommendationReasonAuthority";

import { buildPreviousConsultationSummary } from "@/lib/concierge/buildPreviousConsultationSummary";
import { compareState } from "@/lib/concierge/compareState";
import type { StateDelta } from "@/lib/concierge/stateComparison";
import { parseDirectionRouteContext } from "@/lib/analytics/directionRouteContext";
import { normalizeRecommendationReasonV4Detail } from "@/lib/shrine/buildShrineDetailReasonV4Sections";
import {
  normalizeRecommendationInstanceId,
  recommendationAnalyticsProvenance,
} from "../../../../../../packages/shared/recommendationAnalyticsProvenance";

function normalizeCtx(v?: string | null): "map" | "concierge" | "compass" | null {
  return v === "map" || v === "concierge" || v === "compass" ? v : null;
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{
    ctx?: string;
    tid?: string;
    recommendation_instance_id?: string;
    recommendation_rank?: string;
    direction_matched?: string;
    direction_position?: string;
  }>;
};

type RecommendationReasonDetailInput = NonNullable<
  Parameters<typeof buildShrineDetailModel>[0]["recommendationReasonDetail"]
>;

type RecommendationReasonDetailBuildArgs = {
  shrineName: string;
  shrineBenefitLabels?: string[];
  shrineFeatureLabels?: string[];
  conciergeBreakdown: ConciergeBreakdown | null;
  conciergeReason: string | null;
  conciergeExplanationPayload: PickedExplanationPayload | null;
  conciergeMode: "need" | "compat" | null;
  recommendation: Record<string, any> | null;
};

function resolvePrimaryTagFromConcierge(args: {
  primaryReasonLabel?: string | null;
  fallbackTags?: string[] | null;
}): NeedDisplayTag | null {
  const primaryReasonLabel = (args.primaryReasonLabel ?? "").trim();
  const fallbackTags = Array.isArray(args.fallbackTags) ? args.fallbackTags : [];

  if (isNeedDisplayTag(primaryReasonLabel)) {
    return primaryReasonLabel;
  }

  if (fallbackTags.includes("courage")) return "courage";
  if (fallbackTags.includes("money")) return "money";
  if (fallbackTags.includes("career")) return "career";
  if (fallbackTags.includes("mental")) return "mental";
  if (fallbackTags.includes("rest")) return "rest";
  if (fallbackTags.includes("love")) return "love";
  if (fallbackTags.includes("study")) return "study";

  return null;
}

function resolveShrineToneForNarrativeFallback(shrineName: string): ShrineTone {
  const normalizedName = shrineName.replace(/\s+/g, "").trim();

  if (normalizedName.includes("三峯")) return "strong";
  if (normalizedName.includes("伊勢神宮") || normalizedName.includes("内宮")) return "quiet";
  if (normalizedName.includes("乃木")) return "tight";

  return "neutral";
}


export function buildRecommendationReasonDetailInput(
  args: RecommendationReasonDetailBuildArgs,
): {
  recommendationReasonDetail: RecommendationReasonDetailInput | null;
  conciergeDeepReason: NarrativeFallback | null;
} {
  const primaryReasonLabel = args.conciergeExplanationPayload?.primary_reason?.label ?? null;
  const fallbackTags = args.conciergeBreakdown?.matched_need_tags ?? [];
  const primaryTag = resolvePrimaryTagFromConcierge({
    primaryReasonLabel,
    fallbackTags,
  });
  const rawReason = args.conciergeExplanationPayload?.original_reason?.trim() || args.conciergeReason?.trim() || null;
  const shrineTone = resolveShrineToneForNarrativeFallback(args.shrineName);
  const fallbackShort = buildNeedPrimaryShortCopy({
    primaryTag,
    shrineTone,
    fallbackText: rawReason,
  });

  const reasonVm = buildRecommendationReasonViewModel({
    rec: {
      display_name: args.shrineName,
      name: args.shrineName,
      breakdown: args.conciergeBreakdown ?? null,
      fallback_mode: args.recommendation?.fallback_mode ?? null,
      distance_m: args.recommendation?.distance_m ?? null,
      popular_score: args.recommendation?.popular_score ?? null,
      astro_elements: args.recommendation?.astro_elements ?? null,
      astro_priority: args.recommendation?.astro_priority ?? null,
      reason_facts: args.recommendation?.reason_facts ?? null,
    },
    index: typeof args.recommendation?.rank === "number" ? Math.max(args.recommendation.rank - 1, 0) : 0,
    mode: args.conciergeMode ?? "need",
    needTags: fallbackTags,
    shrineBenefitLabels: args.shrineBenefitLabels ?? [],
    shrineFeatureLabels: args.shrineFeatureLabels ?? [],
  });

  // conciergeDeepReason is a NarrativeFallback for missing detail fields only.
  // Primary source is recommendationReasonDetail from reasonVm.detail.
  // Use this fallback only when detail values are absent.
  const conciergeDeepReason = buildDeepReason({
    shrineName: args.shrineName,
    primaryTag,
    rawReason,
    fallbackShort,
    shrineTone,
  });

  const recommendationReasonDetail: RecommendationReasonDetailInput = {
    heroMeaningCopy: reasonVm.detail.heroMeaningCopy ?? null,
    consultationSummary: reasonVm.detail.consultationSummary ?? conciergeDeepReason?.interpretation ?? null,
    shrineMeaning: reasonVm.detail.shrineMeaning ?? conciergeDeepReason?.shrineMeaning ?? null,
    actionMeaning: reasonVm.detail.actionMeaning ?? conciergeDeepReason?.action ?? null,
  };
  return {
    recommendationReasonDetail,
    conciergeDeepReason,
  };
}

// Page本体と同じ getShrineDetailServer（cache: "no-store"）だけを使う。metadata専用endpoint・
// React.cache()・unstable_cache()・force-cache等の共有キャッシュは追加しない。
// 取得失敗時もPage本体のerror behaviorは変更せず、metadataだけをfail-safeなgenericへ倒す。
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const numericId = Number(id);

  // 不正IDでは不要なAPI requestを発生させない（Page本体の不正ID判定と同じ条件）。
  if (!Number.isFinite(numericId) || numericId <= 0) {
    return SHRINE_DETAIL_GENERIC_METADATA;
  }

  let shrine: Shrine | null;
  try {
    shrine = await getShrineDetailServer(numericId);
  } catch {
    return SHRINE_DETAIL_GENERIC_METADATA;
  }

  if (!shrine) {
    return SHRINE_DETAIL_GENERIC_METADATA;
  }

  return buildShrineDetailMetadata(shrine);
}

// Page 自体は何も await せず、Suspense 境界だけを即座に返す。
// params / searchParams の解決・server fetch・model 構築はすべて
// ShrineDetailContent（境界の内側）に置き、その間は Route loading と同じ
// skeleton を出す（docs/audit/shrine-detail-transition-flash.md）。
// ShrineDetailContent の中身は従来の Page 本体そのまま。
export default function Page({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<ShrineDetailLoading />}>
      <ShrineDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ShrineDetailContent({ params, searchParams }: Props) {

  const { id } = await params;
  const sp = (await searchParams) ?? {};
  const ctx = normalizeCtx(sp?.ctx ?? null);
  const tid = sp?.tid ?? null;
  const compassRecommendationInstanceId =
    ctx === "compass" ? normalizeRecommendationInstanceId(sp.recommendation_instance_id) : null;
  const parsedCompassRank = ctx === "compass" ? Number(sp.recommendation_rank) : NaN;
  const compassRecommendationRank =
    Number.isInteger(parsedCompassRank) && parsedCompassRank > 0 ? parsedCompassRank : null;
  // downstreamCtx feeds only non-action rendering (close link, buildShrineDetailModel).
  // Favorite/Visit/Reflection (PR-C) and route (PR5) action boundaries each
  // receive the full, un-nulled ctx explicitly at their own call sites below --
  // they do not read downstreamCtx.
  const downstreamCtx = ctx === "compass" ? null : ctx;
  const directionRouteContext = parseDirectionRouteContext(sp);

  const hideActions = false;
  const close = buildShrineClose({ ctx: downstreamCtx, tid });

  const numericId = Number(id);
  if (!Number.isFinite(numericId) || numericId <= 0) {
    return (
      <main className="mx-auto max-w-md space-y-6 p-4">
        <div className="rounded-xl border bg-[var(--kt-color-surface-default)] p-4 text-center text-sm">不正な神社IDです。</div>
        <Link href="/map" className="inline-flex items-center text-sm text-[var(--kt-color-action-primary)] hover:underline">
          ← 地図に戻る
        </Link>
      </main>
    );
  }

  const qs = new URLSearchParams();
  if (ctx) qs.set("ctx", ctx);
  if (tid) qs.set("tid", String(tid));
  if (compassRecommendationInstanceId) qs.set("recommendation_instance_id", compassRecommendationInstanceId);
  if (compassRecommendationRank) qs.set("recommendation_rank", String(compassRecommendationRank));
  const query = Object.fromEntries(qs.entries());

  let shrine: Shrine | null;
  try {
    shrine = await getShrineDetailServer(numericId);
  } catch (e) {
    serverLog("error", "GET_SHRINE_FAILED", {
      shrineId: numericId,
      message: e instanceof Error ? e.message : String(e),
    });
    shrine = null;
  }

  if (!shrine) {
    return (
      <ShrineDetailShell
        title="神社の詳細"
        subtitle={null}
        close={close}
        ctx={downstreamCtx}
        tid={tid}
        addGoshuinHref={null}
        saveAction={null}
        googleDirHref={null}
        googleDirFallbackText="神社情報が見つからなかったため、経路案内を表示できません。"
        hideActions={hideActions}
      >
        <div className="rounded-2xl border bg-[var(--kt-color-surface-default)] p-4 text-sm text-[var(--kt-color-text-secondary)]">
          神社の詳細情報が見つかりませんでした。
        </div>
      </ShrineDetailShell>
    );
  }

  const s = shrine;
  const pageTitle = (s.name_jp ?? "").trim() || `神社 #${numericId}`;
  // destination座標の有効判定は destinationContract.ts の共通契約へ寄せる
  // （number / finite / WGS84値域）。APIがstringで返す場合があるためNumber()で
  // 数値化してから渡す。座標が無効ならCTAを出さない（住所や名前へは落とさない）。
  const destCoords = toValidDestinationCoords({
    lat: Number(s.latitude ?? NaN),
    lng: Number(s.longitude ?? NaN),
  });

  const googleDirHref = destCoords ? gmapsDirUrl({ dest: destCoords, mode: "walk" }) : null;
  const nextPath = buildShrineHref(numericId, { query: Object.keys(query).length ? query : undefined });

  const addQ = new URLSearchParams();
  addQ.set("shrine", String(numericId));
  addQ.set("shrine_id", String(numericId));
  addQ.set("from", nextPath);
  if (ctx) addQ.set("ctx", ctx);
  if (tid) addQ.set("tid", String(tid));

  const addGoshuinHref = `/goshuin/new?${addQ.toString()}`;
  const shrineBenefitLabels = getBenefitLabels(s);
  const shrineFeatureLabels: string[] = [];

  const billingStatus = await getBillingStatusServer();
  const isPremiumActive = billingStatus.plan === "premium" && billingStatus.is_active === true;


  const { guestMode, ...initialFavorite } = await getShrineFavoriteInitialState(numericId);

  let publicGoshuins: Awaited<ReturnType<typeof fetchPublicGoshuinsForShrineServer>>;
  try {
    publicGoshuins = await fetchPublicGoshuinsForShrineServer(numericId);
  } catch (e) {
    serverLog("warn", "GET_PUBLIC_GOSHUINS_FAILED", {
      shrineId: numericId,
      message: e instanceof Error ? e.message : String(e),
    });
    publicGoshuins = [];
  }

  const signals = {
    publicGoshuinsCount: publicGoshuins.length,
  } satisfies NonNullable<Parameters<typeof buildShrineDetailModel>[0]["signals"]>;

  let conciergeBreakdown: ConciergeBreakdown | null = null;
  let conciergeReason: string | null = null;
  let conciergeExplanationPayload: PickedExplanationPayload | null = null;
  let conciergeMode: "need" | "compat" | null = null;

  let recommendationRankExplanation: {
    version: number;
    summary?: string;
    primary_axis?: string;
    primary_axis_ja?: string;
    primary_label?: string | null;
    primary_label_ja?: string | null;
  } | null = null;

  let recommendationRankComparison: {
    version: number;
    rank?: number;
    is_top?: boolean;
    top_name?: string | null;
    gap_from_top?: number;
    comparison_summary?: string | null;
  } | null = null;

  let stateDelta: StateDelta | null = null;
  
  let selectedRecommendation: Record<string, any> | null = null;
  // actionState will be set after selectedRecommendation is determined

  if (ctx === "concierge" && tid) {
    try {
      const thread = await getConciergeThreadServer(String(tid));
      if (thread) {
        conciergeBreakdown = pickBreakdownFromThread(thread, numericId);
        conciergeReason = pickReasonFromThread(thread, numericId);
        conciergeExplanationPayload = pickExplanationPayloadFromThread(thread, numericId);
        conciergeMode = pickModeFromThread(thread);

        const recommendation = (thread.recommendations ?? []).find((r) => Number(r?.shrine_id ?? r?.id) === numericId);
        selectedRecommendation = recommendation ?? null;

        recommendationRankExplanation = recommendation?.rank_explanation as typeof recommendationRankExplanation;
        recommendationRankComparison = recommendation?.rank_comparison as typeof recommendationRankComparison;

        const threads = await getConciergeThreadsServer();
        const currentThreadId = Number(tid);
        const currentIndex = threads.findIndex((t) => t != null && Number(t.id) === currentThreadId);
        const previousThread = currentIndex >= 0 ? (threads[currentIndex + 1] ?? null) : null;
        const previousThreadId = previousThread?.id ?? null;

        if (previousThreadId != null) {
          const previousThreadDetail = await getConciergeThreadServer(String(previousThreadId));
          const currentSummary = buildPreviousConsultationSummary(thread);
          const previousSummary = buildPreviousConsultationSummary(previousThreadDetail);
          stateDelta = compareState(previousSummary, currentSummary);
          serverLog("info", "SHRINE_DETAIL_PREVIOUS_THREAD_RESOLVED", {
            shrineId: numericId,
            tid,
            previousThreadId,
            hasPreviousThreadDetail: Boolean(previousThreadDetail),
            hasStateDelta: Boolean(stateDelta),
          });
        }
      }
    } catch (e) {
      serverLog("warn", "GET_CONCIERGE_THREAD_FAILED", {
        shrineId: numericId,
        tid,
        message: e instanceof Error ? e.message : String(e),
      });
      conciergeBreakdown = null;
      conciergeReason = null;
      conciergeExplanationPayload = null;
      conciergeMode = null;
      recommendationRankExplanation = null;
      recommendationRankComparison = null;
      stateDelta = null;
    }
  }

  // Set actionState after determining selectedRecommendation
  const actionState = selectedRecommendation?.action_state ?? null;
  const hasPersonalContext = ctx === "concierge" && selectedRecommendation != null;

  let conciergeDeepReason: NarrativeFallback | null = null;
  let recommendationReasonDetail: Parameters<typeof buildShrineDetailModel>[0]["recommendationReasonDetail"] = null;

  if (hasPersonalContext) {
    // detail を主、NarrativeFallback を従にするため、詳細表示用の輸送元をここに集約する。
    const shrineName = (s.name_jp ?? "").trim() || pageTitle;
    serverLog("info", "SHRINE_LABEL_INPUT", {
      shrineId: numericId,
      shrineName,
      shrineBenefitLabels,
      shrineFeatureLabels,
    });
    const builtReasonDetail = buildRecommendationReasonDetailInput({
      shrineName,
      shrineBenefitLabels,
      shrineFeatureLabels,
      conciergeBreakdown,
      conciergeReason,
      conciergeExplanationPayload,
      conciergeMode,
      recommendation: selectedRecommendation,
    });
    recommendationReasonDetail = builtReasonDetail.recommendationReasonDetail;
    conciergeDeepReason = builtReasonDetail.conciergeDeepReason;
  }

  // 相談から開いたときだけ、相談と一致したご利益の名前(「選ばれた背景」と同じ集め方)を意味の窓口へ渡す。
  // Backend は、神社が持っているご利益に入る最初の1つで「この場所が合う理由」などの文を作る。
  // 直接開いたとき・一致したご利益が無いときは渡さない(今までどおりの文)。
  const matchedBenefitNamesForMeaning =
    hasPersonalContext ? collectMatchedBenefitNames(selectedRecommendation?.reason_facts) : [];
  const shrineMeaningPayloadV2 = await fetchShrineMeaningPayloadV2Server(numericId, {
    matchedBenefitNames: matchedBenefitNamesForMeaning,
  });
  const historyThemeForAnalytics = shrineMeaningPayloadV2?.source?.historyTheme ?? null;

  // recommendation_reason_v4_detailはURL queryへ載せず、tidから再取得したselectedRecommendation
  // (Backend Runtime Snapshotに永続化済み)からそのまま読む。旧Threadにはfieldが存在しないため、
  // normalizeRecommendationReasonV4Detailが欠損・不正型を吸収してnullへfallbackする。
  const recommendationReasonV4Detail = normalizeRecommendationReasonV4Detail(
    selectedRecommendation?.recommendation_reason_v4_detail ?? null,
  );
  const analyticsProvenance = recommendationAnalyticsProvenance({
    primaryReasonSource:
      selectedRecommendation?.primary_reason_source ?? selectedRecommendation?._primary_reason_source,
    reasonFacts: selectedRecommendation?.reason_facts,
    actionSuggestionPreview: selectedRecommendation?.action_suggestion_v4_preview,
  });
  // Recommendation Instance Identity Contract
  // (docs/audit/recommendation-instance-identity-propagation.md): read-only, Backend
  // rid persisted on the thread snapshot. Direct detail access (no ctx=concierge && tid,
  // i.e. selectedRecommendation stays null) yields null here -- never synthesized.
  const conciergeRecommendationInstanceId = normalizeRecommendationInstanceId(
    selectedRecommendation?.recommendation_instance_id,
  );
  // PR-C (docs/analytics/compass-analytics-contract.md): the same merge
  // ShrineDetailViewTracker already used below, now also reaching the
  // Favorite/Visit/Reflection action boundary -- same-page-render (session/
  // navigation-level) attribution only, never synthesized across a later,
  // separate visit.
  const detailRecommendationInstanceId = compassRecommendationInstanceId ?? conciergeRecommendationInstanceId;

  const model = buildShrineDetailModel({
    shrine: s,
    shrineMeaningPayloadV2,
    publicGoshuins,
    conciergeBreakdown,
    conciergeReason,
    conciergeDeepReason,
    conciergeExplanationPayload,
    conciergeMode,
    recommendationReasonDetail,
    recommendationReasonV4Detail,
    // 同じ推薦(selectedRecommendation)の reason_facts。「選ばれた背景」と「この神社について」の出し分けに使う。
    recommendationReasonFacts: selectedRecommendation?.reason_facts ?? null,
    recommendationRankExplanation,
    recommendationRankComparison,
    actionState,
    ctx: downstreamCtx,
    tid,
    signals,
  });
  return (
    <>
      <ScrollToTopOnMount />
      <ShrineDetailViewTracker
        shrineId={numericId}
        ctx={ctx}
        tid={tid}
        analyticsProvenance={analyticsProvenance}
        recommendationInstanceId={detailRecommendationInstanceId}
        recommendationRank={compassRecommendationRank}
      />
      <ShrineDetailToast shrineId={numericId} />
      <ShrineDetailShell
        title={pageTitle}
        subtitle={null}
        close={close}
        shrineId={numericId}
        // 承認記録 §12 D2：題名は見出しの面の h1 だけに出し、経路とお気に入りは見出しの面の
        // すぐ下に置く。Shell の「操作」カードと題名は使わない（経路リンクは routeActionNode で渡す）。
        showHeaderTitle={false}
        ctx={ctx}
        tid={tid}
        addGoshuinHref={null}
        googleDirHref={null}
        saveAction={null}
        hideActions={hideActions}
      >
        <ShrineDetailArticle
          {...model}
          // PR-C: overrides model.ctx (downstreamCtx) for this component
          // only -- the Favorite/Visit/Reflection action boundary may see
          // the full ctx, including "compass". buildShrineDetailModel's own
          // computation above (sections, recommendation meta, etc.) still
          // uses downstreamCtx, unaffected by this override.
          ctx={ctx}
          stateDelta={stateDelta}
          hasPersonalContext={hasPersonalContext}
          isPremiumActive={isPremiumActive}
          historyTheme={historyThemeForAnalytics}
          analyticsProvenance={analyticsProvenance}
          recommendationInstanceId={detailRecommendationInstanceId}
          addGoshuinHref={addGoshuinHref}
          guestMode={guestMode}
          routeActionNode={
            googleDirHref && !hideActions ? (
              // PR5 (docs/audit/compass-route-attribution-contract.md): route_open
              // must see the same Compass-aware ctx/recommendationInstanceId that
              // the Favorite/Visit/Reflection boundary receives (PR-C). Moved here
              // from ShrineDetailShell unchanged -- same props, same payload.
              <GoogleMapRouteLink
                href={googleDirHref}
                label="経路を見る"
                shrineId={numericId}
                ctx={ctx}
                tid={tid}
                historyTheme={historyThemeForAnalytics}
                directionRouteContext={directionRouteContext}
                analyticsProvenance={analyticsProvenance}
                recommendationInstanceId={detailRecommendationInstanceId}
                leadingIcon={<MapPin className="size-4" />}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--kt-radius-panel)] bg-[var(--kt-color-action-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--kt-color-text-inverse)] hover:bg-[var(--kt-color-action-primary-hover)]"
              />
            ) : null
          }
          saveActionNode={
            <ShrineSaveButton
              key={`shrine-save-${numericId}`}
              variant="hero"
              idleLabel="お気に入り"
              shrineId={numericId}
              ctx={ctx}
              tid={tid}
              nextPath={nextPath}
              guestMode={guestMode}
              analyticsProvenance={analyticsProvenance}
              recommendationInstanceId={detailRecommendationInstanceId}
              initial={initialFavorite}
            />
          }
        />
      </ShrineDetailShell>
    </>
  );
}
