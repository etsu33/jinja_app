import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { availableAppleProducts, purchaseNotice } from "../applePurchaseDisplay";
import { APPLE_PRODUCTS, type ApplePrices } from "../appleStoreKit";

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const [monthly, oneDay, sevenDays, fourteenDays] = APPLE_PRODUCTS;

// 日本のストアは月額だけ、日本以外は旅行パスだけを売る想定（App Store Connect の販売国の設定）。
const japanStore: ApplePrices = { [monthly.id]: "¥780" };
const overseasStore: ApplePrices = {
  [oneDay.id]: "$2.99",
  [sevenDays.id]: "$7.99",
  [fourteenDays.id]: "$11.99",
};

describe("availableAppleProducts", () => {
  it("shows only the monthly plan on a store that sells only the monthly plan", () => {
    expect(availableAppleProducts(japanStore)).toEqual([{ product: monthly, price: "¥780" }]);
  });

  it("shows only the passes, in catalog order, on a store that sells only the passes", () => {
    expect(availableAppleProducts(overseasStore).map(({ product }) => product.id)).toEqual([
      oneDay.id,
      sevenDays.id,
      fourteenDays.id,
    ]);
  });

  it("returns nothing when the store sells none of the products", () => {
    expect(availableAppleProducts({})).toEqual([]);
  });

  it("ignores empty prices", () => {
    expect(availableAppleProducts({ [monthly.id]: "" })).toEqual([]);
  });
});

describe("purchaseNotice", () => {
  it("explains auto-renewal when the monthly plan is sold (Guideline 3.1.2)", () => {
    const notice = purchaseNotice(availableAppleProducts(japanStore));
    expect(notice).toContain("月額Premiumは自動更新です");
    expect(notice).not.toContain("Premium Passは自動更新されません");
  });

  it("does not describe the monthly plan on a store that sells only passes", () => {
    const notice = purchaseNotice(availableAppleProducts(overseasStore));
    expect(notice).toBe("Premium Passは自動更新されません。");
  });

  it("keeps both explanations when no product could be loaded", () => {
    const notice = purchaseNotice([]);
    expect(notice).toContain("月額Premiumは自動更新です");
    expect(notice).toContain("Premium Passは自動更新されません");
  });
});

describe("ApplePurchaseSection", () => {
  const section = readFileSync(resolve(mobileRoot, "components/ApplePurchaseSection.tsx"), "utf8");

  it("renders only the products the store returned", () => {
    expect(section).toContain("availableAppleProducts(productState.prices)");
    expect(section).not.toContain("は現在購入できません。</Text>");
    expect(section).not.toMatch(/\{product\.label\}は現在購入できません/);
  });

  it("always keeps the restore button and the legal links", () => {
    expect(section).toContain('"購入を復元"');
    expect(section).toContain('<LegalLink document="terms" />');
    expect(section).toContain('<LegalLink document="privacy" />');
  });
});
