import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HeaderPrimaryNav } from "../HeaderPrimaryNav";
import { PRIMARY_NAV_ITEMS } from "@/components/navigation/primaryNavItems";

let pathnameState = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameState,
}));

// MD-01（2026-12-15 母艦承認）・承認記録 §11.1・§11.6 の契約を固定する。
describe("HeaderPrimaryNav", () => {
  beforeEach(() => {
    pathnameState = "/";
  });

  it("項目は 相談する・神社を探す・今月の参拝コンパス の3つ（マイページは HeaderAuthButtons が出す）", () => {
    expect(PRIMARY_NAV_ITEMS).toEqual([
      { href: "/concierge", label: "相談する" },
      { href: "/shrines", label: "神社を探す" },
      { href: "/compass", label: "今月の参拝コンパス" },
    ]);
  });

  it("日本語のページでは3つのリンクを正しい行き先で出す", () => {
    render(<HeaderPrimaryNav />);
    const list = screen.getByRole("list", { name: "主なメニュー" });

    expect(within(list).getByRole("link", { name: "相談する" })).toHaveAttribute("href", "/concierge");
    expect(within(list).getByRole("link", { name: "神社を探す" })).toHaveAttribute("href", "/shrines");
    expect(within(list).getByRole("link", { name: "今月の参拝コンパス" })).toHaveAttribute("href", "/compass");
  });

  it("記録（/records）とお気に入り（/favorites）を出さない", () => {
    const { container } = render(<HeaderPrimaryNav />);

    expect(screen.queryByRole("link", { name: /記録/ })).toBeNull();
    container.querySelectorAll("a").forEach((a) => {
      expect(a.getAttribute("href")).not.toMatch(/^\/(records|favorites)(\/|\?|$)/);
    });
    for (const item of PRIMARY_NAV_ITEMS) {
      expect(item.href).not.toMatch(/^\/(records|favorites)/);
    }
  });

  it("今いるページの項目に aria-current=page を付ける（配下のページも含む）", () => {
    pathnameState = "/concierge/thread-1";
    render(<HeaderPrimaryNav />);
    const list = screen.getByRole("list", { name: "主なメニュー" });

    expect(within(list).getByRole("link", { name: "相談する" })).toHaveAttribute("aria-current", "page");
    expect(within(list).getByRole("link", { name: "神社を探す" })).not.toHaveAttribute("aria-current");
  });

  it("英語のページ（/en の下）ではナビを出さない", () => {
    pathnameState = "/en/concierge";
    const { container } = render(<HeaderPrimaryNav />);

    expect(container).toBeEmptyDOMElement();
  });

  it("狭い画面用のメニューを開くと、同じ3項目を出す", () => {
    render(<HeaderPrimaryNav />);
    fireEvent.click(screen.getByRole("button", { name: "メニューを開く" }));

    const menu = screen.getByRole("navigation", { name: "メニュー" });
    const labels = within(menu)
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(labels).toEqual(["相談する", "神社を探す", "今月の参拝コンパス"]);
  });
});
