import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let pathnameState: string | null = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => pathnameState,
}));

import { LegalFooter } from "../LegalFooter";
import { CONTACT_MAILTO_HREF } from "@/lib/contact";

// HomeContactFooter と同じ、Mother Ship承認済みの契約値。
// LegalFooter が別のアドレスを持ち始めていないことをここでも固定する。
const APPROVED_HREF =
  "mailto:j33db05@gmail.com?subject=KAMI%20MUSUBI%20%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B";

describe("LegalFooter", () => {
  it("利用規約とプライバシーポリシーへのリンクを持つ", () => {
    render(<LegalFooter />);

    expect(screen.getByRole("link", { name: "利用規約" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "プライバシーポリシー" })).toHaveAttribute(
      "href",
      "/privacy",
    );
  });

  it("特定商取引法に基づく表記へのリンクを、プライバシーポリシーとお問い合わせの間に持つ", () => {
    render(<LegalFooter />);

    expect(screen.getByRole("link", { name: "特定商取引法に基づく表記" })).toHaveAttribute("href", "/tokushoho");
    const names = screen.getAllByRole("link").map((link) => link.textContent);
    expect(names).toEqual(["利用規約", "プライバシーポリシー", "特定商取引法に基づく表記", "お問い合わせ"]);
  });

  it("お問い合わせの承認済みmailto契約を共有する", () => {
    render(<LegalFooter />);

    const href = screen.getByRole("link", { name: "お問い合わせ" }).getAttribute("href");
    expect(href).toBe(APPROVED_HREF);
    expect(CONTACT_MAILTO_HREF).toBe(APPROVED_HREF);
  });

  it("スティッキーにせず、CTAより弱い表示に留める", () => {
    const { container } = render(<LegalFooter />);
    const footer = container.querySelector("footer");

    expect(footer).not.toBeNull();
    expect(footer?.className ?? "").not.toContain("sticky");
    expect(footer?.className ?? "").not.toContain("fixed");
    // Visual Direction v1 §10.2（2026-12-15）: フッターは奥に沈む暗い背景（濃紺）にする。
    // 浮いた面・金などCTAより目立つ面は敷かない。
    const bgClasses = (footer?.className ?? "").split(/\s+/).filter((c) => c.startsWith("bg-"));
    expect(bgClasses).toEqual(["bg-[var(--kt-world-ground-deep)]"]);
  });

  it("375px幅でも横スクロールを生む固定幅を持たない", () => {
    const { container } = render(<LegalFooter />);

    // jsdom はレイアウトを計算しないため実測はできない。
    // 代わりに「横あふれの原因になる指定が無いこと」を静的に固定する。
    for (const el of Array.from(container.querySelectorAll("*"))) {
      const className = el.getAttribute("class") ?? "";
      expect(className).not.toMatch(/(^|\s)w-\[\d{3,}px\]/);
      expect(className).not.toMatch(/(^|\s)min-w-\[\d{3,}px\]/);
      expect(el.getAttribute("style") ?? "").not.toContain("width");
    }
    // 折り返して縦に積めること
    expect(container.querySelector("nav")?.className ?? "").toContain("flex-wrap");
  });

  describe("英語のページ（/en の下）", () => {
    afterEach(() => {
      pathnameState = "/";
    });

    it("英語で出し、日本語版しかない文書には (Japanese) を付ける", () => {
      pathnameState = "/en/billing/upgrade";
      render(<LegalFooter />);

      const links = screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
      expect(links).toEqual([
        ["Travel Pass Terms", "/en/purchase-terms"],
        ["Terms of Service (Japanese)", "/terms"],
        ["Privacy Policy (Japanese)", "/privacy"],
        ["Legal Disclosure (Japanese)", "/tokushoho"],
        ["Contact", APPROVED_HREF],
      ]);
      expect(screen.getByRole("contentinfo")).toHaveAttribute("aria-label", "Terms and policies");
    });

    it("/en の下の相談ページでも英語で出す", () => {
      pathnameState = "/en/concierge";
      render(<LegalFooter />);

      expect(screen.getByRole("link", { name: "Contact" })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "利用規約" })).not.toBeInTheDocument();
    });
  });
});
