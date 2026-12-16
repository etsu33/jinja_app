"use client";

import type React from "react";

import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import { trackShrineInteraction } from "@/lib/api/shrineInteractions";
import { trackWebDirection } from "@/lib/analytics/directionEvents";
import type { DirectionRouteContext } from "@/lib/analytics/directionRouteContext";
import {
  recommendationAnalyticsProperties,
  type RecommendationAnalyticsProvenance,
} from "../../../../../packages/shared/recommendationAnalyticsProvenance";

/**
 * route_open を送る surface。SearchAnalyticsPayload["source"] の部分集合で、
 * 実際にこのコンポーネントを使っている画面だけに限定する（推測で広げない）。
 * ShrineInteractionLog の source にも同じ値を使う。
 */
export type GoogleMapRouteLinkSource = "shrine_detail" | "map" | "compass";

type Props = {
  href: string;
  label: string;
  /** 既定は既存互換の "shrine_detail"。 */
  source?: GoogleMapRouteLinkSource;
  shrineId?: number | string | null;
  ctx?: string | null;
  tid?: string | number | null;
  historyTheme?: string | null;
  className?: string;
  directionRouteContext?: DirectionRouteContext | null;
  analyticsProvenance?: RecommendationAnalyticsProvenance;
  recommendationInstanceId?: string | null;
  /** ラベルの前に置く飾りのアイコン（読み上げない）。 */
  leadingIcon?: React.ReactNode;
};

export default function GoogleMapRouteLink({
  href,
  label,
  source = "shrine_detail",
  shrineId = null,
  ctx = null,
  tid = null,
  historyTheme = null,
  className,
  directionRouteContext = null,
  analyticsProvenance,
  recommendationInstanceId = null,
  leadingIcon = null,
}: Props) {
  let routeUrl: URL | null = null;
  try {
    routeUrl = new URL(href);
  } catch {
    // Invalid or missing external route URLs degrade to an unavailable notice.
  }
  if (!routeUrl || routeUrl.protocol !== "https:") {
    return <span role="status" className={className}>経路リンクを利用できません</span>;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => {
        if (directionRouteContext?.matched) {
          try {
            trackWebDirection("direction_match_route_clicked", {
              matched: true,
              candidate_position: directionRouteContext.candidatePosition,
            });
          } catch {
            // Analytics must never delay or block the external route navigation.
          }
        }
        try {
          trackSearchEvent("route_open", {
            source,
            routeTarget: "google_maps",
            shrineId: shrineId ?? undefined,
            threadId: tid != null ? String(tid) : undefined,
            historyTheme: historyTheme ?? undefined,
            ctx,
            recommendationInstanceId,
            ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
          });
        } catch {
          console.warn("route_analytics_delivery_failed");
        }
        const shrineIdNumber = shrineId != null ? Number(shrineId) : null;

        if (shrineIdNumber != null && Number.isFinite(shrineIdNumber) && shrineIdNumber > 0) {
          try {
            void trackShrineInteraction({
              shrineId: shrineIdNumber,
              actionType: "route_open",
              source,
              threadId: tid,
              metadata: {
                event: "route_open",
                routeTarget: "google_maps",
                historyTheme,
                ctx,
                recommendation_instance_id: recommendationInstanceId,
                ...(analyticsProvenance ? recommendationAnalyticsProperties(analyticsProvenance) : {}),
              },
            }).catch(() => console.warn("route_interaction_delivery_failed"));
          } catch {
            console.warn("route_interaction_delivery_failed");
          }
        }
      }}
    >
      {leadingIcon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {leadingIcon}
        </span>
      ) : null}
      {label}
    </a>
  );
}
