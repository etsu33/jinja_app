import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getReflections: vi.fn(), useAuth: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/api/reflections.server", () => ({ getReflectionsServer: mocks.getReflections }));
vi.mock("@/lib/auth/AuthProvider", () => ({ useAuth: mocks.useAuth }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

import Page from "../page";

const item = {
  id: 1,
  user: 1,
  shrine: 76,
  shrine_name: "箭弓稲荷神社",
  history_theme: "",
  prompt: "",
  answer: "1行目\n2行目",
  mood_before: "",
  mood_after: "晴れやか",
  created_at: "2026-12-20T03:00:00Z",
};

async function renderPage(page?: string | string[]) {
  render(await Page({ searchParams: Promise.resolve({ page }) }));
}

describe("/mypage/reflections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useAuth.mockReturnValue({ loading: false, isLoggedIn: true });
    mocks.getReflections.mockResolvedValue({ items: [item], hasNext: false });
  });

  it("本文を省略せず表示し、1ページだけならページ送りを出さない", async () => {
    await renderPage();

    expect(mocks.getReflections).toHaveBeenCalledWith(1);
    const answer = screen.getByText(/1行目/);
    expect(answer.textContent).toBe("1行目\n2行目");
    expect(answer.className).not.toContain("line-clamp");
    expect(screen.getByText("参拝後：晴れやか")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("前後のページへ移動できる", async () => {
    mocks.getReflections.mockResolvedValue({ items: [item], hasNext: true });
    await renderPage("2");

    expect(mocks.getReflections).toHaveBeenCalledWith(2);
    expect(screen.getByRole("link", { name: "新しい記録" })).toHaveAttribute("href", "/mypage/reflections");
    expect(screen.getByRole("link", { name: "以前の記録" })).toHaveAttribute("href", "/mypage/reflections?page=3");
  });

  it.each(["0", "-1", "abc", "1&user=2", ["2", "3"]])("不正なページ %s は1ページ目にする", async (page) => {
    await renderPage(page);
    expect(mocks.getReflections).toHaveBeenCalledWith(1);
  });

  it("0件のときは案内を出す", async () => {
    mocks.getReflections.mockResolvedValue({ items: [], hasNext: false });
    await renderPage();
    expect(screen.getByText("参拝後の振り返りが、ここに残ります。")).toBeInTheDocument();
  });

  it("取得失敗時は再読み込みと前のページへの導線を残す", async () => {
    mocks.getReflections.mockRejectedValue(new Error("failed"));
    await renderPage("2");

    expect(screen.getByRole("alert")).toHaveTextContent("振り返りを読み込めませんでした。");
    expect(screen.getByRole("link", { name: "新しい記録" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "もう一度読み込む" }));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("未ログインではログイン導線だけを出す", async () => {
    mocks.useAuth.mockReturnValue({ loading: false, isLoggedIn: false });
    await renderPage();

    expect(screen.getByRole("link", { name: "ログインへ" })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=%2Fmypage%2Freflections",
    );
    expect(screen.queryByText(/1行目/)).toBeNull();
  });
});
