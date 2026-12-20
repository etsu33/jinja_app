"use client";

// Compass MVP client (docs/product/compass-product-contract.md,
// docs/product/compass-mvp-runtime-contract.md, Phase 5 brief).
//
// No free-text consultation input here (Phase 5 brief Section 4) -- that
// belongs to Concierge. This screen collects origin and birthdate, then calls the
// Compass BFF and renders one of the backend's 5 fail-safe states plus
// this component's own pre-submit states (birthdate/origin missing).
import { Suspense, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import DetailSection from "@/components/shrine/DetailSection";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import { requestCurrentPosition } from "@/lib/geo/currentPosition";
import type { UserOrigin } from "../../../../../packages/shared/userOrigin";
import { toOriginPayload } from "../../../../../packages/shared/userOrigin";
import CompassEntryTracker from "./CompassEntryTracker";
import CompassDirectionVisual from "./components/CompassDirectionVisual";
import CompassOriginSummary from "./components/CompassOriginSummary";
import CompassRecommendationsSection from "./components/CompassRecommendationsSection";
import { resolveCompassRouteOrigin } from "./resolveCompassCandidatePresentation";
import type {
  CompassDirectionRuntime,
  CompassRecommendationsResponse,
  CompassUiState,
} from "./types";

// Compass lifecycle analytics (PR-A,
// docs/audit/compass-analytics-contract-readiness.md §6-10). Only the
// backend orchestrator's own state strings are used -- never renamed for
// analytics convenience -- plus the frontend-only "backend_error" bucket
// already used by this component's own uiState for network failures and
// non-400 error responses.
type CompassResultState =
  | "invalid_purpose"
  | "direction_filter_unavailable"
  | "no_common_direction"
  | "recommendation_eligibility_zero_candidates"
  | "direction_zero_candidates"
  | "evidence_zero_candidates"
  | "recommendation_success"
  | "backend_error";

type CompassClientProps = {
  savedBirthday?: string | null;
  isLoggedIn?: boolean;
  onPersistBirthday?: (birthday: string) => void;
};

type BirthdateParts = {
  year: string;
  month: string;
  day: string;
};

function parseBirthdate(value: string | null | undefined): BirthdateParts {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? { year: match[1], month: match[2], day: match[3] } : { year: "", month: "", day: "" };
}

function isValidBirthdate({ year, month, day }: BirthdateParts): boolean {
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return false;

  const numericYear = Number(year);
  const numericMonth = Number(month);
  const numericDay = Number(day);
  if (numericMonth < 1 || numericMonth > 12 || numericDay < 1) return false;

  const isLeapYear = numericYear % 4 === 0 && (numericYear % 100 !== 0 || numericYear % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return numericDay <= daysInMonth[numericMonth - 1];
}

// 日付として成立しないとき、直すべき欄を返す。年月日がそれぞれ範囲内でも
// 存在しない日付（2月30日など）は「日」を直す対象とする。
function getInvalidBirthdateFields(parts: BirthdateParts): Record<keyof BirthdateParts, boolean> {
  if (isValidBirthdate(parts)) return { year: false, month: false, day: false };
  const year = !/^\d{4}$/.test(parts.year);
  const month = !/^\d{1,2}$/.test(parts.month) || Number(parts.month) < 1 || Number(parts.month) > 12;
  const day = !/^\d{1,2}$/.test(parts.day) || Number(parts.day) < 1 || Number(parts.day) > 31;
  return { year, month, day: day || (!year && !month) };
}

function formatBirthdate({ year, month, day }: BirthdateParts): string {
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function subscribeNoop(): () => void {
  return () => {};
}

function formatTargetMonth(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
}

// Product Contract Section 2.2-7 / Runtime Contract Section 5-1 (#2508
// Option C, audited in docs/audit/compass-monthly-fallback-ui-analytics-boundary.md
// Section 9): a Monthly Fallback direction must never be presented as if it
// were annual/monthly agreement. The backend's direction_context.note is a
// fixed constant identical for both calculationMethod values (Signal-to-
// Explanation Rule violation for the fallback case), so this copy is
// derived here from calculationMethod instead of rendering note directly.
function getDirectionNote(calculationMethod: CompassDirectionRuntime["calculationMethod"]): string {
  if (calculationMethod === "monthly_kyusei_v1") {
    return "年盤と月盤で重なる方位がないため、今月の月盤を参考にした方位です。日盤は使用していません。";
  }
  return "年盤と月盤の両方で重なる、今月の参考方位です。日盤は使用していません。";
}

// Result Experience audit (docs/audit/compass-result-experience.md Section
// 26-1, P1 finding): COMMON and MONTHLY_FALLBACK carry correct but
// visually-identical copy -- a user who does not read getDirectionNote()
// closely cannot tell them apart. This small label, derived only from
// calculationMethod (never from direction count/copy/result_state, per the
// follow-up definition's own constraint), gives an at-a-glance distinction
// without reading the note. Deliberately calm/equal-weight for both values
// -- same pill style, same size -- so neither reads as stronger, more
// certain, or more alarming than the other; MONTHLY_FALLBACK is a
// legitimate result, not a degraded one (compass-product-contract.md
// Section 2.2-3). Returns null (renders nothing) for any value other than
// the two known ones, rather than defaulting to a COMMON-looking label --
// unlike getDirectionNote() above, this never fabricates a classification.
function getDirectionStatusLabel(calculationMethod: CompassDirectionRuntime["calculationMethod"]): string | null {
  if (calculationMethod === "annual_monthly_kyusei_v1") {
    return "年盤・月盤 共通";
  }
  if (calculationMethod === "monthly_kyusei_v1") {
    return "今月の月盤を参考";
  }
  return null;
}

// 応答後に結果の先頭へ移したfocusが読み上げる名前。focusの移動が唯一の通知で、
// live regionは併用しない（二重に読み上げないため）。画面の見出しと同じ文言を使う。
// 表示する結果が無い状態ではnullを返し、focusも動かさない。
function getResultAnnouncement(uiState: CompassUiState, result: CompassRecommendationsResponse | null): string | null {
  switch (uiState) {
    case "recommendation_success": {
      const directions = result?.direction_context?.referenceDirections ?? [];
      const count = result?.recommendations?.length ?? 0;
      return `${directions.length > 0 ? `今月意識したい方向: ${directions.join("・")}。` : ""}この方向の参拝候補 ${count}件`;
    }
    case "direction_filter_unavailable":
      return "方向の参考情報を計算できませんでした";
    case "no_common_direction":
      return "今月は方位の参考情報がありません";
    case "recommendation_eligibility_zero_candidates":
      return "ご案内できる参拝候補がまだありません";
    case "direction_zero_candidates":
      return "この方向の参拝候補が見つかりませんでした";
    case "evidence_zero_candidates":
      return "参拝候補の情報を確認できませんでした";
    case "backend_error":
      return "只今、確認できませんでした";
    default:
      return null;
  }
}

export default function CompassClient({
  savedBirthday = null,
  isLoggedIn = false,
  onPersistBirthday,
}: CompassClientProps = {}) {
  const targetMonthLabel = useSyncExternalStore(subscribeNoop, () => formatTargetMonth(new Date()), () => null);
  const isHydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [birthdateParts, setBirthdateParts] = useState<BirthdateParts>(() => parseBirthdate(savedBirthday));
  const [origin, setOrigin] = useState<UserOrigin | null>(null);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [uiState, setUiState] = useState<CompassUiState>("initial");
  const [result, setResult] = useState<CompassRecommendationsResponse | null>(null);
  // `result` を得たときに実際に送信した origin。送信後に出発地点を変えても、
  // 表示中の結果（方向・距離）と経路CTAの出発地がずれないよう別に保持する。
  const [resultOrigin, setResultOrigin] = useState<UserOrigin | null>(null);
  const birthdateEditedRef = useRef(false);
  const birthdateYearRef = useRef<HTMLInputElement>(null);
  const birthdateMonthRef = useRef<HTMLInputElement>(null);
  const birthdateDayRef = useRef<HTMLInputElement>(null);
  const originTriggerRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  // 応答を受け取るたびに1つ増える。入力の編集では変わらないので、focusは応答ごとに1回だけ動く。
  const [responseCount, setResponseCount] = useState(0);
  const originErrorId = useId();
  const birthdateErrorId = useId();

  useEffect(() => {
    if (!savedBirthday || birthdateEditedRef.current) return;
    setBirthdateParts(parseBirthdate(savedBirthday));
  }, [savedBirthday]);

  useEffect(() => {
    if (responseCount === 0) return;
    // 既定のスクロールは動きを伴わないため、動きを減らす設定でもそのまま使える。
    resultRef.current?.focus();
  }, [responseCount]);

  const trackCompassResult = (
    resultState: CompassResultState,
    recommendationCount: number | null = null,
    recommendationInstanceId: string | null = null,
    calculationMethod: CompassDirectionRuntime["calculationMethod"] | null = null,
    distanceStageKm: 15 | 30 | 60 | null = null,
    directionCandidateCount: number | null = null,
    distanceCandidateCount: number | null = null,
  ) => {
    trackSearchEvent("compass_result", {
      result_state: resultState,
      origin_mode: origin?.source ?? null,
      has_birthdate: true,
      recommendation_count: recommendationCount,
      recommendationInstanceId,
      calculationMethod,
      distance_stage_km: distanceStageKm,
      direction_candidate_count: directionCandidateCount,
      distance_candidate_count: distanceCandidateCount,
    });
  };

  const useDevice = async (): Promise<boolean> => {
    setDeviceError(null);
    const result = await requestCurrentPosition();
    if (result.ok) {
      setOrigin({
        latitude: result.lat,
        longitude: result.lng,
        source: "device",
        accuracy: "precise",
      });
      return true;
    }
    // Fail-safe copy: one fixed lead sentence for every failure, plus a hint only
    // where it adds something the user can act on. The alternative route is
    // OriginSelector's own 「駅名・住所から指定」 radio, so it is not repeated here.
    // The reason branches are requestCurrentPosition's classification used as-is --
    // this only changes wording, never how a GeolocationPositionError is classified.
    setDeviceError(
      result.reason === "unsupported"
        ? "現在地を取得できませんでした。この端末では利用できません。"
        : result.reason === "denied"
          ? "現在地を取得できませんでした。位置情報の許可を確認してください。"
          : "現在地を取得できませんでした。",
    );
    return false;
  };

  const hasBirthdateInput = Object.values(birthdateParts).some(Boolean);
  const validBirthdate = isValidBirthdate(birthdateParts);
  const missingBirthdate = attempted && !hasBirthdateInput;
  const invalidBirthdate = attempted && hasBirthdateInput && !validBirthdate;
  const missingOrigin = attempted && !origin;
  const invalidBirthdateFields = getInvalidBirthdateFields(birthdateParts);
  const birthdateFieldErrorProps = (field: keyof BirthdateParts) =>
    attempted && invalidBirthdateFields[field]
      ? ({ "aria-invalid": true, "aria-describedby": birthdateErrorId } as const)
      : {};

  const handleSubmit = async () => {
    if (!validBirthdate || !origin) {
      // エラー文との結びつきを先に画面へ反映してから、最初の未入力・不正な欄へ移す。
      flushSync(() => setAttempted(true));
      const firstInvalid = !origin
        ? originTriggerRef
        : invalidBirthdateFields.year
          ? birthdateYearRef
          : invalidBirthdateFields.month
            ? birthdateMonthRef
            : birthdateDayRef;
      firstInvalid.current?.focus();
      return;
    }
    setAttempted(true);

    const submittedBirthdate = formatBirthdate(birthdateParts);

    setUiState("loading");
    setResult(null);
    setResultOrigin(null);

    try {
      const res = await fetch("/api/compass/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birthdate: submittedBirthdate,
          origin: toOriginPayload(origin),
        }),
      });

      if (!res.ok && res.status !== 400) {
        setUiState("backend_error");
        setResponseCount((count) => count + 1);
        trackCompassResult("backend_error");
        return;
      }

      const body = (await res.json()) as CompassRecommendationsResponse;
      setResult(body);
      setResultOrigin(origin);
      setUiState(body.state);
      setResponseCount((count) => count + 1);

      // A structured Compass result means this birthday was actually submitted
      // for the direction/recommendation flow. Persistence is delegated to the
      // Shared Context boundary and never awaited here, so result rendering wins.
      if (isLoggedIn && body.state !== "invalid_purpose") {
        onPersistBirthday?.(submittedBirthdate);
      }

      trackCompassResult(
        body.state,
        body.state === "recommendation_success" ? (body.recommendations?.length ?? 0) : null,
        body.recommendation_instance_id,
        body.direction_context?.calculationMethod ?? null,
        body.distance_stage_km ?? null,
        body.direction_candidate_count ?? null,
        body.distance_candidate_count ?? null,
      );
    } catch {
      setUiState("backend_error");
      setResponseCount((count) => count + 1);
      trackCompassResult("backend_error");
    }
  };

  const isLoading = uiState === "loading";
  const directionContext = result?.direction_context ?? null;
  const resultAnnouncement = getResultAnnouncement(uiState, result);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8" inert={!isHydrated} aria-busy={!isHydrated}>
      <Suspense fallback={null}>
        <CompassEntryTracker />
      </Suspense>
      {/* ページの見出しは、見えるh1を1つだけ置く。DetailSectionの見出しはh2なので、
          面の見た目（primary）だけを合わせ、見出しはここで直接描く。 */}
      <section className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] p-6 shadow-[var(--kt-shadow-high)]">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h1 className="font-[family-name:var(--kt-world-font-display)] text-2xl font-semibold leading-tight text-[var(--kt-color-text-primary)]">
            今月の参拝コンパス
          </h1>
          {targetMonthLabel ? <p className="text-xs text-[var(--kt-color-text-muted)]">{targetMonthLabel}</p> : null}
        </div>
        <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
          生年月日と出発地点をもとに、今月の方位と参拝候補をご案内します。
        </p>
      </section>

      <DetailSection title="出発地点と生年月日" variant="secondary">
        <div className="space-y-5">
          <CompassOriginSummary
            origin={origin}
            onChange={setOrigin}
            onUseDevice={useDevice}
            deviceError={deviceError}
            triggerRef={originTriggerRef}
            invalid={missingOrigin}
            errorId={originErrorId}
          />
          {missingOrigin ? (
            <p id={originErrorId} role="alert" className="text-sm text-[var(--kt-color-status-error)]">
              出発地点を選択してください。
            </p>
          ) : null}

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-[var(--kt-color-text-secondary)]">生年月日（方位計算に使用）</p>
            <div className="flex items-center gap-2" role="group" aria-label="生年月日">
              <input
                ref={birthdateYearRef}
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="YYYY"
                aria-label="生年月日の年"
                {...birthdateFieldErrorProps("year")}
                value={birthdateParts.year}
                onChange={(event) => {
                  birthdateEditedRef.current = true;
                  const year = event.target.value.replace(/\D/g, "").slice(0, 4);
                  setBirthdateParts((current) => ({ ...current, year }));
                  if (year.length === 4) birthdateMonthRef.current?.focus();
                }}
                className="min-h-11 min-w-0 flex-[1.5] rounded-[var(--kt-radius-control)] border border-[var(--kt-color-border-strong)] px-1 py-2 text-center text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
              />
              <span aria-hidden="true" className="text-sm text-[var(--kt-color-text-secondary)]">
                年
              </span>
              <input
                ref={birthdateMonthRef}
                type="text"
                inputMode="numeric"
                maxLength={2}
                placeholder="MM"
                aria-label="生年月日の月"
                {...birthdateFieldErrorProps("month")}
                value={birthdateParts.month}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !birthdateParts.month) birthdateYearRef.current?.focus();
                }}
                onChange={(event) => {
                  birthdateEditedRef.current = true;
                  const month = event.target.value.replace(/\D/g, "").slice(0, 2);
                  setBirthdateParts((current) => ({ ...current, month }));
                  if (month.length === 2 && Number(month) >= 1 && Number(month) <= 12) birthdateDayRef.current?.focus();
                }}
                className="min-h-11 min-w-0 flex-1 rounded-[var(--kt-radius-control)] border border-[var(--kt-color-border-strong)] px-1 py-2 text-center text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
              />
              <span aria-hidden="true" className="text-sm text-[var(--kt-color-text-secondary)]">
                月
              </span>
              <input
                ref={birthdateDayRef}
                type="text"
                inputMode="numeric"
                maxLength={2}
                placeholder="DD"
                aria-label="生年月日の日"
                {...birthdateFieldErrorProps("day")}
                value={birthdateParts.day}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !birthdateParts.day) birthdateMonthRef.current?.focus();
                }}
                onChange={(event) => {
                  birthdateEditedRef.current = true;
                  const day = event.target.value.replace(/\D/g, "").slice(0, 2);
                  setBirthdateParts((current) => ({ ...current, day }));
                }}
                className="min-h-11 min-w-0 flex-1 rounded-[var(--kt-radius-control)] border border-[var(--kt-color-border-strong)] px-1 py-2 text-center text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
              />
              <span aria-hidden="true" className="text-sm text-[var(--kt-color-text-secondary)]">
                日
              </span>
            </div>
            {isLoggedIn ? (
              <p className="text-xs text-[var(--kt-color-text-muted)]">
                ログイン中は、生年月日を保存してコンシェルジュとコンパスで共通利用します。
              </p>
            ) : null}
            {missingBirthdate ? (
              <p id={birthdateErrorId} role="alert" className="text-sm text-[var(--kt-color-status-error)]">
                生年月日を入力してください。
              </p>
            ) : null}
            {invalidBirthdate ? (
              <p id={birthdateErrorId} role="alert" className="text-sm text-[var(--kt-color-status-error)]">
                正しい生年月日を入力してください。
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading}
            className="min-h-11 w-full rounded-[var(--kt-radius-pill)] bg-[var(--kt-color-action-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--kt-color-action-primary-text)] transition hover:bg-[var(--kt-color-action-primary-hover)] disabled:bg-[var(--kt-color-action-disabled)] disabled:text-[var(--kt-color-text-muted)]"
          >
            {isLoading ? "確認しています…" : "今月の方向を確認する"}
          </button>
        </div>
      </DetailSection>

      {resultAnnouncement ? (
        <section
          ref={resultRef}
          tabIndex={-1}
          aria-label={resultAnnouncement}
          className="scroll-mt-20 space-y-6 rounded-[var(--kt-radius-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
        >
          {directionContext ? (
            <DetailSection
              title="今月、意識したい方向"
              variant="secondary"
              right={
                getDirectionStatusLabel(directionContext.calculationMethod) ? (
                  <span className="whitespace-nowrap rounded-full bg-[var(--kt-color-background-subtle)] px-1 py-0.5 text-xs font-medium min-[360px]:px-2 text-[var(--kt-color-text-secondary)]">
                    {getDirectionStatusLabel(directionContext.calculationMethod)}
                  </span>
                ) : undefined
              }
            >
              <div className="space-y-3">
                <CompassDirectionVisual referenceDirections={directionContext.referenceDirections} />
                <p className="text-center text-xs text-[var(--kt-color-text-muted)]">
                  {getDirectionNote(directionContext.calculationMethod)}（参考情報です）
                </p>
              </div>
            </DetailSection>
          ) : null}

          {uiState === "direction_filter_unavailable" ? (
            <DetailSection title="方向の参考情報を計算できませんでした" variant="tertiary">
              <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                生年月日または出発地点をご確認のうえ、もう一度お試しください。
              </p>
            </DetailSection>
          ) : null}

          {uiState === "no_common_direction" ? (
            <DetailSection title="今月は方位の参考情報がありません" variant="tertiary">
              <div className="space-y-3">
                <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                  生年月日・出発地点はどちらも問題ありません。年盤と月盤の共通方位も、今月の月盤単独の参考方位も、今月はいずれもありませんでした。
                </p>
                {/* Result Experience audit (docs/audit/compass-result-experience.md
                    Section 26-2, P2 finding): a legitimate result must not be a
                    dead end. Reuses the existing, already-established /concierge
                    route (same plain Link pattern app/shrines/page.tsx already
                    uses to point elsewhere in the product toward Concierge) --
                    no new route, no query params, no Compass personal input
                    (birthdate/origin) forwarded. This is the one primary
                    continuation; retrying identical inputs is never suggested. */}
                <Link
                  href="/concierge"
                  className="inline-flex min-h-11 items-center rounded-[var(--kt-radius-pill)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-4 py-2 text-sm font-semibold text-[var(--kt-color-text-secondary)] hover:bg-[var(--kt-color-background-subtle)]"
                >
                  コンシェルジュで相談する
                </Link>
              </div>
            </DetailSection>
          ) : null}

          {/* Shared Recommendation Eligibility gateが候補を全て除外した状態
              (docs/knowledge/recommendation-eligibility-contract.md)。
              backend error でも direction failure でもなく、
              direction_zero_candidates / evidence_zero_candidates とも
              別の正常なproduct resultとして表示する。既存の空結果表示
              (DetailSection variant="tertiary") をそのまま再利用し、
              no_common_direction と同じ /concierge 導線だけを添える。 */}
          {uiState === "recommendation_eligibility_zero_candidates" ? (
            <DetailSection title="ご案内できる参拝候補がまだありません" variant="tertiary">
              <div className="space-y-3">
                <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                  現在の条件では、ご案内に必要な情報を確認できる神社が見つかりませんでした。
                </p>
                <Link
                  href="/concierge"
                  className="inline-flex min-h-11 items-center rounded-[var(--kt-radius-pill)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] px-4 py-2 text-sm font-semibold text-[var(--kt-color-text-secondary)] hover:bg-[var(--kt-color-background-subtle)]"
                >
                  コンシェルジュで相談する
                </Link>
              </div>
            </DetailSection>
          ) : null}

          {uiState === "direction_zero_candidates" ? (
            <DetailSection title="この方向の参拝候補が見つかりませんでした" variant="tertiary">
              <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                出発地点を変えると、見つかることがあります。
              </p>
            </DetailSection>
          ) : null}

          {uiState === "evidence_zero_candidates" ? (
            <DetailSection title="参拝候補の情報を確認できませんでした" variant="tertiary">
              <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                しばらくしてから、もう一度お試しください。
              </p>
            </DetailSection>
          ) : null}

          {uiState === "backend_error" ? (
            <DetailSection title="只今、確認できませんでした" variant="tertiary">
              <p className="text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                時間をおいて、もう一度お試しください。
              </p>
            </DetailSection>
          ) : null}

          {uiState === "recommendation_success" && result ? (
            <CompassRecommendationsSection
              recommendations={result.recommendations}
              recommendationInstanceId={result.recommendation_instance_id}
              // 経路URLの出発地には precise な送信済み origin だけを渡す（approximate は省略）。
              origin={resolveCompassRouteOrigin(resultOrigin)}
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
