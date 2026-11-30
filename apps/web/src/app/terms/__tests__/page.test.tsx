import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import TermsOfServicePage from "../page";

const REQUIRED_SECTIONS = [
  "1. 適用",
  "2. サービス内容",
  "3. アカウント",
  "4. AI・推薦情報の性質",
  "5. Premium",
  "6. 解約・返金",
  "7. ユーザー投稿",
  "8. 禁止事項",
  "9. 知的財産",
  "10. 外部サービス",
  "11. サービスの変更・停止",
  "12. 免責",
  "13. 個人情報",
  "14. 規約の変更",
];

describe("TermsOfServicePage", () => {
  it("主要見出しを表示する", () => {
    render(<TermsOfServicePage />);

    expect(screen.getByRole("heading", { level: 1, name: "利用規約" })).toBeInTheDocument();
    for (const section of REQUIRED_SECTIONS) {
      expect(screen.getByRole("heading", { level: 2, name: section })).toBeInTheDocument();
    }
  });

  it("ご利益・特定の結果を保証すると読める表現を含まない", () => {
    const { container } = render(<TermsOfServicePage />);
    const text = container.textContent ?? "";

    for (const banned of [
      "ご利益を保証",
      "願いが叶います",
      "効果を保証",
      "必ず叶",
      "確実に",
    ]) {
      expect(text).not.toContain(banned);
    }
    expect(text).toContain(
      "参拝によって特定の結果が得られること、願いが叶うこと、その他いかなる効果や利益についても保証しません",
    );
  });

  it("Premiumを国内向けの月額プランと海外向けの旅行パスとして記載する（2026-11-30 決定）", () => {
    const { container } = render(<TermsOfServicePage />);
    const text = container.textContent ?? "";

    // 月額プラン
    expect(screen.getByRole("heading", { level: 3, name: "5-1. 月額プラン" })).toBeInTheDocument();
    expect(text).toContain("月額780円（表示価格がお支払いの総額です）");
    expect(text).toContain("1か月ごとに自動で更新し、同じ料金をお支払いいただきます");
    expect(text).toContain("App Storeに表示される価格とAppleの定めによります");
    expect(text).toContain("月額プランの値上げは、改定後の最初の更新から適用します");
    // 旅行パス
    expect(screen.getByRole("heading", { level: 3, name: "5-2. 旅行パス" })).toBeInTheDocument();
    expect(text).toContain("1日パス 2.99米ドル（購入した時点から24時間）");
    expect(text).toContain("7日パス 7.99米ドル（購入した時点から7日間）");
    expect(text).toContain("14日パス 11.99米ドル（購入した時点から14日間）");
    expect(text).toContain("自動更新はありません");
    expect(text).toContain("残りの有効期限にそのパスの日数を足します");
    // 消費税は預かっていない。税込・税抜とは書かない。
    for (const banned of ["税込", "税抜", "税別"]) {
      expect(text).not.toContain(banned);
    }
  });

  it("解約と返金の条件を書く", () => {
    const { container } = render(<TermsOfServicePage />);
    const text = container.textContent ?? "";

    expect(text).toContain("「プラン状況」の画面から");
    expect(text).toContain("iPhoneの「設定」の「サブスクリプション」から、いつでも解約できます");
    expect(text).toContain("その時点の契約期間の終わりまではPremiumをご利用いただけます");
    expect(text).toContain("日割りによる返金は行いません");
    expect(text).toContain("旅行パスは自動更新されないため、解約の手続きはありません");
    expect(text).toContain("お支払い後の返品・返金は、原則としてお受けしません");
    expect(text).toContain(
      "決済が重複した場合、および本サービスの不具合によりPremiumを利用できなかった場合は、お問い合わせのうえ返金します",
    );
    expect(text).toContain("返金したパスの日数分、有効期限を短くします");
    expect(text).toContain("App Storeでの購入の返金は、Appleの定めによります");
  });

  it("事業者の氏名・住所・電話番号を推測して記載しない", () => {
    const { container } = render(<TermsOfServicePage />);
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/\d{2,4}-\d{2,4}-\d{4}/); // 電話番号
    expect(text).not.toMatch(/〒\s*\d{3}-\d{4}/); // 郵便番号
    // 事業者情報ブロックにしか現れない語だけを禁止する。
    // 「神社の所在地」のような本文中の正当な用法は対象外。
    for (const banned of ["運営会社", "運営者名", "代表者", "事業者の所在地", "販売業者"]) {
      expect(text).not.toContain(banned);
    }
  });
});
