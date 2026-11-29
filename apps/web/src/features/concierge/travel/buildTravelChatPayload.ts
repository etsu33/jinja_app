// apps/web/src/features/concierge/travel/buildTravelChatPayload.ts
//
// 英語の相談ページ（/en/concierge・限定公開）から送る相談の中身を組み立てる。
// - mode は "travel"（旅行・文化体験の推薦モード）、language は "en"。言語とモードは別々に持つ。
// - 地域（region、都道府県）と興味（interest、6択から1つ）は必須。相談文は任意（2026-11-29）。
//   backend は地域で候補を絞り、興味の特徴語と相談文の特徴語の重なりと場所の価値で並べ替える
//   （backend/temples/domain/travel_inputs.py・services/travel_ranking.py）。
// - 推薦の理由は backend の travel_reason_en（英語）だけを出す。日本語の reason は英語のページに出さない。
// - 出発地点はブラウザの現在地。取れなかったときは lat/lng を送らない（距離の表示にだけ使う）。

import { isTravelInterestId, isTravelRegion, type TravelInterestId } from "./travelInputs";

export type TravelOrigin = { lat: number; lng: number };

export type TravelChatInput = {
  query: string;
  interest: string;
  region: string;
};

export type TravelChatPayload = {
  query: string;
  mode: "travel";
  language: "en";
  interest: TravelInterestId;
  region: string;
  lat?: number;
  lng?: number;
};

export function buildTravelChatPayload(input: TravelChatInput, origin: TravelOrigin | null): TravelChatPayload | null {
  const region = input.region.trim();
  const interest = input.interest.trim();
  if (!isTravelRegion(region) || !isTravelInterestId(interest)) return null;

  const payload: TravelChatPayload = {
    // 相談文が空でもよい（backend は興味の名前を相談文として扱う）
    query: input.query.trim(),
    mode: "travel",
    language: "en",
    interest,
    region,
  };
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    payload.lat = origin.lat;
    payload.lng = origin.lng;
  }
  return payload;
}

// 選んだ地域に神社が無かったか（backend の feature_words_en.region.status）。
// 0件のときは他の県で埋めずに返ってくるので、画面で別の地域を選ぶよう案内する。
export function hasNoShrinesInRegion(body: unknown): boolean {
  const region = (body as { feature_words_en?: { region?: { status?: unknown } | null } } | null)?.feature_words_en
    ?.region;
  return region?.status === "no_candidates";
}

// backend の応答から、カードに出す分だけを取り出す（形が違っても落ちないようにする）。
export type TravelRecommendation = {
  key: string;
  name: string;
  href: string | null;
  reason: string | null;
  address: string | null;
  distanceM: number | null;
};

type RawRecommendation = {
  name?: unknown;
  display_name?: unknown;
  shrine_id?: unknown;
  id?: unknown;
  travel_reason_en?: { text?: unknown } | null;
  address?: unknown;
  distance_m?: unknown;
};

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asId(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null;
}

export function pickTravelRecommendations(body: unknown): TravelRecommendation[] {
  const data = (body as { data?: { recommendations?: unknown } } | null)?.data;
  const list = Array.isArray(data?.recommendations) ? (data?.recommendations as RawRecommendation[]) : [];

  return list
    .map((rec, index) => {
      const name = asText(rec?.display_name) ?? asText(rec?.name);
      if (!name) return null;
      const id = asId(rec?.shrine_id) ?? asId(rec?.id);
      const distance = typeof rec?.distance_m === "number" && Number.isFinite(rec.distance_m) ? rec.distance_m : null;
      return {
        key: id ? `shrine-${id}` : `rec-${index}`,
        name,
        // 英語の結果カードは、英語の神社詳細へ繋ぐ。
        href: id ? `/en/shrines/${id}` : null,
        reason: asText(rec?.travel_reason_en?.text),
        address: asText(rec?.address),
        distanceM: distance,
      };
    })
    .filter((rec): rec is TravelRecommendation => rec !== null);
}
