// apps/web/src/app/layout.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";
import { ClientToaster } from "./ClientToaster";
import HomeLogoLink from "@/components/layout/HomeLogoLink";
import { LegalFooter } from "@/components/layout/LegalFooter";

import ClientBootstrap from "./providers/ClientBootstrap";

import { AuthProvider } from "@/lib/auth/AuthProvider";

import { HeaderAuthButtons } from "@/components/layout/HeaderAuthButtons";
import { HeaderPrimaryNav } from "@/components/layout/HeaderPrimaryNav";

const geistSans = localFont({
  src: [
    { path: "../fonts/Geist-Light.woff2", weight: "300", style: "normal" },
    { path: "../fonts/Geist-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/Geist-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/Geist-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-geist-sans",
});

const geistMono = localFont({
  src: [
    { path: "../fonts/GeistMono-Light.woff2", weight: "300", style: "normal" },
    {
      path: "../fonts/GeistMono-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    { path: "../fonts/GeistMono-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/GeistMono-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "KAMI MUSUBI",
  description:
    "ユーザーの悩みや願いごとに応じて神社を提案し、神社詳細の確認から経路案内までつなぐ神社コンシェルジュアプリです。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={`${geistSans.variable} ${geistMono.variable} dark antialiased`}>
      <body className="min-h-dvh flex flex-col">
        <AuthProvider>
          <ClientBootstrap />

          {/* 地と同じ Deep Ink Navy + Worldview の境界線。Header / 本文 / Footer の間に
              色の継ぎ目を作らない。ヘッダーの幅は全画面で同じ（max-w-5xl）。
              常設ナビ（MD-01、2026-12-15）は日本語のページだけに出す。
              狭い画面（md 未満）では部品の間と左右の余白を詰め、320px でもロゴと
              ボタンの文字を1行に保つ（文字の大きさとボタンの押せる大きさは変えない）。 */}
          <header className="sticky top-0 z-[100] border-b border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-base)]">
            <nav className="mx-auto flex max-w-5xl items-center gap-1.5 px-2 py-3 md:gap-4 md:px-3">
              <HomeLogoLink />

              <div className="ml-auto flex items-center gap-1.5 md:gap-4">
                {/* 常設ナビはログインボタンと同じ Suspense に入れる。外に置くと、
                    動的なページ（神社詳細など）でヘッダーの水和がずれて
                    hydration mismatch（React #418）が起きる（2026-12-15 に確認）。 */}
                <Suspense fallback={null}>
                  <HeaderPrimaryNav />
                  <HeaderAuthButtons />
                </Suspense>
              </div>
            </nav>
          </header>

          {/* LegalFooter は main の内側・本文の後ろに置く。
              flex の外へ出すとビューポート下端に貼り付いて常時可視になり、
              Home / Concierge の主要導線より前に出てしまうため。 */}
          <main className="flex-1 min-h-0 overflow-y-auto">
            {children}
            <LegalFooter />
          </main>

          <ClientToaster />
        </AuthProvider>
      </body>
    </html>
  );
}


