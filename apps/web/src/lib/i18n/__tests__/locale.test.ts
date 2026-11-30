import { describe, expect, it } from "vitest";

import { localeFromPathname } from "@/lib/i18n/locale";

describe("localeFromPathname", () => {
  it("/en と /en/ の下は英語", () => {
    expect(localeFromPathname("/en")).toBe("en");
    expect(localeFromPathname("/en/billing")).toBe("en");
    expect(localeFromPathname("/en/concierge")).toBe("en");
  });

  it("それ以外は日本語（/enter のような似た名前も日本語）", () => {
    expect(localeFromPathname("/")).toBe("ja");
    expect(localeFromPathname("/billing")).toBe("ja");
    expect(localeFromPathname("/enter")).toBe("ja");
    expect(localeFromPathname(null)).toBe("ja");
  });
});
