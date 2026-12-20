import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ShrineCard } from "../ShrineCard";

vi.mock("@/lib/analytics/searchEvents", () => ({ trackSearchEvent: vi.fn() }));

describe("ShrineCard 表示内容", () => {
  it("タグから推薦文を組み立てず、「選ぶ理由」も出さない", () => {
    const { container } = render(<ShrineCard name="見本神社" tags={["縁結び"]} />);

    expect(screen.getAllByText("縁結び")).toHaveLength(1);
    expect(container).not.toHaveTextContent("選ぶ理由");
    expect(container).not.toHaveTextContent("候補です");
  });

  it("画像が無いときは空の画像枠を出さず、あるときは画像を出す", () => {
    const { container, rerender } = render(<ShrineCard name="見本神社" />);
    expect(container.querySelector(".w-28")).toBeNull();

    rerender(<ShrineCard name="見本神社" imageUrl="/sample.png" />);
    expect(screen.getByRole("img", { name: "見本神社" })).toBeInTheDocument();
  });

  it("名前と住所を途中で切らずに折り返す", () => {
    render(<ShrineCard name="長い名前の見本神社" address="見本県見本市見本町" />);

    for (const text of ["長い名前の見本神社", "見本県見本市見本町"]) {
      expect(screen.getByText(text)).toHaveClass("break-words");
      expect(screen.getByText(text)).not.toHaveClass("truncate");
    }
  });
});
