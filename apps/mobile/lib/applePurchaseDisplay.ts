// App Store の購入画面に何を出すかを決める。
//
// 課金アイテムは App Store Connect で商品ごとに販売する国を選べる。
// 日本のストアでは月額だけ、日本以外では旅行パスだけ、のように分けると、
// そのストアで売っていない商品は loadPrices() の結果に入ってこない。
// 売っていない商品を「購入できません」と並べると機能していないように見えるので、
// 価格が取れた商品だけを出す。

import { APPLE_PRODUCTS, type ApplePrices, type AppleProduct } from "./appleStoreKit";

export type AvailableAppleProduct = { product: AppleProduct; price: string };

/** そのストアで価格が取れた商品だけを、APPLE_PRODUCTS の並び順で返す。 */
export function availableAppleProducts(prices: ApplePrices): AvailableAppleProduct[] {
  return APPLE_PRODUCTS.flatMap((product) => {
    const price = prices[product.id];
    return price ? [{ product, price }] : [];
  });
}

const MONTHLY_NOTICE =
  "月額Premiumは自動更新です。期間終了の24時間前までに解約しない限り、同じ料金で更新されます。" +
  "解約と次回更新日の確認は、iPhoneの「設定」>「Apple Account」>「サブスクリプション」から行えます。";

const PASS_NOTICE = "Premium Passは自動更新されません。";

/**
 * 購入画面の注意書き。App Store Review Guideline 3.1.2 により、自動更新サブスクリプションを
 * 売る画面には更新の条件を書く。売っていない商品の説明は出さない。
 * 商品が1つも取れていないとき（読み込み中・失敗を含む）は両方を出す。
 */
export function purchaseNotice(available: AvailableAppleProduct[]): string {
  if (available.length === 0) return MONTHLY_NOTICE + PASS_NOTICE;
  const hasMonthly = available.some(({ product }) => product.typeIOS === "auto-renewable-subscription");
  const hasPass = available.some(({ product }) => product.typeIOS === "non-renewing-subscription");
  return (hasMonthly ? MONTHLY_NOTICE : "") + (hasPass ? PASS_NOTICE : "");
}
