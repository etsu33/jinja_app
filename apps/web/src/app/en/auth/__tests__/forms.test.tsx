import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import LoginForm from "../../../login/LoginForm";
import SignupForm from "../../../signup/SignupForm";

const loginMock = vi.fn();
const signupMock = vi.fn();
const loginApiMock = vi.fn();

vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: () => ({ login: loginMock }),
}));

vi.mock("@/lib/api/auth", () => ({
  signup: (...args: unknown[]) => signupMock(...args),
  login: (...args: unknown[]) => loginApiMock(...args),
}));

function signupFailure(status: number | null, data: unknown = null) {
  return Object.assign(new Error(`signup failed: ${status}`), { status, data });
}

function fillSignup(container: HTMLElement, { password = "password123" } = {}) {
  const inputs = container.querySelectorAll("input");
  fireEvent.change(inputs[0], { target: { value: "tester" } });
  fireEvent.change(inputs[1], { target: { value: "tester@example.com" } });
  fireEvent.change(inputs[2], { target: { value: password } });
}

describe("英語のログイン画面（LoginForm locale=en）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("見出し・ラベル・ボタンが英語で、日本語が出ない", () => {
    const { container } = render(<LoginForm next="/en/billing/upgrade" locale="en" />);

    expect(screen.getByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
    expect(screen.getByText("Username")).toBeInTheDocument();
    expect(screen.getByText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(container.textContent ?? "").not.toMatch(/[ぁ-んァ-ン一-龥]/);
  });

  it("新規登録のリンクは英語の新規登録画面へ、戻り先を付けて送る", () => {
    render(<LoginForm next="/en/billing/upgrade?source=detail" locale="en" />);

    expect(screen.getByRole("link", { name: "Create one" })).toHaveAttribute(
      "href",
      `/en/auth/register?returnTo=${encodeURIComponent("/en/billing/upgrade?source=detail")}`,
    );
  });

  it("戻り先が無いときは英語の購入画面を戻り先にする", () => {
    render(<LoginForm locale="en" />);

    expect(screen.getByRole("link", { name: "Create one" })).toHaveAttribute(
      "href",
      `/en/auth/register?returnTo=${encodeURIComponent("/en/billing/upgrade")}`,
    );
  });

  it("未入力・失敗のエラーも英語で出す", async () => {
    loginMock.mockRejectedValue(new Error("401"));
    const { container } = render(<LoginForm locale="en" />);

    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Please enter your username and password.")).toBeInTheDocument();

    const inputs = container.querySelectorAll("input");
    fireEvent.change(inputs[0], { target: { value: "tester" } });
    fireEvent.change(inputs[1], { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Login failed. Please check your username and password.")).toBeInTheDocument();
  });
});

describe("英語の新規登録画面（SignupForm locale=en）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signupMock.mockReset();
    loginApiMock.mockReset();
  });

  it("見出し・ラベル・ボタンが英語で、日本語が出ない", () => {
    const { container } = render(<SignupForm locale="en" />);

    expect(screen.getByRole("heading", { level: 1, name: "Create an account" })).toBeInTheDocument();
    expect(screen.getByText("Email address")).toBeInTheDocument();
    expect(screen.getByText("At least 8 characters")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
    expect(container.textContent ?? "").not.toMatch(/[ぁ-んァ-ン一-龥]/);
  });

  it("送信前のチェックも英語で出し、API は呼ばない", () => {
    const { container } = render(<SignupForm locale="en" />);
    fillSignup(container, { password: "short" });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Your password must be at least 8 characters.")).toBeInTheDocument();
    expect(signupMock).not.toHaveBeenCalled();
  });

  it("Backend の日本語の validation error は出さず、項目ごとの英語にする", async () => {
    signupMock.mockRejectedValue(
      signupFailure(400, { username: ["同じユーザー名が既に登録済みです。"] }),
    );
    const { container } = render(<SignupForm locale="en" />);
    fillSignup(container);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/This username can't be used/)).toBeInTheDocument();
    expect(screen.queryByText(/同じユーザー名/)).not.toBeInTheDocument();
  });

  it("知らない項目の 400 は汎用の英語にする", async () => {
    signupMock.mockRejectedValue(signupFailure(400, { non_field_errors: ["不明なエラー"] }));
    const { container } = render(<SignupForm locale="en" />);
    fillSignup(container);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Please check your entries.")).toBeInTheDocument();
  });

  it("登録できたら戻り先（英語の購入画面）へ進む", async () => {
    signupMock.mockResolvedValue({ id: 1, username: "tester" });
    loginApiMock.mockResolvedValue(undefined);
    const replaceMock = vi.fn();
    vi.stubGlobal("location", { ...window.location, replace: replaceMock });

    const { container } = render(<SignupForm locale="en" />);
    fillSignup(container);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/en/billing/upgrade"));
    vi.unstubAllGlobals();
  });
});
