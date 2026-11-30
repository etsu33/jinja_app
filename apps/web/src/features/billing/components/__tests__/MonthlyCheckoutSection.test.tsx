import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MonthlyCheckoutSection } from "../MonthlyCheckoutSection";

const pushMock = vi.fn();
const startMonthlyCheckoutMock = vi.fn();
const assignMock = vi.fn();
const trackBillingEventMock = vi.fn();

let authState = { loading: false, isLoggedIn: true, user: { id: 1 } as { id: number } | null };
let searchParamsState = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => searchParamsState,
}));

vi.mock("@/lib/api/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/billing")>()),
  startMonthlyCheckout: () => startMonthlyCheckoutMock(),
}));

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/analytics/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics/billing")>()),
  trackBillingEvent: (...args: unknown[]) => trackBillingEventMock(...args),
}));

const BUTTON = { name: /月額プラン/ } as const;

describe("MonthlyCheckoutSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    searchParamsState = new URLSearchParams();
    authState = { loading: false, isLoggedIn: true, user: { id: 1 } };
    Object.defineProperty(window, "location", { value: { assign: assignMock }, writable: true });
  });

  it("月額780円と、自動更新・解約・お支払いの条件を書く（税込・税抜とは書かない）", () => {
    const { container } = render(<MonthlyCheckoutSection returnPath="/billing/upgrade" />);
    const text = container.textContent ?? "";

    expect(screen.getByRole("button", BUTTON)).toHaveTextContent("780円 / 月");
    expect(text).toContain("1か月ごとに自動で更新され、同じ料金をお支払いいただきます");
    expect(text).toContain("いつでも「プラン状況」から解約でき、解約しても契約期間の終わりまでご利用いただけます");
    expect(text).toContain("お支払いはクレジットカードのみです。表示価格がお支払いの総額です。");
    for (const banned of ["税込", "税抜", "米ドル", "旅行パス"]) {
      expect(text).not.toContain(banned);
    }
  });

  it("未ログインならログインへ送り、申し込みは始めない", () => {
    authState = { loading: false, isLoggedIn: false, user: null };
    searchParamsState = new URLSearchParams("source=concierge_result");
    render(<MonthlyCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", BUTTON));

    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock.mock.calls[0][0]).toContain(encodeURIComponent("/billing/upgrade?source=concierge_result"));
    expect(startMonthlyCheckoutMock).not.toHaveBeenCalled();
  });

  it("ログイン済みなら月額の申し込みを始めて決済画面へ移り、分析イベントに plan を入れる", async () => {
    searchParamsState = new URLSearchParams("source=shrine_detail&cardId=card-1");
    startMonthlyCheckoutMock.mockResolvedValue({ session_id: "cs_1", checkout_url: "https://checkout.stripe.com/c/pay/cs_1" });
    render(<MonthlyCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", BUTTON));

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_1"));
    expect(startMonthlyCheckoutMock).toHaveBeenCalledTimes(1);
    expect(trackBillingEventMock).toHaveBeenCalledWith(
      "upgrade_click",
      expect.objectContaining({ plan: "monthly", source: "shrine_detail", cardId: "card-1" }),
    );
    expect(trackBillingEventMock).toHaveBeenCalledWith(
      "checkout_started",
      expect.objectContaining({ plan: "monthly", checkoutSessionId: "cs_1" }),
    );
    expect(JSON.parse(window.sessionStorage.getItem("upgrade:entry-context") ?? "{}")).toEqual({
      entryPoint: "shrine_detail",
      entryStep: null,
      entryCardId: "card-1",
      entryHistoryTheme: null,
    });
  });

  it("月額プランを利用中（409）なら、プラン状況への案内を出す", async () => {
    const { BillingRequestError } = await import("@/lib/api/billing");
    startMonthlyCheckoutMock.mockRejectedValue(new BillingRequestError("billing checkout 409", 409));
    render(<MonthlyCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", BUTTON));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("すでに月額プランをご利用中です。");
    expect(screen.getByRole("link", { name: "プラン状況" })).toHaveAttribute("href", "/billing");
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("申し込みを始められなかったら、エラーを出して移らない", async () => {
    startMonthlyCheckoutMock.mockRejectedValue(new Error("network"));
    render(<MonthlyCheckoutSection returnPath="/billing/upgrade" />);

    fireEvent.click(screen.getByRole("button", BUTTON));

    expect(await screen.findByRole("alert")).toHaveTextContent("決済画面を開始できませんでした");
    expect(assignMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", BUTTON)).not.toBeDisabled();
  });
});
