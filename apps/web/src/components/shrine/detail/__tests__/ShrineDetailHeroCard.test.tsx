import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ShrineDetailHeroCard from "../ShrineDetailHeroCard";

// 見出しの面（Visual Direction v1 承認記録 §12 D2・D3）
describe("ShrineDetailHeroCard", () => {
  it("神社名を唯一の h1 として表示し、所在地を添える", () => {
    render(<ShrineDetailHeroCard title="乃木神社" address="東京都港区赤坂8-11-27" />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "乃木神社" })).toBeInTheDocument();
    expect(screen.getByText("東京都港区赤坂8-11-27")).toBeInTheDocument();
  });

  it("画像が無いときは写真を作らず、紺の面に名前と所在地を出す（空の枠も置かない）", () => {
    const { container } = render(<ShrineDetailHeroCard title="乃木神社" address="東京都港区" imageUrl={null} />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector(".aspect-video")).not.toBeInTheDocument();
    expect(container.querySelector(".bg-slate-100")).not.toBeInTheDocument();
    const fallback = screen.getByTestId("shrine-detail-hero-fallback");
    expect(fallback.className).toContain("var(--kt-world-ground)");
    expect(fallback).toHaveTextContent("乃木神社");
    expect(fallback).toHaveTextContent("東京都港区");
  });

  it("画像の URL が空白だけのときも画像なしとして扱う", () => {
    const { container } = render(<ShrineDetailHeroCard title="乃木神社" imageUrl="   " />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(screen.getByTestId("shrine-detail-hero-fallback")).toBeInTheDocument();
  });

  it("画像があるときは 16:9 の領域に置き、下側を紺へ溶かす暗幕を重ねる（§10.2）", () => {
    const { container } = render(
      <ShrineDetailHeroCard title="乃木神社" imageUrl="https://example.com/photo.jpg" />,
    );
    expect(screen.getByAltText("乃木神社")).toBeInTheDocument();
    expect(container.querySelector(".aspect-video")).toBeInTheDocument();
    const scrim = screen.getByTestId("shrine-detail-hero-scrim");
    expect(scrim).toHaveAttribute("aria-hidden", "true");
    expect(scrim.className).toContain("var(--kt-color-overlay-default)");
    expect(scrim.className).toContain("var(--kt-world-ground)");
    expect(screen.queryByTestId("shrine-detail-hero-fallback")).not.toBeInTheDocument();
  });

  it("代表写真に作者と権利表示を添える", () => {
    const photo = { url: "https://example.com/signed", width: 100, height: 100, alt: "拝殿", creator: "作者", license_name: "CC BY 2.0", license_url: "https://example.com/license", source_url: "https://example.com/source", attribution_text: "credit", modification_note: "縮小", url_expires_in: 600 };
    const {container} = render(<ShrineDetailHeroCard title="神社" imageUrl={photo.url} photo={photo} />);
    expect(screen.getByAltText("拝殿")).toHaveAttribute("src", photo.url);
    expect(container).toHaveTextContent("作者");
    expect(screen.getByRole("link", { name: "CC BY 2.0" })).toHaveAttribute("rel", "noreferrer noopener");
    expect(screen.getByRole("link", { name: "出典" })).toHaveAttribute("href", photo.source_url);
    expect(container).toHaveTextContent("縮小");
  });

  it("操作（経路・お気に入り）を見出しの面のすぐ下に置く", () => {
    render(<ShrineDetailHeroCard title="乃木神社" actions={<button type="button">経路を見る</button>} />);
    const hero = screen.getByTestId("shrine-detail-hero");
    expect(hero).toContainElement(screen.getByRole("button", { name: "経路を見る" }));
  });

  it("神社名は主な文字の色で、明朝の見出しの書体を使う", () => {
    render(<ShrineDetailHeroCard title="乃木神社" />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.className).toContain("text-[var(--kt-color-text-primary)]");
    expect(heading.className).toContain("var(--kt-world-font-display)");
  });
});
