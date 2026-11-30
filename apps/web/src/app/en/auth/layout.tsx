import type { Metadata } from "next";
import type { ReactNode } from "react";

import { WorldviewFrame } from "@/components/worldview/WorldviewFrame";

// 英語のログイン・新規登録の画面（限定公開）。
// 英語の購入画面（/en/billing/upgrade）から来た人だけをここへ送る。リンクは置かず、検索にも出さない。
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function EnAuthLayout({ children }: { children: ReactNode }) {
  return <WorldviewFrame variant="standard">{children}</WorldviewFrame>;
}
