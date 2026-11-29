import type { Metadata } from "next";

import TravelConciergeClient from "./TravelConciergeClient";

// 英語の相談ページ（限定公開）。リンクは置かず、検索にも出さない。
// 地域（都道府県）で候補を絞り、興味の6択と相談文の特徴語で並べ替える（backend の travel モード）。
// 神社名はまだ日本語のまま。
export const metadata: Metadata = {
  title: "Find a shrine (preview) | KAMI MUSUBI",
  robots: { index: false, follow: false },
};

export default function EnConciergePage() {
  return <TravelConciergeClient />;
}
