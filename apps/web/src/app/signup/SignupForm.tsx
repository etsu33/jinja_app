// apps/web/src/app/signup/SignupForm.tsx
"use client";

import { useRef, useState } from "react";
import { signup, login as loginApi } from "@/lib/api/auth";
import type { AuthLocale } from "@/lib/nav/login";

type Props = {
  returnTo?: string | null;
  locale?: AuthLocale;
};

// Backend（DRF の EmailField）を validation の正本としたうえで、
// 明らかな入力ミスを送信前に弾くための最小限のパターン。
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PASSWORD_MIN_LENGTH = 8;

// 画面の文言。英語は、英語の購入画面から来た人だけに出す（/en/auth/register）。
const COPY = {
  ja: {
    title: "新規登録",
    username: "ユーザー名",
    email: "メールアドレス",
    password: "パスワード",
    passwordHint: `${PASSWORD_MIN_LENGTH}文字以上`,
    submit: "アカウント作成",
    submitting: "作成中...",
    usernameRequired: "ユーザー名を入力してください",
    emailRequired: "メールアドレスを入力してください",
    emailInvalid: "メールアドレスの形式が正しくありません",
    passwordTooShort: `パスワードは${PASSWORD_MIN_LENGTH}文字以上で入力してください`,
    checkInput: "入力内容をご確認ください。",
    usernameTaken: "そのユーザー名は既に使われています。",
    networkError: "通信に失敗しました。",
    serverError: "サーバーエラーが発生しました。",
  },
  en: {
    title: "Create an account",
    username: "Username",
    email: "Email address",
    password: "Password",
    passwordHint: `At least ${PASSWORD_MIN_LENGTH} characters`,
    submit: "Create account",
    submitting: "Creating...",
    usernameRequired: "Please enter a username.",
    emailRequired: "Please enter your email address.",
    emailInvalid: "Please enter a valid email address.",
    passwordTooShort: `Your password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
    checkInput: "Please check your entries.",
    usernameTaken: "This username is already taken.",
    networkError: "Could not connect. Please try again.",
    serverError: "Something went wrong on our side. Please try again later.",
  },
} as const;

// Backend の validation error は日本語で返る（LANGUAGE_CODE = "ja"）。
// 英語の画面では本文をそのまま出さず、どの項目の問題かだけを英語で伝える。
const EN_FIELD_ERRORS: Record<string, string> = {
  username:
    "This username can't be used. It may already be taken, or it may contain characters that aren't allowed (use letters, numbers, and @ . + - _).",
  email: "Please enter a valid email address.",
  password: `Your password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
};

export function formatValidationErrorsEn(data: unknown): string {
  if (!data || typeof data !== "object" || Array.isArray(data)) return "";
  return Object.keys(data as Record<string, unknown>)
    .map((field) => EN_FIELD_ERRORS[field])
    .filter(Boolean)
    .join(" ");
}

/**
 * signup の失敗から status / body を取り出す。
 * `SignupRequestError`（`@/lib/api/auth`）が持つ形を duck typing で読む。
 * status が取れない失敗（例: 後続の login が投げる素の Error）は undefined を返し、
 * generic な通信エラーとして扱う。
 */
function readSignupFailure(err: unknown): { status: number | null | undefined; data: unknown } {
  if (err && typeof err === "object" && "status" in err) {
    const status = (err as { status: unknown }).status;
    if (typeof status === "number" || status === null) {
      const data = "data" in err ? (err as { data: unknown }).data : null;
      return { status, data };
    }
  }
  return { status: undefined, data: null };
}

/** Backend の validation error body を画面表示用の文字列にする。 */
export function formatValidationErrors(data: unknown): string {
  if (!data) return "";
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map((v) => formatValidationErrors(v)).filter(Boolean).join(" ");

  if (typeof data === "object") {
    return Object.values(data as Record<string, unknown>)
      .map((v) => formatValidationErrors(v))
      .filter(Boolean)
      .join(" ");
  }

  return String(data);
}

// 戻り先が無いときの行き先。英語の画面からは英語の購入画面へ戻す。
const DEFAULT_AFTER_SIGNUP: Record<AuthLocale, string> = {
  ja: "/mypage",
  en: "/en/billing/upgrade",
};

export default function SignupForm({ returnTo, locale = "ja" }: Props) {
  const copy = COPY[locale];
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [email, setE] = useState("");
  const [loading, setL] = useState(false);
  const [error, setErr] = useState<string | null>(null);
  const inFlight = useRef(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current || loading) return;

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) {
      setErr(copy.usernameRequired);
      return;
    }
    if (!trimmedEmail) {
      setErr(copy.emailRequired);
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setErr(copy.emailInvalid);
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setErr(copy.passwordTooShort);
      return;
    }

    setErr(null);
    setL(true);
    inFlight.current = true;

    try {
      const signupResult = await signup({
        username: trimmedUsername,
        password,
        email: trimmedEmail,
      });

      const normalizedUsername =
        signupResult &&
        typeof signupResult.username === "string"
          ? signupResult.username
          : trimmedUsername;

      // 登録直後の自動ログインは通常ログインと同じ canonical な遷移を通す。
      // `login()` が cookie と合わせて logged-in マーカーも立てるため、
      // このあとの full reload 後に AuthProvider が認証済みとして復帰する
      // （`/`・`/shrines/*`・`/concierge*` は `/api/users/me/` を自動で
      // 叩かないので、マーカーが無いと Guest 扱いになる）。
      // login が失敗した場合は catch へ抜け、マーカーは立たない。
      await loginApi({
        username: normalizedUsername,
        password,
      });

      window.location.replace(returnTo || DEFAULT_AFTER_SIGNUP[locale]);
    } catch (err) {
      const { status, data } = readSignupFailure(err);

      if (status === 400) {
        // Backend が返した validation error。generic な通信エラーに丸めない。
        const detail = locale === "en" ? formatValidationErrorsEn(data) : formatValidationErrors(data);
        setErr(detail || copy.checkInput);
      } else if (status === 409) {
        setErr(copy.usernameTaken);
      } else if (status !== null && status !== undefined && status >= 500) {
        setErr(copy.serverError);
      } else {
        setErr(copy.networkError);
      }
    } finally {
      setL(false);
      inFlight.current = false;
    }
  };

  return (
    <main className="p-4 max-w-sm mx-auto">
      <h1 className="text-xl font-bold mb-4">{copy.title}</h1>

      {error && <div className="mb-4 rounded border border-red-400 bg-red-100 px-4 py-3 text-red-700">{error}</div>}

      {/*
        type="email" によるブラウザ標準の interactive validation は抑止し（noValidate）、
        エラー表示をこのフォーム自身のメッセージ欄に一本化する。
        type 自体はモバイルのキーボード最適化のために残す。
      */}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label className="mb-1 block text-sm">{copy.username}</label>
          <input
            className="w-full rounded border p-2"
            value={username}
            onChange={(e) => setU(e.target.value)}
            disabled={loading}
            autoComplete="username"
            aria-required="true"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">{copy.email}</label>
          <input
            type="email"
            className="w-full rounded border p-2"
            value={email}
            onChange={(e) => setE(e.target.value)}
            disabled={loading}
            autoComplete="email"
            aria-required="true"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm">{copy.password}</label>
          <input
            type="password"
            className="w-full rounded border p-2"
            value={password}
            onChange={(e) => setP(e.target.value)}
            disabled={loading}
            autoComplete="new-password"
            aria-required="true"
          />
          <p className="mt-1 text-xs text-[var(--kt-color-text-secondary)]">{copy.passwordHint}</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-[var(--kt-color-action-primary)] px-4 py-2 text-[var(--kt-color-action-primary-text)] hover:bg-[var(--kt-color-action-primary-hover)] disabled:opacity-50"
        >
          {loading ? copy.submitting : copy.submit}
        </button>
      </form>
    </main>
  );
}
