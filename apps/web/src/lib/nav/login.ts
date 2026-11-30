export function sanitizeNext(next: string | null | undefined): string | null {
  const t0 = (next ?? "").trim();
  if (!t0) return null;

  let t = t0;

  // /goshuin/new は nested query の percent-encoding を保持する
  const preserveEncodedQuery = t0 === "/goshuin/new" || t0.startsWith("/goshuin/new?");

  if (!preserveEncodedQuery) {
    try {
      t = decodeURIComponent(t0);
    } catch {
      // ignore
    }
  }

  if (!t.startsWith("/")) return null;
  if (t.startsWith("//")) return null;
  if (t.includes("://")) return null;

  if (t.startsWith("/auth/login")) return null;
  if (t.startsWith("/auth/register")) return null;
  if (t.startsWith("/login")) return null;
  if (t.startsWith("/signup")) return null;
  if (t.startsWith("/en/auth")) return null;

  if (
    t.startsWith("/shrines") ||
    t.startsWith("/mypage") ||
    t.startsWith("/concierge") ||
    t.startsWith("/billing") ||
    t.startsWith("/en/billing") ||
    t.startsWith("/en/concierge") ||
    t.startsWith("/en/shrines") ||
    t === "/favorites" ||
    t.startsWith("/favorites?") ||
    t === "/goshuin/new" ||
    t.startsWith("/goshuin/new?")
  ) {
    return t;
  }

  return null;
}

export function normalizeReturnTo(input: string | null | undefined): string | null {
  const t0 = (input ?? "").trim();
  if (!t0) return null;

  let t = t0;
  if (!t.startsWith("/")) {
    try {
      t = decodeURIComponent(t0);
    } catch {
      // ignore
    }
  }

  // 内部パス以外は reject
  if (!t.startsWith("/")) return null;
  if (t.startsWith("//")) return null;

  // URLスキームはすべて reject（内部相対パスのみ許可）
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t)) return null;

  const [path, search = ""] = t.split("?", 2);
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//")) return null;

  const params = new URLSearchParams(search);
  params.delete("returnTo");

  const nextSearch = params.toString();
  return nextSearch ? `${path}?${nextSearch}` : path;
}

export function sanitizeReturnTo(returnTo: string | null | undefined): string | null {
  return sanitizeNext(normalizeReturnTo(returnTo));
}

// 画面の言語。英語の購入画面から来た人だけ "en"（英語のログイン・新規登録の画面）に送る。
export type AuthLocale = "ja" | "en";

function authBase(locale: AuthLocale): string {
  return locale === "en" ? "/en/auth" : "/auth";
}

export function buildLoginHref(returnTo?: string | null, options: { locale?: AuthLocale } = {}): string {
  const base = `${authBase(options.locale ?? "ja")}/login`;
  const safe = sanitizeReturnTo(returnTo);
  return safe ? `${base}?returnTo=${encodeURIComponent(safe)}` : base;
}

export function buildRegisterHref(returnTo?: string | null, options: { locale?: AuthLocale } = {}): string {
  const base = `${authBase(options.locale ?? "ja")}/register`;
  const safe = sanitizeReturnTo(returnTo);
  return safe ? `${base}?returnTo=${encodeURIComponent(safe)}` : base;
}

export function buildLoginHrefFromCurrent(pathname: string, search: string): string {
  const current = `${pathname}${search || ""}`;
  return buildLoginHref(current);
}

export function buildRegisterHrefFromCurrent(pathname: string, search: string): string {
  const current = `${pathname}${search || ""}`;
  return buildRegisterHref(current);
}
