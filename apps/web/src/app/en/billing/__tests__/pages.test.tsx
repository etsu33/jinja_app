import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import EnBillingCancelPage from "../cancel/page";
import EnBillingSuccessPage from "../success/page";
import EnBillingUpgradePage from "../upgrade/page";

let searchParamsState = new URLSearchParams();
let billingState: Record<string, unknown> = { loading: false, status: null, error: null, refresh: vi.fn() };
const trackBillingEventMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => searchParamsState,
}));

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => ({ loading: false, isLoggedIn: true, user: { id: 1 } }),
}));

vi.mock("@/features/billing/hooks/useBilling", () => ({
  useBilling: () => billingState,
}));

vi.mock("@/lib/analytics/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics/billing")>()),
  trackBillingEvent: (...args: unknown[]) => trackBillingEventMock(...args),
}));

const JAPANESE = /[ぁ-んァ-ン]/;

describe("英語の購入画面 /en/billing/upgrade", () => {
  it("旅行パス3つだけを出し、月額プランは出さない", () => {
    const { container } = render(<EnBillingUpgradePage />);
    const text = container.textContent ?? "";

    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(text).not.toContain("780");
    expect(text).not.toMatch(/monthly/i);
    expect(text).not.toMatch(JAPANESE);
  });
});

describe("英語の完了画面 /en/billing/success", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchParamsState = new URLSearchParams();
    billingState = { loading: false, status: null, error: null, refresh: vi.fn() };
  });

  it("checkout の ID が無ければ、購入画面へ戻す", () => {
    render(<EnBillingSuccessPage />);

    expect(screen.getByRole("heading", { name: "We could not find your checkout" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the Travel Pass" })).toHaveAttribute("href", "/en/billing/upgrade");
  });

  it("Premium が有効なら、日本時間の期限を英語で出す", () => {
    searchParamsState = new URLSearchParams("checkout_session_id=cs_1");
    billingState = {
      loading: false,
      error: null,
      refresh: vi.fn(),
      status: { plan: "premium", is_active: true, current_period_end: "2026-11-10T06:30:00Z" },
    };

    const { container } = render(<EnBillingSuccessPage />);

    expect(screen.getByRole("heading", { name: "Your pass is active" })).toBeInTheDocument();
    expect(screen.getByText("Valid until Nov 10, 2026, 3:30 PM (Japan time)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find a shrine" })).toHaveAttribute("href", "/en/concierge");
    expect(trackBillingEventMock).toHaveBeenCalledWith("checkout_success", expect.objectContaining({ checkoutSessionId: "cs_1" }));
    expect(trackBillingEventMock).toHaveBeenCalledWith("premium_active", expect.objectContaining({ checkoutSessionId: "cs_1" }));
    expect(container.textContent ?? "").not.toMatch(JAPANESE);
  });

  it("まだ反映されていなければ、確認中と出す", () => {
    searchParamsState = new URLSearchParams("checkout_session_id=cs_1");
    billingState = {
      loading: false,
      error: null,
      refresh: vi.fn(),
      status: { plan: "free", is_active: false, current_period_end: null },
    };

    render(<EnBillingSuccessPage />);

    expect(screen.getByRole("heading", { name: "Confirming your payment" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check again" })).toBeInTheDocument();
  });
});

describe("英語の中断画面 /en/billing/cancel", () => {
  it("課金されていないことと、戻り先を英語で出す", () => {
    const { container } = render(<EnBillingCancelPage />);

    expect(screen.getByRole("heading", { name: "Checkout canceled" })).toBeInTheDocument();
    expect(screen.getByText("You have not been charged. You can buy a pass whenever you are ready.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the Travel Pass" })).toHaveAttribute("href", "/en/billing/upgrade");
    expect(screen.getByRole("link", { name: "Back to find a shrine" })).toHaveAttribute("href", "/en/concierge");
    expect(container.textContent ?? "").not.toMatch(JAPANESE);
  });
});
