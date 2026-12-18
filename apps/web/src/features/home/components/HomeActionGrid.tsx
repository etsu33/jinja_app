// apps/web/src/features/home/components/HomeActionGrid.tsx
//
// Home下部の導線。旧実装では Compass / 地図 / 神社一覧 が
// それぞれ横幅の異なる独立ブロックとして縦に散在し、デスクトップで
// 「広い面に要素が散らばる」印象の主因になっていた。本コンポーネントで
// 1つのセクションへ統合する。
//
// IA制約 (docs/audit/compass-home-entry-ia.md):
// Compassは Concierge の後続ではなく独立した入口である。旧実装は
// 「相談のあとに、場所でも確かめる」という見出しがConciergeを前提と
// するため、Compassをその配下に置くことを避けていた。本実装では
// 見出しを「ほかの入り口から」という中立な文言にすることでこの前提を
// 持たせず、Compassをグリッド先頭に置いて独立性を保つ。
//
// Compassのアナリティクス契約 (docs/audit/compass-analytics-contract-readiness.md §6)
// は据え置き: /compass?ref=home へのリンクと home_compass_entry_click の
// 送出を、旧 HomeCompassSection からそのまま引き継ぐ。
//
// 並び（Visual Direction v1・B3、2026-12-15 母艦承認、承認記録 §11.6）:
// コンパスは看板の機能として幅いっぱいの featured カードで先頭に置く。
// その下に「神社を探す」の地図・一覧を2カラムで並べ、ランキングは機能を変えずに
// 優先度を下げた compact 表示で最後に置く。記録の入口は置かない（B4）。
//
// 4枚目のカード (Mother Ship決定):
// 「よく見られている」-> /ranking を採用する。
// 参拝記録はHomeに置かない。現行betaでは、ユーザーと神社の関係は
// 保存/お気に入りで表現し、MyPage / Favorites から辿る方針が確定している。
// (調査結果: /goshuins と /goshuins/public は redirect("/") の行き止まり、
//  MyPageScreen / MyGoshuinList は未マウント、/goshuin/new・/g/[username]・
//  /shrines/[id]/goshuins はいずれもパラメータ前提で、Homeからの
//  静的な入口になる宛先が存在しなかった)
//
// 各カードの宛先が「意図されたルート契約」に解決することは
// __tests__/HomeActionGrid.routes.test.ts で機械的に担保する。
"use client";

import { Compass, Map, List, TrendingUp } from "lucide-react";

import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import { HomeActionCard } from "./HomeActionCard";

export function HomeActionGrid() {
  return (
    <section className="space-y-4">
      <div className="space-y-1.5 px-1">
        <p className="text-[9px] font-medium tracking-[0.24em] text-[var(--home-text-muted)]">ANOTHER WAY IN</p>
        <h2 className="text-[15px] font-medium text-[var(--home-text-primary)]">ほかの入り口から</h2>
      </div>

      {/* 看板の機能: コンパス。相談（Hero）の次に、幅いっぱいの大きなカードで見せる。 */}
      <HomeActionCard
        variant="featured"
        href="/compass?ref=home"
        icon={Compass}
        eyebrow="COMPASS"
        title="今月の参拝コンパス"
        subtitle="今月の流れと方向から"
        actionLabel="コンパスを開く"
        onClick={() => trackSearchEvent("home_compass_entry_click", { source: "home" })}
      />

      {/* 神社を探す: 地図と一覧の2つの等価なカード。 */}
      <div className="grid grid-cols-2 gap-3">
        <HomeActionCard href="/map" icon={Map} title="地図から探す" subtitle="近くの神社を巡る" />
        <HomeActionCard href="/shrines" icon={List} title="神社一覧" subtitle="ご利益から見る" />
      </div>

      {/* ランキング: 機能と行き先はそのまま。表示の位置と目立ち方だけを下げる（承認記録 §11.5）。 */}
      <HomeActionCard
        variant="compact"
        href="/ranking"
        icon={TrendingUp}
        title="よく見られている"
        subtitle="いま関心の集まる神社"
      />
    </section>
  );
}
