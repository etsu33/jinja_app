import type { Metadata } from "next";
import type { ReactNode } from "react";

import { WorldviewFrame } from "@/components/worldview/WorldviewFrame";

// 英語の課金の画面（限定公開）。英語の相談ページと同じく、リンクは置かず、検索にも出さない。
// 2026-11-30 の決定：Web の英語の画面では旅行パスだけを売る（ドライブ「旅行パスの方針」）。
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function EnBillingLayout({ children }: { children: ReactNode }) {
  return <WorldviewFrame variant="standard">{children}</WorldviewFrame>;
}
