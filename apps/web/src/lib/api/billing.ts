import type { BillingPassType } from "@/lib/billing/passes";

export type BillingStatus = {
  plan: "free" | "premium";
  is_active: boolean;
  provider: "stub" | "stripe" | "revenuecat" | "unknown";
  current_period_end: string | null;
  trial_ends_at: string | null;
  /** 月額プランの解約を予約していて、次の更新日で終わるとき true。 */
  cancel_at_period_end: boolean;
};

export type BillingCheckoutSession = {
  session_id: string;
  checkout_url: string;
};

export type BillingPortalSession = {
  portal_url: string;
};

/** 応答の状態コードを持つエラー。409（月額プランを利用中、など）を見分けるために使う。 */
export class BillingRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "BillingRequestError";
  }
}


export async function getBillingStatus(): Promise<BillingStatus> {
  const res = await fetch("/api/billings/status/", {
    cache: "no-store",
    credentials: "include",
  });
  if (!res.ok) throw new Error(`billing status ${res.status}`);
  return (await res.json()) as BillingStatus;
}

async function postCheckout(body: { pass_type: BillingPassType } | { plan: "monthly" }): Promise<BillingCheckoutSession> {
  const res = await fetch("/api/billings/checkout", {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new BillingRequestError(`billing checkout ${res.status}`, res.status);

  const data = (await res.json()) as BillingCheckoutSession;
  if (!data.checkout_url) throw new Error("checkout url missing");
  return data;
}

/** 海外向けの買い切りの旅行パス（1日・7日・14日）の購入を始める。 */
export async function startBillingCheckout(passType: BillingPassType): Promise<BillingCheckoutSession> {
  return postCheckout({ pass_type: passType });
}

/** 国内向けの月額プラン（自動更新）の申し込みを始める。月額プランを利用中なら 409。 */
export async function startMonthlyCheckout(): Promise<BillingCheckoutSession> {
  return postCheckout({ plan: "monthly" });
}

/** Stripe Customer Portal（月額プランの解約・支払い方法の変更）を開く URL を取る。 */
export async function startBillingPortal(): Promise<BillingPortalSession> {
  const res = await fetch("/api/billings/portal", {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { Accept: "application/json" },
  });

  if (!res.ok) throw new BillingRequestError(`billing portal ${res.status}`, res.status);

  const data = (await res.json()) as BillingPortalSession;
  if (!data.portal_url) throw new Error("portal url missing");
  return data;
}
