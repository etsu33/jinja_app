// 国内向けの月額 Premium（自動更新）。2026-11-30 決定。
// 正本：ドライブ「KAMI MUSUBI インバウンド向け・旅行パスの方針」の「Web とモバイル」。
// 値段は Stripe の Price（backend: STRIPE_PREMIUM_MONTHLY_PRICE_ID）と合わせる。
// 消費税は預かっていないので、「税込」「税抜」とは書かない（表示価格がお支払いの総額）。

export const MONTHLY_PLAN = {
  label: "月額プラン",
  priceLabel: "780円",
} as const;
