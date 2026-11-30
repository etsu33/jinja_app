import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import EnPurchaseTermsPage from "../page";
import { BILLING_PASSES } from "@/lib/billing/passes";
import { CONTACT_EMAIL } from "@/lib/contact";

describe("旅行パスの条件の英語の要約 /en/purchase-terms", () => {
  it("見出しと各章を出す", () => {
    render(<EnPurchaseTermsPage />);

    expect(screen.getByRole("heading", { level: 1, name: "KAMI MUSUBI Travel Pass — Key Terms" })).toBeInTheDocument();
    for (const title of [
      "About the Travel Pass",
      "Pricing and Validity (Web)",
      "Payment",
      "Refund Policy",
      "Your Data and Privacy",
      "About Shrine Recommendations",
      "Contact and Legal Information",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
  });

  it("値段は購入画面と同じで、自動更新が無いことを書く", () => {
    const { container } = render(<EnPurchaseTermsPage />);
    const text = container.textContent ?? "";

    for (const pass of BILLING_PASSES) {
      expect(text).toContain(pass.labelEn);
      expect(text).toContain(`US${pass.priceLabel}`);
    }
    expect(text).toContain("No subscription. No automatic renewal. No recurring charges.");
  });

  it("購入画面からのリンク先（返金・データ）に印がある", () => {
    const { container } = render(<EnPurchaseTermsPage />);

    expect(container.querySelector("#refund")).not.toBeNull();
    expect(container.querySelector("#privacy")).not.toBeNull();
  });

  it("アカウント削除で購入の記録も消すこと（日本語のプライバシーポリシーと同じ）を書く", () => {
    const { container } = render(<EnPurchaseTermsPage />);
    const text = container.textContent ?? "";

    expect(text).toContain("are deleted together with your account");
    expect(text).not.toContain("may be retained");
  });

  it("結果を保証しないこと、日本語版が正本であること、連絡先を書く", () => {
    const { container } = render(<EnPurchaseTermsPage />);
    const text = container.textContent ?? "";

    expect(text).toContain("We do not guarantee spiritual benefits, the fulfillment of wishes, or any particular outcome");
    expect(text).toContain("The Japanese versions of our legal documents are the official versions and prevail");
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
    expect(screen.getByRole("link", { name: "Terms of Service (Japanese)" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy Policy (Japanese)" })).toHaveAttribute("href", "/privacy");
    expect(
      screen.getByRole("link", { name: "Legal Disclosure under the Specified Commercial Transactions Act (Japanese)" }),
    ).toHaveAttribute("href", "/tokushoho");
  });
});
