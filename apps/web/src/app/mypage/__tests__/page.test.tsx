import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getFavoritesServer: vi.fn(),
  getConciergeThreadsServer: vi.fn(),
  getReflectionsServer: vi.fn(),
  getBillingStatusServer: vi.fn(),
}));

vi.mock("@/lib/api/favorites.server", () => ({ getFavoritesServer: mocks.getFavoritesServer }));
vi.mock("@/lib/api/concierge.server", () => ({ getConciergeThreadsServer: mocks.getConciergeThreadsServer }));
vi.mock("@/lib/api/reflections.server", () => ({ getReflectionsServer: mocks.getReflectionsServer }));
vi.mock("@/lib/api/billing.server", () => ({ getBillingStatusServer: mocks.getBillingStatusServer }));

vi.mock("@/components/views/MyPageView", () => ({
  default: ({
    favorites,
    favoritesFetchFailed,
    threads,
    threadsFetchFailed,
    reflections,
    reflectionsFetchFailed,
    billingStatus,
  }: {
    favorites: unknown[];
    favoritesFetchFailed: boolean;
    threads: unknown[];
    threadsFetchFailed: boolean;
    reflections: unknown[];
    reflectionsFetchFailed: boolean;
    billingStatus: { plan?: string } | null;
  }) => (
    <div
      data-testid="hub"
      data-favorites={favorites.length}
      data-favorites-failed={String(favoritesFetchFailed)}
      data-threads={threads.length}
      data-threads-failed={String(threadsFetchFailed)}
      data-reflections={reflections.length}
      data-reflections-failed={String(reflectionsFetchFailed)}
      data-plan={billingStatus?.plan ?? "none"}
    />
  ),
}));

const BILLING = { plan: "free", is_active: false };

describe("/mypage page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getBillingStatusServer.mockResolvedValue(BILLING);
    mocks.getReflectionsServer.mockResolvedValue({ items: [{ id: 20 }], hasNext: false });
  });

  it("正常系: 4つのdata sourceをHUBへ渡す", async () => {
    mocks.getFavoritesServer.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    mocks.getConciergeThreadsServer.mockResolvedValue([{ id: 10 }]);

    const { default: Page } = await import("../page");
    render(await Page());

    const hub = screen.getByTestId("hub");
    expect(hub).toHaveAttribute("data-favorites", "2");
    expect(hub).toHaveAttribute("data-favorites-failed", "false");
    expect(hub).toHaveAttribute("data-threads", "1");
    expect(hub).toHaveAttribute("data-threads-failed", "false");
    expect(hub).toHaveAttribute("data-reflections", "1");
    expect(hub).toHaveAttribute("data-reflections-failed", "false");
    expect(hub).toHaveAttribute("data-plan", "free");
  });

  it("振り返りの取得に失敗しても、HUB全体は落とさずsection単位でfail-safeにする", async () => {
    mocks.getFavoritesServer.mockResolvedValue([{ id: 1 }]);
    mocks.getConciergeThreadsServer.mockResolvedValue([{ id: 10 }]);
    mocks.getReflectionsServer.mockRejectedValue(new Error("getReflectionsServer failed: 500"));

    const { default: Page } = await import("../page");
    render(await Page());

    const hub = screen.getByTestId("hub");
    expect(hub).toHaveAttribute("data-reflections-failed", "true");
    expect(hub).toHaveAttribute("data-reflections", "0");
    expect(hub).toHaveAttribute("data-favorites", "1");
    expect(hub).toHaveAttribute("data-threads", "1");
  });

  it("相談履歴の取得に失敗しても、HUB全体は落とさずsection単位でfail-safeにする", async () => {
    mocks.getFavoritesServer.mockResolvedValue([{ id: 1 }]);
    mocks.getConciergeThreadsServer.mockRejectedValue(new Error("getConciergeThreadsServer failed: 500"));

    const { default: Page } = await import("../page");
    render(await Page());

    const hub = screen.getByTestId("hub");
    expect(hub).toHaveAttribute("data-threads-failed", "true");
    expect(hub).toHaveAttribute("data-threads", "0");
    expect(hub).toHaveAttribute("data-favorites", "1");
    expect(hub).toHaveAttribute("data-favorites-failed", "false");
  });

  it("お気に入りの取得に失敗しても、HUB全体は落とさずsection単位でfail-safeにする", async () => {
    mocks.getFavoritesServer.mockRejectedValue(new Error("network error"));
    mocks.getConciergeThreadsServer.mockResolvedValue([{ id: 10 }]);

    const { default: Page } = await import("../page");
    render(await Page());

    const hub = screen.getByTestId("hub");
    expect(hub).toHaveAttribute("data-favorites-failed", "true");
    expect(hub).toHaveAttribute("data-favorites", "0");
    expect(hub).toHaveAttribute("data-threads", "1");
    expect(hub).toHaveAttribute("data-threads-failed", "false");
  });
});
