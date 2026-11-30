import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HeaderAuthButtons } from "../HeaderAuthButtons";

let pathnameState = "/";
let searchParamsState = new URLSearchParams();
let authState: Record<string, unknown> = { isLoggedIn: false, loading: false, logout: vi.fn() };

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameState,
  useSearchParams: () => searchParamsState,
}));

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => authState,
}));

describe("HeaderAuthButtons", () => {
  beforeEach(() => {
    pathnameState = "/";
    searchParamsState = new URLSearchParams();
    authState = { isLoggedIn: false, loading: false, logout: vi.fn() };
  });

  it("日本語のページでは今までどおり マイページ と ログイン を出す", () => {
    pathnameState = "/concierge";
    render(<HeaderAuthButtons />);

    expect(screen.getByRole("link", { name: "マイページ" })).toHaveAttribute("href", "/mypage?tab=profile");
    expect(screen.getByRole("link", { name: "ログイン" })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=%2Fconcierge",
    );
  });

  it("英語のページでは My Pass と Log in を出し、英語のログイン画面へ戻り先を付けて送る", () => {
    pathnameState = "/en/billing/upgrade";
    searchParamsState = new URLSearchParams("source=detail");
    render(<HeaderAuthButtons />);

    expect(screen.getByRole("link", { name: "My Pass" })).toHaveAttribute("href", "/en/billing");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      `/en/auth/login?returnTo=${encodeURIComponent("/en/billing/upgrade?source=detail")}`,
    );
    expect(screen.queryByText("マイページ")).not.toBeInTheDocument();
  });

  it("英語のページでログイン中は Log out を出す", () => {
    pathnameState = "/en/concierge";
    authState = { isLoggedIn: true, loading: false, logout: vi.fn() };
    render(<HeaderAuthButtons />);

    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
  });
});
