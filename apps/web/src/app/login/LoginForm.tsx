"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { sanitizeNext, type AuthLocale } from "@/lib/nav/login";

type Props = { next?: string | null; locale?: AuthLocale };

// 画面の文言。英語は、英語の購入画面から来た人だけに出す（/en/auth/login）。
const COPY = {
  ja: {
    title: "ログイン",
    username: "ユーザー名",
    password: "パスワード",
    submit: "ログイン",
    submitting: "ログイン中...",
    empty: "ユーザー名とパスワードを入力してください",
    spaces: "ユーザー名/パスワードの前後に空白が入っています",
    failed: "ログインに失敗しました。",
    noAccount: "アカウントをお持ちでない方は",
    register: "新規登録はこちら",
  },
  en: {
    title: "Log in",
    username: "Username",
    password: "Password",
    submit: "Log in",
    submitting: "Logging in...",
    empty: "Please enter your username and password.",
    spaces: "Your username or password has a space at the beginning or end.",
    failed: "Login failed. Please check your username and password.",
    noAccount: "Don't have an account?",
    register: "Create one",
  },
} as const;

// 戻り先が無いときの行き先。英語の画面からは英語の購入画面へ戻す。
const DEFAULT_AFTER_LOGIN: Record<AuthLocale, string> = {
  ja: "/",
  en: "/en/billing/upgrade",
};

export default function LoginForm({ next, locale = "ja" }: Props) {
  const { login } = useAuth();
  const copy = COPY[locale];

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const safeNext = sanitizeNext(next);
  const afterLogin = safeNext || DEFAULT_AFTER_LOGIN[locale];
  const registerBase = locale === "en" ? "/en/auth/register" : "/auth/register";
  const registerHref = `${registerBase}?returnTo=${encodeURIComponent(afterLogin)}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current || loading) return;

    inFlight.current = true;
    setLoading(true);
    setError(null);

    try {
      if (!username || !password) {
        setError(copy.empty);
        return;
      }

      if (username !== username.trim() || password !== password.trim()) {
        setError(copy.spaces);
        return;
      }

      await login(username, password);

      window.location.assign(afterLogin);
      return;
    } catch {
      setError(copy.failed);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="mb-4 text-xl font-bold">{copy.title}</h1>

      {error && <div className="mb-4 rounded border border-red-400 bg-red-100 px-4 py-3 text-red-700">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{copy.username}</label>
          <input
            className="w-full rounded border p-2"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
            autoComplete="username"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">{copy.password}</label>
          <input
            type="password"
            className="w-full rounded border p-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            autoComplete="current-password"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-[var(--kt-color-action-primary)] px-4 py-2 text-[var(--kt-color-action-primary-text)] hover:bg-[var(--kt-color-action-primary-hover)] disabled:opacity-50"
        >
          {loading ? copy.submitting : copy.submit}
        </button>
      </form>

      <div className="mt-4 text-sm text-[var(--kt-color-text-secondary)]">
        {copy.noAccount}{" "}
        <Link href={registerHref} className="font-semibold text-[var(--kt-color-action-primary)] hover:underline">
          {copy.register}
        </Link>
      </div>
    </main>
  );
}
