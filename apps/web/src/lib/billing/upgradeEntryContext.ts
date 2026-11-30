// 購入画面に来た流入元（分析用）を、決済のあとの完了画面まで持ち越すための保存。
// 中身は流入元の画面・段階、カードの ID（どの提案カードから来たか）、歴史のテーマだけで、
// ログイン情報・個人情報・決済の情報は入れない。読む側は app/billing/success/page.tsx。

import {
  parseBillingFunnelSource,
  parseBillingFunnelStep,
  type BillingFunnelSource,
  type BillingFunnelStep,
} from "@/lib/analytics/billing";

export const UPGRADE_ENTRY_CONTEXT_STORAGE_KEY = "upgrade:entry-context";

export type UpgradeEntryContext = {
  entryPoint: BillingFunnelSource | null;
  entryStep: BillingFunnelStep | null;
  entryCardId: string | null;
  entryHistoryTheme: string | null;
};

export function saveUpgradeEntryContext(entryContext: UpgradeEntryContext) {
  try {
    window.sessionStorage.setItem(UPGRADE_ENTRY_CONTEXT_STORAGE_KEY, JSON.stringify(entryContext));
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[billing attribution]", error);
    }
  }
}

export type BillingAnalyticsAttribution = {
  source?: BillingFunnelSource | null;
  funnelStep?: BillingFunnelStep | null;
  cardId?: string | null;
  historyTheme?: string | null;
};

/** 保存した流入元を読む。読めない・形が違うときは空。 */
export function readUpgradeEntryContext(): Partial<UpgradeEntryContext> {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.sessionStorage.getItem(UPGRADE_ENTRY_CONTEXT_STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};

    return {
      entryPoint: typeof parsed.entryPoint === "string" ? parseBillingFunnelSource(parsed.entryPoint) : null,
      entryStep: typeof parsed.entryStep === "string" ? parseBillingFunnelStep(parsed.entryStep) : null,
      entryCardId: typeof parsed.entryCardId === "string" ? parsed.entryCardId : null,
      entryHistoryTheme: typeof parsed.entryHistoryTheme === "string" ? parsed.entryHistoryTheme : null,
    };
  } catch {
    return {};
  }
}

export function toBillingAnalyticsAttribution(entryContext: Partial<UpgradeEntryContext>): BillingAnalyticsAttribution {
  return {
    source: entryContext.entryPoint ?? null,
    funnelStep: entryContext.entryStep ?? null,
    cardId: entryContext.entryCardId ?? null,
    historyTheme: entryContext.entryHistoryTheme ?? null,
  };
}
