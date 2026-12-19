import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CompassClient from "../CompassClient";
import CompassEntryTracker from "../CompassEntryTracker";

const analytics = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics/searchEvents", () => ({ trackSearchEvent: analytics.track }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));

afterEach(() => { cleanup(); vi.useRealTimers(); });
beforeEach(() => { analytics.track.mockClear(); window.history.pushState({}, "", "/compass"); });

describe("Compass initial rendering", () => {
  it("renders the initial form without a build-time month or personal data and blocks interaction", () => {
    const html = renderToString(<CompassClient />);
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html;
    expect(wrapper.textContent).toContain("今月の参拝コンパス");
    expect(wrapper.textContent).toContain("出発地点と生年月日");
    expect(wrapper.textContent).not.toMatch(/\d{4}年\d{1,2}月/);
    expect(wrapper.textContent).not.toContain("ログイン中は");
    expect(wrapper.textContent).toContain("出発地点は設定されていません。");
    expect(wrapper.firstElementChild).toHaveAttribute("inert");
    expect(wrapper.firstElementChild).toHaveAttribute("aria-busy", "true");
    for (const name of ["生年月日の年", "生年月日の月", "生年月日の日"]) {
      const input = wrapper.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`);
      expect(input).not.toBeNull();
      expect(input?.value).toBe("");
    }
  });

  it.each([
    [new Date(2026, 11, 31, 23, 59), "2026年12月"],
    [new Date(2027, 0, 1, 0, 0), "2027年1月"],
    [new Date(2027, 0, 31, 23, 59), "2027年1月"],
    [new Date(2027, 1, 1, 0, 0), "2027年2月"],
  ])("uses local browser month at %s", (now, expected) => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const { container } = render(<CompassClient />);
    expect(screen.getByText(expected)).toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveAttribute("inert");
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "false");
  });

  it.each([["?ref=home", "home"], ["?ref=other", "direct"], ["", "direct"]])(
    "tracks %s only once through re-renders", (query, source) => {
      window.history.pushState({}, "", `/compass${query}`);
      const { rerender } = render(<CompassEntryTracker />);
      rerender(<CompassEntryTracker />);
      expect(analytics.track).toHaveBeenCalledTimes(1);
      expect(analytics.track).toHaveBeenCalledWith("compass_entry", { referrer_source: source });
    },
  );
});
