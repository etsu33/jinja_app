import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import EnMyPassPage from "../page";

let authState: Record<string, unknown> = { loading: false, isLoggedIn: true, user: { id: 1 } };
let billingState: Record<string, unknown> = { loading: false, status: null, error: null, refresh: vi.fn() };

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => authState,
}));

vi.mock("@/features/billing/hooks/useBilling", () => ({
  useBilling: () => billingState,
}));

const JAPANESE = /[ぁ-んァ-ン一-龥]/;
const DAY = 24 * 60 * 60 * 1000;

function status(overrides: Record<string, unknown> = {}) {
  return {
    plan: "premium",
    is_active: true,
    provider: "stripe",
    current_period_end: new Date(Date.now() + 3 * DAY - 60 * 60 * 1000).toISOString(),
    trial_ends_at: null,
    cancel_at_period_end: false,
    ...overrides,
  };
}

describe("英語の My Pass /en/billing", () => {
  beforeEach(() => {
    authState = { loading: false, isLoggedIn: true, user: { id: 1 } };
    billingState = { loading: false, status: null, error: null, refresh: vi.fn() };
  });

  it("有効なときは Premium active・有効期限（日本時間）・残りの日数を出す", () => {
    billingState = { ...billingState, status: status() };
    const { container } = render(<EnMyPassPage />);

    expect(screen.getByRole("heading", { level: 1, name: "My Pass" })).toBeInTheDocument();
    expect(screen.getByText("Premium active")).toBeInTheDocument();
    expect(screen.getByText(/Valid until .*\(Japan time\)/)).toBeInTheDocument();
    expect(screen.getByText("3 days left")).toBeInTheDocument();
    expect(container.textContent ?? "").not.toMatch(JAPANESE);
  });

  it("有効期限が無い（期限の無い旧プラン）ときは Premium active だけを出す", () => {
    billingState = { ...billingState, status: status({ current_period_end: null }) };
    render(<EnMyPassPage />);

    expect(screen.getByText("Premium active")).toBeInTheDocument();
    expect(screen.queryByText(/Valid until/)).not.toBeInTheDocument();
    expect(screen.queryByText(/left$/)).not.toBeInTheDocument();
  });

  it("パスが無いときは No active pass と購入画面へのリンクを出す", () => {
    billingState = { ...billingState, status: status({ plan: "free", is_active: false, current_period_end: null }) };
    render(<EnMyPassPage />);

    expect(screen.getByText("No active pass")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Travel Passes" })).toHaveAttribute("href", "/en/billing/upgrade");
  });

  it("未ログインのときは英語のログイン画面へ、戻り先を付けて送る", () => {
    authState = { loading: false, isLoggedIn: false, user: null };
    render(<EnMyPassPage />);

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/en/auth/login?returnTo=%2Fen%2Fbilling",
    );
    expect(screen.queryByText("Premium active")).not.toBeInTheDocument();
  });

  it("読み込めなかったときは英語でエラーを出す", () => {
    billingState = { ...billingState, error: "billing status 500" };
    render(<EnMyPassPage />);

    expect(screen.getByText("We could not load your pass. Please try again later.")).toBeInTheDocument();
  });

  it("読み込み中は Loading… を出す", () => {
    billingState = { ...billingState, loading: true };
    render(<EnMyPassPage />);

    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });
});
