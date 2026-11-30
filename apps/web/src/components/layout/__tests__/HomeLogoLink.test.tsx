import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import HomeLogoLink from "../HomeLogoLink";

let pathnameState = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => pathnameState,
}));

describe("HomeLogoLink", () => {
  it("日本語のページでは今までどおりトップ（/）へ", () => {
    pathnameState = "/shrines/1";
    render(<HomeLogoLink />);

    expect(screen.getByRole("link", { name: "KAMI MUSUBI" })).toHaveAttribute("href", "/");
  });

  it("英語のページでは英語の相談ページ（/en/concierge）へ", () => {
    pathnameState = "/en/billing/upgrade";
    render(<HomeLogoLink />);

    expect(screen.getByRole("link", { name: "KAMI MUSUBI" })).toHaveAttribute("href", "/en/concierge");
  });
});
