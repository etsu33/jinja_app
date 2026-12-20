import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const params = { current: new URLSearchParams() };
vi.mock("next/navigation", () => ({ useSearchParams: () => params.current }));
vi.mock("@/features/map/components/NearbyShrineCardListClient", () => ({
  default: () => <div data-testid="nearby-list" />,
}));
vi.mock("@/components/PlaceSuggestBox", () => ({
  PlaceSuggestBox: ({ onSelect }: { onSelect: (item: unknown) => void }) => (
    <button type="button" onClick={() => onSelect({ id: 9001, name_jp: "見本神社", address: "見本町1-1" })}>
      候補を選ぶ
    </button>
  ),
}));

import MapPageClient from "../MapPageClient";

describe("MapPageClient", () => {
  beforeEach(() => {
    params.current = new URLSearchParams();
  });

  it("選んだ神社の詳細へ進め、内部番号は表示しない", () => {
    const { container } = render(<MapPageClient />);
    expect(screen.getByTestId("nearby-list")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "候補を選ぶ" }));

    expect(screen.getByText("見本神社")).toBeInTheDocument();
    expect(container).not.toHaveTextContent("9001");
    expect(screen.getByRole("link", { name: "詳細を見る" })).toHaveAttribute("href", "/shrines/9001?ctx=map");
  });

  it("tid があれば詳細リンクへ引き継ぐ", () => {
    params.current = new URLSearchParams("tid=306");
    render(<MapPageClient />);

    fireEvent.click(screen.getByRole("button", { name: "候補を選ぶ" }));

    expect(screen.getByRole("link", { name: "詳細を見る" })).toHaveAttribute("href", "/shrines/9001?ctx=map&tid=306");
  });

  it("h1 はページ側に任せ、動かない表示切り替えを出さない", () => {
    render(<MapPageClient />);

    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.queryByRole("button", { name: "一覧" })).toBeNull();
    expect(screen.queryByRole("button", { name: "地図" })).toBeNull();
  });
});
