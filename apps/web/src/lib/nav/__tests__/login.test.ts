import { describe, expect, it } from "vitest";

import {
  buildLoginHref,
  buildRegisterHref,
  sanitizeReturnTo,
} from "@/lib/nav/login";

describe("sanitizeReturnTo", () => {
  it("内部パスは通す", () => {
    expect(sanitizeReturnTo("/mypage")).toBe("/mypage");
  });

  it("/concierge は復帰先として通す", () => {
    expect(sanitizeReturnTo("/concierge")).toBe("/concierge");
  });

  it("/billing/upgrade は復帰先として通す", () => {
    expect(sanitizeReturnTo("/billing/upgrade")).toBe("/billing/upgrade");
  });

  it("英語の購入画面 /en/billing/upgrade は復帰先として通す", () => {
    expect(sanitizeReturnTo("/en/billing/upgrade?source=detail")).toBe("/en/billing/upgrade?source=detail");
    expect(buildLoginHref("/en/billing/upgrade")).toBe("/auth/login?returnTo=%2Fen%2Fbilling%2Fupgrade");
  });

  it("英語のログイン・新規登録の画面への href を作る", () => {
    expect(buildLoginHref("/en/billing/upgrade", { locale: "en" })).toBe(
      "/en/auth/login?returnTo=%2Fen%2Fbilling%2Fupgrade",
    );
    expect(buildRegisterHref("/en/billing/upgrade", { locale: "en" })).toBe(
      "/en/auth/register?returnTo=%2Fen%2Fbilling%2Fupgrade",
    );
    expect(buildLoginHref(null, { locale: "en" })).toBe("/en/auth/login");
  });

  it("英語の相談ページ・神社ページも復帰先として通す（ヘッダーの Log in から戻れるように）", () => {
    expect(sanitizeReturnTo("/en/concierge")).toBe("/en/concierge");
    expect(sanitizeReturnTo("/en/shrines/1")).toBe("/en/shrines/1");
  });

  it("英語のログイン画面そのものは復帰先にしない", () => {
    expect(sanitizeReturnTo("/en/auth/login")).toBeNull();
  });

  it("/en 配下でも購入画面以外は復帰先にしない", () => {
    expect(sanitizeReturnTo("/en/purchase-terms")).toBeNull();
  });

  it("/favorites は復帰先として通す", () => {
    expect(sanitizeReturnTo("/favorites")).toBe("/favorites");
  });

  it("/favorites のクエリ付きパスは復帰先として通す", () => {
    expect(sanitizeReturnTo("/favorites?source=detail")).toBe("/favorites?source=detail");
  });

  it("/goshuin/new のクエリ付きパスは復帰先として通す", () => {
    expect(sanitizeReturnTo("/goshuin/new?shrine=123")).toBe("/goshuin/new?shrine=123");
  });

  it("許可routeに似ただけのパスは拒否する", () => {
    expect(sanitizeReturnTo("/favorites-old")).toBeNull();
    expect(sanitizeReturnTo("/goshuin/new-old")).toBeNull();
  });

  it("クエリ付き内部パスは通す", () => {
    expect(sanitizeReturnTo("/shrines/1?ctx=concierge&tid=123")).toBe(
      "/shrines/1?ctx=concierge&tid=123",
    );
  });

  it("外部URLは拒否する", () => {
    expect(sanitizeReturnTo("https://evil.example.com/phish")).toBeNull();
  });

  it("// で始まるパスは拒否する", () => {
    expect(sanitizeReturnTo("//evil.example.com/phish")).toBeNull();
  });

  it("/auth/login は拒否する", () => {
    expect(sanitizeReturnTo("/auth/login?returnTo=%2Fshrines%2F1")).toBeNull();
  });

  it("/auth/register は拒否する", () => {
    expect(sanitizeReturnTo("/auth/register?returnTo=%2Fshrines%2F1")).toBeNull();
  });

  it("/login は拒否する", () => {
    expect(sanitizeReturnTo("/login?next=%2Fshrines%2F1")).toBeNull();
  });

  it("/signup は拒否する", () => {
    expect(sanitizeReturnTo("/signup?next=%2Fshrines%2F1")).toBeNull();
  });
});

describe("buildLoginHref", () => {
  it("safe な returnTo を付ける", () => {
    expect(buildLoginHref("/shrines/1?ctx=concierge")).toBe(
      "/auth/login?returnTo=%2Fshrines%2F1%3Fctx%3Dconcierge",
    );
  });

  it("/billing/upgrade を returnTo に付ける", () => {
    expect(buildLoginHref("/billing/upgrade")).toBe("/auth/login?returnTo=%2Fbilling%2Fupgrade");
  });

  it("/favorites を returnTo に付ける", () => {
    expect(buildLoginHref("/favorites")).toBe("/auth/login?returnTo=%2Ffavorites");
  });

  it("/goshuin/new の nested from query を壊さず保持する", () => {
    const input = "/goshuin/new?from=%2Fshrines%2F17%3Fctx%3Dconcierge&shrine=17";
    expect(sanitizeReturnTo(input)).toBe(input);
    expect(buildLoginHref(input)).toBe(
      "/auth/login?returnTo=%2Fgoshuin%2Fnew%3Ffrom%3D%252Fshrines%252F17%253Fctx%253Dconcierge%26shrine%3D17",
    );
  });

  it("/goshuin/new のqueryを保持して returnTo に付ける", () => {
    expect(buildLoginHref("/goshuin/new?shrine=123")).toBe("/auth/login?returnTo=%2Fgoshuin%2Fnew%3Fshrine%3D123");
  });

  it("unsafe な returnTo のとき /auth/login に落とす", () => {
    expect(buildLoginHref("https://evil.example.com/phish")).toBe("/auth/login");
  });
});

describe("buildRegisterHref", () => {
  it("safe な returnTo を付ける", () => {
    expect(buildRegisterHref("/mypage?tab=favorites")).toBe(
      "/auth/register?returnTo=%2Fmypage%3Ftab%3Dfavorites",
    );
  });

  it("/concierge を returnTo に付ける", () => {
    expect(buildRegisterHref("/concierge")).toBe("/auth/register?returnTo=%2Fconcierge");
  });

  it("unsafe な returnTo のとき /auth/register に落とす", () => {
    expect(buildRegisterHref("https://evil.example.com/phish")).toBe("/auth/register");
  });
});
