import { render, screen } from "@testing-library/react";
import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PassCheckoutSection } from "../PassCheckoutSection";

const pushMock = vi.fn();
const startBillingCheckoutMock = vi.fn();
const assignMock = vi.fn();
const trackBillingEventMock = vi.fn();

type MockAuthState = {
  loading: boolean;
  isLoggedIn: boolean;
  user: { id: number } | null;
};

let authState: MockAuthState = {
  loading: false,
  isLoggedIn: true,
  user: { id: 1 },
};

let searchParamsState = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => searchParamsState,
}));

vi.mock("@/lib/api/billing", () => ({
  startBillingCheckout: (passType: string, options?: unknown) => startBillingCheckoutMock(passType, options),
}));

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/analytics/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics/billing")>()),
  trackBillingEvent: (...args: unknown[]) => trackBillingEventMock(...args),
}));

describe("PassCheckoutSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    searchParamsState = new URLSearchParams();
    authState = {
      loading: false,
      isLoggedIn: true,
      user: { id: 1 },
    };
    Object.defineProperty(window, "location", {
      value: { assign: assignMock },
      writable: true,
    });
  });

  it("1日・7日・14日の旅行パスを、英語の名前・期間と米ドルの値段で表示する", () => {
    render(<PassCheckoutSection returnPath="/billing/upgrade" />);

    expect(screen.getByRole("button", { name: /1-Day Pass/ })).toHaveTextContent("$2.99");
    expect(screen.getByRole("button", { name: /7-Day Pass/ })).toHaveTextContent("$7.99");
    expect(screen.getByRole("button", { name: /14-Day Pass/ })).toHaveTextContent("$11.99");
    expect(screen.getByRole("button", { name: /1-Day Pass/ })).toHaveTextContent("24 hours of Premium access");
    expect(screen.getByRole("button", { name: /7-Day Pass/ })).toHaveTextContent("7 days of Premium access");
    expect(screen.getByRole("button", { name: /14-Day Pass/ })).toHaveTextContent("14 days of Premium access");
  });

  it("未ログイン時はログインへ送る", () => {
    authState = {
      loading: false,
      isLoggedIn: false,
      user: null,
    };

    render(<PassCheckoutSection returnPath="/en/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", { name: /7-Day Pass/ }));

    // 英語の購入画面からは、英語のログイン画面へ送る
    expect(pushMock).toHaveBeenCalledWith("/en/auth/login?returnTo=%2Fen%2Fbilling%2Fupgrade");
    expect(startBillingCheckoutMock).not.toHaveBeenCalled();
  });

  it("ログイン済みならcheckout URLへ遷移する", async () => {
    startBillingCheckoutMock.mockResolvedValue({
      session_id: "cs_test_123",
      checkout_url: "https://checkout.stripe.com/c/pay/cs_test_123",
    });

    render(<PassCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", { name: /7-Day Pass/ }));

    await waitFor(() => {
      expect(assignMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_123");
    });
    expect(startBillingCheckoutMock).toHaveBeenCalledWith("7d", { locale: "en" });
  });

  it.each([
    [/1-Day Pass/, "1d"],
    [/14-Day Pass/, "14d"],
  ])("選んだパス（%s）の種類で購入を始める", async (name, passType) => {
    startBillingCheckoutMock.mockResolvedValue({
      session_id: "cs_test_pass",
      checkout_url: "https://checkout.stripe.com/c/pay/cs_test_pass",
    });

    render(<PassCheckoutSection returnPath="/billing/upgrade" />);
    fireEvent.click(screen.getByRole("button", { name }));

    await waitFor(() => {
      expect(startBillingCheckoutMock).toHaveBeenCalledWith(passType, { locale: "en" });
    });
  });

  it("upgrade entry contextにcardIdを保存し、analytics payloadにもcardIdを含める", async () => {
    startBillingCheckoutMock.mockResolvedValue({
      session_id: "cs_test_123",
      checkout_url: "https://checkout.stripe.com/c/pay/cs_test_123",
    });

    render(<PassCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", { name: /7-Day Pass/ }));

    await waitFor(() => {
      expect(assignMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_123");
    });

    expect(window.sessionStorage.getItem("billing:funnel-attribution")).toBeNull();
    expect(JSON.parse(window.sessionStorage.getItem("upgrade:entry-context") ?? "{}")).toEqual({
      entryPoint: null,
      entryStep: null,
      entryCardId: null,
      entryHistoryTheme: null,
    });
    expect(trackBillingEventMock).toHaveBeenCalledWith("upgrade_click", {
      passType: "7d",
      source: null,
      funnelStep: null,
      cardId: null,
      historyTheme: null,
    });
    expect(trackBillingEventMock).toHaveBeenCalledWith("checkout_started", {
      checkoutSessionId: "cs_test_123",
      passType: "7d",
      source: null,
      funnelStep: null,
      cardId: null,
      historyTheme: null,
    });
  });

  it("attribution queryをsessionStorageとanalyticsへ引き渡す", async () => {
    searchParamsState = new URLSearchParams(
      "source=shrine_detail&funnelStep=comparison_preview&cardId=card_1&historyTheme=work",
    );
    startBillingCheckoutMock.mockResolvedValue({
      session_id: "cs_test_456",
      checkout_url: "https://checkout.stripe.com/c/pay/cs_test_456",
    });

    render(<PassCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", { name: /7-Day Pass/ }));

    await waitFor(() => {
      expect(assignMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_456");
    });

    expect(JSON.parse(window.sessionStorage.getItem("upgrade:entry-context") ?? "{}")).toEqual({
      entryPoint: "shrine_detail",
      entryStep: "comparison_preview",
      entryCardId: "card_1",
      entryHistoryTheme: "work",
    });
    expect(trackBillingEventMock).toHaveBeenCalledWith("upgrade_click", {
      passType: "7d",
      source: "shrine_detail",
      funnelStep: "comparison_preview",
      cardId: "card_1",
      historyTheme: "work",
    });
    expect(trackBillingEventMock).toHaveBeenCalledWith("checkout_started", {
      checkoutSessionId: "cs_test_456",
      passType: "7d",
      source: "shrine_detail",
      funnelStep: "comparison_preview",
      cardId: "card_1",
      historyTheme: "work",
    });
  });

  it("未ログイン時はattribution query付きでログインへ送る", () => {
    searchParamsState = new URLSearchParams("source=shrine_detail&cardId=card_1");
    authState = { loading: false, isLoggedIn: false, user: null };

    render(<PassCheckoutSection returnPath="/en/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", { name: /7-Day Pass/ }));

    const [href] = pushMock.mock.calls[0] as [string];
    expect(decodeURIComponent(href)).toBe(
      "/en/auth/login?returnTo=/en/billing/upgrade?source=shrine_detail&cardId=card_1",
    );
    expect(startBillingCheckoutMock).not.toHaveBeenCalled();
  });

  it("checkout失敗時はエラーを表示し遷移しない", async () => {
    startBillingCheckoutMock.mockRejectedValue(new Error("billing checkout 503"));

    render(<PassCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", { name: /7-Day Pass/ }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not open the checkout. Please try again in a moment.");
    expect(alert.textContent).not.toContain("503");
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("自動更新が無いこと、米ドル・カード払い、返金の原則と条件のページへの導線を書く", () => {
    const { container } = render(<PassCheckoutSection returnPath="/en/billing/upgrade" />);
    const text = container.textContent ?? "";
    expect(screen.getByRole("heading", { name: "Travel Pass" })).toBeInTheDocument();
    expect(text).toContain("One-time payment. No subscription.");
    expect(text).toContain("No automatic renewal");
    expect(text).toContain("Access starts after successful payment");
    expect(text).toContain("Prices in USD. Credit card only. Purchases are generally non-refundable, subject to applicable law.");
    expect(screen.getByRole("link", { name: "Travel Pass Terms" })).toHaveAttribute("href", "/en/purchase-terms");
    expect(screen.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", "/en/purchase-terms#refund");
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/en/purchase-terms#privacy");
    // 英語の画面に日本語の文を出さない
    expect(text).not.toMatch(/[ぁ-んァ-ン]/);
  });
});
