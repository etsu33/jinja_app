import { describe, expect, it } from "vitest";

import { formatRemainingEn } from "@/lib/billing/passes";

const NOW = new Date("2026-12-01T00:00:00Z");
const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe("formatRemainingEn（英語の My Pass の残りの期間）", () => {
  it("日の単位で切り上げる", () => {
    expect(formatRemainingEn(at(2 * DAY + 3 * HOUR), NOW)).toBe("3 days left");
    expect(formatRemainingEn(at(7 * DAY), NOW)).toBe("7 days left");
  });

  it("ちょうど1日なら 1 day left", () => {
    expect(formatRemainingEn(at(DAY), NOW)).toBe("1 day left");
  });

  it("1日を切ったら Less than a day left", () => {
    expect(formatRemainingEn(at(5 * HOUR), NOW)).toBe("Less than a day left");
  });

  it("期限切れ・日付なし・読めない日付は null", () => {
    expect(formatRemainingEn(at(-HOUR), NOW)).toBeNull();
    expect(formatRemainingEn(null, NOW)).toBeNull();
    expect(formatRemainingEn("not-a-date", NOW)).toBeNull();
  });
});
