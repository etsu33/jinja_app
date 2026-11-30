// apps/web/src/lib/billing/passes.ts
//
// 買い切りの旅行パス（自動更新しない）。値段は Stripe の Price と合わせる
// （backend: STRIPE_PASS_PRICE_ID_1D / 7D / 14D）。日数は backend の
// users/services/premium_pass.py の PASS_DEFINITIONS が正本。

export type BillingPassType = "1d" | "7d" | "14d";

export type BillingPass = {
  type: BillingPassType;
  /** 画面に出す名前 */
  label: string;
  /** 英語の画面に出す名前 */
  labelEn: string;
  /** 英語の画面に出す、使える期間の説明 */
  accessEn: string;
  /** 画面に出す値段（米ドル） */
  priceLabel: string;
};

export const BILLING_PASSES: readonly BillingPass[] = [
  { type: "1d", label: "1日パス", labelEn: "1-Day Pass", accessEn: "24 hours of Premium access", priceLabel: "$2.99" },
  { type: "7d", label: "7日パス", labelEn: "7-Day Pass", accessEn: "7 days of Premium access", priceLabel: "$7.99" },
  { type: "14d", label: "14日パス", labelEn: "14-Day Pass", accessEn: "14 days of Premium access", priceLabel: "$11.99" },
] as const;

const PASS_TYPES: ReadonlySet<string> = new Set(BILLING_PASSES.map((pass) => pass.type));

export function isBillingPassType(value: unknown): value is BillingPassType {
  return typeof value === "string" && PASS_TYPES.has(value);
}

/** Premium の有効期限を、日本時間の「2026年11月10日 15:30」の形にする。読めないときは null。 */
export function formatPassExpiry(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Premium の有効期限を、英語の画面向けに「Nov 10, 2026, 3:30 PM (Japan time)」の形にする。読めないときは null。 */
export function formatPassExpiryEn(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const formatted = date.toLocaleString("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${formatted} (Japan time)`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 英語の My Pass に出す残りの期間。日の単位で切り上げる（残り 2日と3時間 → "3 days left"）。
 * 1日を切ったら "Less than a day left"。期限が過ぎている・日付が読めないときは null。
 */
export function formatRemainingEn(value: string | null | undefined, now: Date = new Date()): string | null {
  if (!value) return null;
  const end = new Date(value).getTime();
  if (Number.isNaN(end)) return null;
  const remaining = end - now.getTime();
  if (remaining <= 0) return null;
  if (remaining < DAY_MS) return "Less than a day left";
  const days = Math.ceil(remaining / DAY_MS);
  return days === 1 ? "1 day left" : `${days} days left`;
}
