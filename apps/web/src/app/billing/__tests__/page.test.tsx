import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import BillingPage from "../page";
import type { BillingStatus } from "@/lib/api/billing";

const getBillingStatusMock = vi.fn();
const startBillingPortalMock = vi.fn();
const assignMock = vi.fn();

vi.mock("@/lib/api/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/billing")>()),
  getBillingStatus: () => getBillingStatusMock(),
  startBillingPortal: () => startBillingPortalMock(),
}));

function status(overrides: Partial<BillingStatus> = {}): BillingStatus {
  return {
    plan: "free",
    is_active: false,
    provider: "stripe",
    current_period_end: null,
    trial_ends_at: null,
    cancel_at_period_end: false,
    ...overrides,
  };
}

describe("BillingPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "location", { value: { assign: assignMock }, writable: true });
  });

  it("現在のプランを表示する", async () => {
    getBillingStatusMock.mockResolvedValue(status({ plan: "premium", is_active: true }));

    render(<BillingPage />);

    expect(await screen.findByText("Premium（有効）")).toBeInTheDocument();
  });

  it("実装事実と矛盾するstaleな注記を表示しない", async () => {
    getBillingStatusMock.mockResolvedValue(status());

    const { container } = render(<BillingPage />);
    await waitFor(() => expect(screen.getByText("Free")).toBeInTheDocument());

    const text = container.textContent ?? "";
    // 決済連携は PR-2 / PR-2b で実装済み。「この後でOK」は既に事実に反する。
    expect(text).not.toContain("決済連携はこの後でOK");
    expect(text).not.toContain("まずは「状態が見える」ことを優先");
  });

  it("Premium なら日本時間の期間の終わりと、Premium の案内・月額プランの管理の導線を出す", async () => {
    getBillingStatusMock.mockResolvedValue(
      status({ plan: "premium", is_active: true, current_period_end: "2026-11-10T06:30:00Z" }),
    );

    render(<BillingPage />);

    expect(await screen.findByText("現在の期間の終わり：2026年11月10日 15:30")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Premiumについて見る" })).toHaveAttribute("href", "/billing/upgrade");
    expect(screen.getByRole("button", { name: "月額プランの解約・支払い方法の変更" })).toBeInTheDocument();
  });

  it("Free なら Premium の案内への導線を出し、期限は出さない", async () => {
    getBillingStatusMock.mockResolvedValue(status());

    render(<BillingPage />);

    expect(await screen.findByRole("link", { name: "Premiumについて見る" })).toHaveAttribute("href", "/billing/upgrade");
    expect(screen.queryByText(/有効期限/)).toBeNull();
  });

  it("解約を予約しているなら、期間の終わりまで使えることを出す", async () => {
    getBillingStatusMock.mockResolvedValue(
      status({
        plan: "premium",
        is_active: true,
        current_period_end: "2026-12-30T06:30:00Z",
        cancel_at_period_end: true,
      }),
    );

    render(<BillingPage />);

    expect(await screen.findByText("解約済みです。2026年12月30日 15:30までご利用いただけます。")).toBeInTheDocument();
  });

  it("Free なら月額プランの管理ボタンを出さない", async () => {
    getBillingStatusMock.mockResolvedValue(status());

    render(<BillingPage />);

    await screen.findByText("Free");
    expect(screen.queryByRole("button", { name: "月額プランの解約・支払い方法の変更" })).toBeNull();
  });

  it("管理ボタンで Stripe Customer Portal へ移る", async () => {
    getBillingStatusMock.mockResolvedValue(status({ plan: "premium", is_active: true }));
    startBillingPortalMock.mockResolvedValue({ portal_url: "https://billing.stripe.com/p/session/test" });

    render(<BillingPage />);
    fireEvent.click(await screen.findByRole("button", { name: "月額プランの解約・支払い方法の変更" }));

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith("https://billing.stripe.com/p/session/test"));
  });

  it("Web の月額プランが無い（409）なら、App Store での解約の場所を案内する", async () => {
    const { BillingRequestError } = await import("@/lib/api/billing");
    getBillingStatusMock.mockResolvedValue(status({ plan: "premium", is_active: true }));
    startBillingPortalMock.mockRejectedValue(new BillingRequestError("billing portal 409", 409));

    render(<BillingPage />);
    fireEvent.click(await screen.findByRole("button", { name: "月額プランの解約・支払い方法の変更" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("iPhoneの「設定」の「サブスクリプション」から解約できます");
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("管理画面を開けなかったら、エラーを出す", async () => {
    getBillingStatusMock.mockResolvedValue(status({ plan: "premium", is_active: true }));
    startBillingPortalMock.mockRejectedValue(new Error("network"));

    render(<BillingPage />);
    fireEvent.click(await screen.findByRole("button", { name: "月額プランの解約・支払い方法の変更" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("管理画面を開けませんでした");
  });
});
