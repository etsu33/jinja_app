import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import BillingUpgradePage from "../page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => ({ loading: false, isLoggedIn: true, user: { id: 1 } }),
}));

// 2026-11-30 の決定：日本語の画面では月額プラン（780円、自動更新）だけを売る。旅行パスは英語の画面で売る。
// 申し込みの動きは MonthlyCheckoutSection のテストで確かめる。
describe("BillingUpgradePage", () => {
  it("Heroに製品名とコンセプトを表示する", () => {
    render(<BillingUpgradePage />);
    expect(screen.getByRole("heading", { name: "KAMI MUSUBI Premium" })).toBeInTheDocument();
    expect(screen.getByText("一度の答えではなく、変化を重ねていくために。")).toBeInTheDocument();
  });

  it("現在利用できるPremium価値3本を表示する", () => {
    render(<BillingUpgradePage />);
    for (const value of ["何度でも相談できる", "なぜ今、この神社なのかを深く知る", "前回からの自分の変化を振り返る"]) {
      expect(screen.getByText(value)).toBeInTheDocument();
    }
  });

  it("月額プランの申し込みだけを出し、旅行パスは出さない", () => {
    const { container } = render(<BillingUpgradePage />);
    const text = container.textContent ?? "";
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /月額プラン/ })).toHaveTextContent("780円 / 月");
    for (const banned of ["1日パス", "7日パス", "14日パス", "$2.99", "$7.99", "$11.99", "米ドル", "お休みしています"]) {
      expect(text).not.toContain(banned);
    }
  });

  it("利用規約・プライバシーポリシー・特定商取引法に基づく表記とプラン状況へ到達できる", () => {
    render(<BillingUpgradePage />);
    expect(screen.getByRole("link", { name: "利用規約" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "プライバシーポリシー" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "特定商取引法に基づく表記" })).toHaveAttribute("href", "/tokushoho");
    expect(screen.getByRole("link", { name: "プラン状況を確認する" })).toHaveAttribute("href", "/billing");
  });

  it("将来予定コピーとRecommendation精度の誤認表現を含まない", () => {
    const { container } = render(<BillingUpgradePage />);
    const text = container.textContent ?? "";
    for (const banned of ["今後の拡張機能", "使いやすくしていく予定", "予定です", "もっと自分に合う神社提案", "より自分に合った提案", "精度"]) {
      expect(text).not.toContain(banned);
    }
  });
});
