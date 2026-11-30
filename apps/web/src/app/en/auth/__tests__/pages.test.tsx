import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const loginFormMock = vi.fn((_props: { next?: string | null; locale?: string }) => <div />);
const signupFormMock = vi.fn((_props: { returnTo?: string | null; locale?: string }) => <div />);

vi.mock("../../../login/LoginForm", () => ({
  default: (props: { next?: string | null; locale?: string }) => loginFormMock(props),
}));
vi.mock("../../../signup/SignupForm", () => ({
  default: (props: { returnTo?: string | null; locale?: string }) => signupFormMock(props),
}));

describe("英語のログイン・新規登録のページ", () => {
  it("/en/auth/login は英語のフォームに戻り先を渡す", async () => {
    const { default: Page } = await import("../login/page");
    render(await Page({ searchParams: { returnTo: "/en/billing/upgrade" } }));

    expect(loginFormMock).toHaveBeenCalledWith({ next: "/en/billing/upgrade", locale: "en" });
  });

  it("/en/auth/register は英語のフォームに戻り先を渡す", async () => {
    const { default: Page } = await import("../register/page");
    render(await Page({ searchParams: { returnTo: "/en/billing/upgrade" } }));

    expect(signupFormMock).toHaveBeenCalledWith({ returnTo: "/en/billing/upgrade", locale: "en" });
  });

  it("許可していない戻り先は渡さない", async () => {
    const { default: Page } = await import("../login/page");
    render(await Page({ searchParams: { returnTo: "https://evil.example.com" } }));

    expect(loginFormMock).toHaveBeenLastCalledWith({ next: null, locale: "en" });
  });
});
