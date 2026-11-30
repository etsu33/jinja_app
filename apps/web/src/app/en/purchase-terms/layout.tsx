import type { ReactNode } from "react";

import { WorldviewFrame } from "@/components/worldview/WorldviewFrame";

// /en/purchase-terms の世界観フレーム（日本語の /terms と同じ variant: standard）。
export default function EnPurchaseTermsLayout({ children }: { children: ReactNode }) {
  return <WorldviewFrame variant="standard">{children}</WorldviewFrame>;
}
