import React from "react";
import Link from "next/link";
import Image from "next/image";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import type { SearchAnalyticsPayload } from "@/lib/analytics/searchEvents";

function formatDistance(m?: number | null) {
  if (typeof m !== "number" || !Number.isFinite(m)) return null;
  if (m < 1000) return `${Math.round(m)}m`;
  return `${(m / 1000).toFixed(1)}km`;
}

function clean(value?: string | null) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export type ShrineCardProps = {
  name: string;
  shrineId?: string | number;
  address?: string | null;

  recommendReason?: string | null;
  subReason?: string | null;

  topReasonLabel?: string | null;
  primaryReason?: string | null;
  secondaryReason?: string | null;

  compatibilityLabels?: string[];
  distanceM?: number | null;
  rating?: number | null;
  reviewCount?: number | null;
  imageUrl?: string | null;
  tags?: string[];
  href?: string;
  isFavorited?: boolean;
  onToggleFavorite?: () => void;
  isTopPick?: boolean;
  /** DBへ最近追加された神社かどうか。判定は lib/shrine/isNewShrine.ts が行う。 */
  isNew?: boolean;

  explanationSummary?: string | null;
  explanationReasons?: Array<{
    code?: string | null;
    label?: string | null;
    text?: string | null;
    strength?: "low" | "mid" | "high" | null;
  }> | null;

  /**
   * shrine_card_click の `source`。既存 SearchAnalyticsPayload.source の値のみを
   * 受け付ける（新しいsource taxonomyは作らない）。
   *
   * 既定は従来のハードコード値 "shrines" で、指定しない既存callerの挙動は変わらない。
   * Weekly Compassからの呼び出しだけが "compass" を指定する。
   */
  analyticsSource?: NonNullable<SearchAnalyticsPayload["source"]>;
};

export function ShrineCard(props: ShrineCardProps) {
  const {
    name,
    shrineId,
    address,
    recommendReason,
    subReason: _subReason,
    topReasonLabel,
    primaryReason,
    secondaryReason: _secondaryReason,
    compatibilityLabels: _compatibilityLabels = [],
    distanceM,
    rating,
    reviewCount,
    imageUrl,
    tags = [],
    href,
    isFavorited,
    onToggleFavorite,
    isTopPick = false,
    isNew = false,
    explanationSummary,
    explanationReasons,
    analyticsSource = "shrines",
  } = props;

  const distText = formatDistance(distanceM);

  // 呼び出し側が渡した文だけを出す。タグから推薦文を組み立てない。
  const resolvedSummary = clean(explanationSummary) || clean(recommendReason) || null;

  const resolvedPrimaryReason =
    clean(primaryReason) ||
    (Array.isArray(explanationReasons) ? clean(explanationReasons.find((r) => clean(r?.text))?.text) : null) ||
    null;

  const finalPrimaryReason =
    resolvedPrimaryReason && resolvedPrimaryReason !== resolvedSummary ? resolvedPrimaryReason : null;

  const cardClass = [
    "rounded-2xl border shadow-sm transition-colors",
    // リンクがあるときは余白ごとリンクにして、カード全体を押せるようにする。
    href ? "" : "p-4",
    isTopPick ? "border-amber-300 bg-amber-50/40" : "border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)]",
  ].join(" ");

  const summaryClass = [
    "mt-2 line-clamp-1",
    isTopPick ? "text-[12px] leading-5 text-[var(--kt-color-text-muted)]" : "text-[12px] leading-5 text-[var(--kt-color-text-secondary)]",
  ].join(" ");

  const primaryClass = [
    "mt-1 line-clamp-2",
    isTopPick
      ? "text-[14px] font-semibold leading-6 text-[var(--kt-color-text-primary)]"
      : "text-[13px] font-medium leading-6 text-[var(--kt-color-text-secondary)]",
  ].join(" ");

  const MainContent = (
    <div className="flex gap-4">
      {imageUrl ? (
        <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[var(--kt-color-surface-elevated)]">
          <Image src={imageUrl} alt={name} width={112} height={80} className="h-full w-full object-cover" />
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {isTopPick || topReasonLabel || isNew ? (
              <div className="mb-2 flex flex-wrap gap-2">
                {isTopPick ? (
                  <div className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    いちばんおすすめ
                  </div>
                ) : null}

                {topReasonLabel ? (
                  <div className="inline-flex rounded-full border border-amber-200 bg-[var(--kt-color-surface-default)] px-2 py-0.5 text-xs font-semibold text-amber-700">
                    {topReasonLabel}
                  </div>
                ) : null}

                {/* 情報補助のため「いちばんおすすめ」より弱い視覚階層に留める（中立色・非semibold）。 */}
                {isNew ? (
                  <div className="inline-flex rounded-full border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--kt-color-text-secondary)]">
                    新着
                  </div>
                ) : null}
              </div>
            ) : null}

            <div
              className={["break-words font-semibold text-[var(--kt-color-text-primary)]", isTopPick ? "text-[16px]" : "text-[15px]"].join(" ")}
            >
              {name}
            </div>

            {finalPrimaryReason ? <div className={primaryClass}>{finalPrimaryReason}</div> : null}

            {resolvedSummary ? (
              <div className={summaryClass}>{resolvedSummary}</div>
            ) : null}

            {distText || typeof rating === "number" ? (
              <div className="mt-2 flex gap-3 text-sm text-[var(--kt-color-text-secondary)]">
                {distText ? <span>{distText}</span> : null}
                {typeof rating === "number" ? (
                  <span>
                    {rating.toFixed(1)}
                    {typeof reviewCount === "number" ? ` (${reviewCount})` : ""}
                  </span>
                ) : null}
              </div>
            ) : null}

            {address ? <div className="mt-1 break-words text-xs leading-5 text-[var(--kt-color-text-muted)]">{address}</div> : null}
          </div>

          {typeof isFavorited === "boolean" && onToggleFavorite ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleFavorite?.();
              }}
              className="shrink-0 rounded-md border px-2 py-1 text-sm"
              aria-label={isFavorited ? "お気に入り解除" : "お気に入り追加"}
            >
              {isFavorited ? "★" : "☆"}
            </button>
          ) : null}
        </div>

        {tags.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.slice(0, 3).map((t) => (
              <span key={t} className="rounded-full bg-[var(--kt-color-surface-elevated)] px-2 py-1 text-xs text-[var(--kt-color-text-muted)]">
                {t}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className={cardClass}>
      {href ? (
        <Link
          href={href}
          className="block rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
          onClick={() => {
            trackSearchEvent("shrine_card_click", {
              source: analyticsSource,
              shrineId,
            });
          }}
        >
          {MainContent}
        </Link>
      ) : (
        MainContent
      )}
    </div>
  );
}

export default ShrineCard;
