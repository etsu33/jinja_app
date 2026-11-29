// apps/web/src/features/concierge/travel/travelInputs.ts
//
// 英語の相談ページ（/en/concierge）の選択肢：興味の6択と、地域（都道府県）。
// 正本はドライブ「KAMI MUSUBI 海外市場向け推薦機能拡張 指示書 v1.1」の4章①② と「興味の対応表」タブ（2026-11-29）。
// backend の backend/temples/domain/travel_inputs.py と id をそろえる（id は backend が受け付ける値）。
// 興味ごとにつなぐ特徴語は backend だけが持つ（画面は id を送るだけ）。

export type TravelInterestId =
  | "japanese_history"
  | "mythology_legends"
  | "sacred_nature"
  | "architecture_treasures"
  | "goshuin_charms"
  | "rituals_performances";

export const TRAVEL_INTERESTS: ReadonlyArray<{ id: TravelInterestId; label: string }> = [
  { id: "japanese_history", label: "Japanese History" },
  { id: "mythology_legends", label: "Mythology & Legends" },
  { id: "sacred_nature", label: "Sacred Nature" },
  { id: "architecture_treasures", label: "Architecture & Treasures" },
  { id: "goshuin_charms", label: "Goshuin & Charms" },
  { id: "rituals_performances", label: "Rituals & Performances" },
];

// 47都道府県（北から）。地域の単位は都道府県で、Hakone などのエリアは扱わない（2026-11-29）。
export const TRAVEL_REGIONS: ReadonlyArray<string> = [
  "Hokkaido",
  "Aomori",
  "Iwate",
  "Miyagi",
  "Akita",
  "Yamagata",
  "Fukushima",
  "Ibaraki",
  "Tochigi",
  "Gunma",
  "Saitama",
  "Chiba",
  "Tokyo",
  "Kanagawa",
  "Niigata",
  "Toyama",
  "Ishikawa",
  "Fukui",
  "Yamanashi",
  "Nagano",
  "Gifu",
  "Shizuoka",
  "Aichi",
  "Mie",
  "Shiga",
  "Kyoto",
  "Osaka",
  "Hyogo",
  "Nara",
  "Wakayama",
  "Tottori",
  "Shimane",
  "Okayama",
  "Hiroshima",
  "Yamaguchi",
  "Tokushima",
  "Kagawa",
  "Ehime",
  "Kochi",
  "Fukuoka",
  "Saga",
  "Nagasaki",
  "Kumamoto",
  "Oita",
  "Miyazaki",
  "Kagoshima",
  "Okinawa",
];

export function isTravelInterestId(value: string): value is TravelInterestId {
  return TRAVEL_INTERESTS.some((i) => i.id === value);
}

export function isTravelRegion(value: string): boolean {
  return TRAVEL_REGIONS.includes(value);
}
