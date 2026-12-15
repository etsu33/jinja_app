> **Status: Active**
>
> 本ドキュメントは、KAMI MUSUBI（Web / Mobile）のDesign Token構造・責務・移行原則に関する現行正本である。
>
> 本文書はPhase 6監査（`docs/audit/design-token-phase6-audit.md`）の事実に基づくが、Token値・ブランド方針の一部は未確定である。「保留事項」節に列挙した項目は、この文書だけでは結論が出せない製品判断であり、決定後に本文書を更新する。
>
> 本文書は3層構造（Primitive / Semantic / Platform Theme）とカテゴリ体系を定義する。個々のToken名・実値は本文書の対象外とし、実装PRごとに別途定める。
>
> **2026-12-15 の母艦承認による更新（配色）**：ドライブ「KAMI MUSUBI — Visual Direction v1 母艦承認記録（2026-12-15）」§10 で、Web と Mobile に共通の配色（主な背景 `#081B2C`、2つ目の背景 `#041525`、主なボタン `#C9A66B`、朱 `#B84032`、主な文字 `#F5F1E8`）と、その使い方を承認した。これにより「保留事項」の1・2と、5のうち色の部分は決定済みになった。本文中の「Web Emerald / Mobile Gold」「Web Light / Mobile Dark」「実値の一致を必須にしない」などの色に関する記述は、2026-12-15 より前の状態の記録である。実装（`tokens.css`・`globals.css`・`apps/mobile/design/theme.ts`）への反映は別に承認する。Mobile の実装は HOLD。

# KAMI MUSUBI Design Token v1

## 目的

Web（`apps/web`）とMobile（`apps/mobile`）に散在するColor / Typography / Spacing / Radius / Shadow / Componentの直接指定を、意味ベースのTokenへ段階的に置き換えるための設計方針を定める。

Design Token v1は「値の統一」を最初のゴールにしない。まず「意味とToken名の共通語彙」を確立し、実値はPlatformごとの現状を尊重した形で段階移行することを目的とする。

## 適用範囲

- `apps/web`のColor / Typography / Spacing / Radius / Shadow / Component実装
- `apps/mobile`のColor / Typography / Spacing / Radius / Shadow / Component実装
- 上記を横断するSemantic Tokenの命名・分類体系

## 非対象

- 個々のToken実値（HEX、rem、px等の具体的な数値）の最終確定
- Web Emerald / Mobile Goldのブランドカラー統一可否の決定
- dark modeの正式対応（Mobileの`kamimusubiDark`は現状維持。Webは常に Dark 基調で描画しており、light/dark の切り替え機構は持たない）
- Geist / System Fontの統一可否の決定
- 既存Component実装のリファクタリング（本文書はToken設計のみを扱い、適用は別PRで行う）
- `apps/mobile/lib/tokens/*`の削除（デッドコード候補として記録するのみ）

---

## 設計原則

1. **Componentは原則Semantic Tokenを参照し、Primitive Tokenを直接参照しない。** Primitive Tokenへの直接参照は、Semantic Tokenで表現できない例外的なケースに限定し、その理由をコード上に残す。
2. **WebとMobileの実値は、v1では一致を必須にしない。** 共通化するのは意味（Semantic Token名）であり、実値の割り当ては各PlatformのTheme層が担う。Web Emerald / Mobile Goldのような現行の不一致は、v1では「Platform Themeによる意図的な差」として許容する（統一するか否かは保留事項）。
3. **既存の使用実態を無視した理想スケールを作らない。** Phase 6監査で確認した実際の値分布（例: Web `text-sm`/`text-xs`が基準、Radius `rounded-2xl`が最多）を出発点とし、乖離が大きい値は「統合候補」として明記するに留め、独断で採否を決めない。
4. **Token名は画面名・機能名を含めない。** 「ConciergeCardColor」のような画面ベースの命名は行わず、役割ベース（例: `surface.card`, `text.primary`）で命名する。
5. **移行は段階的に行う。** 既存実装を一括置換せず、Component単位・画面単位でPRを分割する（後述「Migration方針」）。

---

## 3層構造: Primitive / Semantic / Platform Theme

### 1. Primitive Token

素の値そのもの。色相・数値スケールなど、意味を持たない生の値の集合。

- 例（構造のみ、実値は未確定）: `color.emerald.600`, `color.gold.500`, `space.4`, `space.8`, `radius.xl`
- Primitive Tokenは複数のPlatformで共有できるが、共有を強制しない。WebとMobileで別々のPrimitive値セットを持つことを許容する（設計原則2）。
- Componentから直接参照しない。

### 2. Semantic Token

役割・意味に基づくToken。Primitive Tokenを参照し、UIの「どこで何のために使うか」を表現する。

- 例（構造のみ）: `color.background.surface`, `color.text.primary`, `color.action.primary`, `color.status.error`, `color.premium.accent`
- Componentはこの層のみを参照する（設計原則1）。
- Semantic Token名はWeb/Mobileで共通とする。実値（どのPrimitive Tokenを参照するか）はPlatform Theme層で決定する。

### 3. Platform Theme

Semantic Tokenに対して、各Platform（Web / Mobile、および将来的なlight/dark）ごとの実値を割り当てる層。

- Web Theme: 出発点は Emerald系ブランド・Light基調だったが、現行の Web Theme は下記「Web Visual Direction（現行）」の Dark 基調である
- Mobile Theme: 現行のGold系ブランド・Dark基調（`kamimusubiDark`）を出発点とする
- 同一のSemantic Token（例: `color.action.primary`）が、Web Themeでは`emerald.600`相当、Mobile Themeでは`gold.500`相当を指してよい。この差を統一するかどうかは保留事項とする。

```text
Primitive Token（Platform別に別々の値集合を許容）
        ↓ 参照
Semantic Token（Web/Mobile共通の名前・共通の意味）
        ↓ Platform Themeで実値を割り当て
Web Theme / Mobile Theme（現行のEmerald/Gold、Light/Darkをそれぞれ尊重）
        ↓ 参照
Component（Semantic Tokenのみを参照）
```

#### Web Visual Direction（現行）: KAMI MUSUBI Worldview — Deep Ink Navy + restrained shrine-gold

Web（`apps/web`）の現行の視覚方針は「Deep Ink Navy の地 + 控えめな shrine-gold の参道」である（App-wide Web Worldview Rollout）。Mobile（`apps/mobile`、`kamimusubiDark`）はこの方針の対象外で、変更していない。

階層は次のとおりで、第二のTheme体系は持たない。

```text
KAMI MUSUBI Worldview Token（--kt-world-*、apps/web/src/styles/tokens.css。Worldviewの実値はここだけ）
        ↓
Semantic / shared UI 層（--kt-color-* の .dark、globals.css の shadcn 変数）
        ↓
共通の世界観フレーム / 背景（components/worldview/WorldviewFrame・WorldviewBackdrop）
        ↓
Route / Feature UI
```

- **中立の構造色は Worldview を参照する**: background / surface / text / border / notice / surface-emphasis（`--kt-color-*`）と、shadcn の background / foreground / card / popover / secondary / muted / accent / border / input / sidebar は `--kt-world-*` を参照する（導出が必要なものは `color-mix` でWorldview Token同士から作り、新しい実値を書かない）。
- **状態・意味を持つ色は責務を保つ**: action / premium / success / warning / error / info / selection / saved / message-own / action-disabled / overlay / focus は Worldview の中立Tokenに置き換えない。gold は参道の光・重要な主操作・focus・既存のPremium表現に限る。
- **背景**: Home は `WorldviewBackdrop variant="home"`（Home 固有の構図）。Home 以外の利用者向け画面は Route Segment の `layout.tsx` に置いた `WorldviewFrame`（既定 `standard`）が1画面に1つだけ背景を持つ。`quiet` は線が主要タスクを視覚的に妨げると確認できた画面だけに使う。
- **Header / Footer**: 全画面で地と同じ Deep Ink Navy と Worldview の境界線を使い、Header / 本文 / Footer の間に色の継ぎ目を作らない。Home 固有の Header 幅（27rem）は Home 限定ルールのまま一般化しない。
- **Typography**: `--kt-world-font-display`（OS標準明朝、Webfontなし）は WorldviewFrame 内のページ見出し（h1）と Home の主見出しにだけ使う。フォーム部品・ボタン・メタ情報・数値は既存の Sans のまま。
- **`--home-*`**: Home 配下の既存参照のための別名であり、Home 以外から参照しない。

契約は `apps/web/src/styles/__tests__/worldviewTokens.test.ts`・`apps/web/src/components/worldview/__tests__/*`・`apps/web/src/app/__tests__/worldviewRouteCoverage.test.ts` が検証する。

---

## Color

Phase 6監査で確認した実際の用途分布に基づき、以下のカテゴリで整理する。

| カテゴリ | 意味 | Web現行の対応（事実） | Mobile現行の対応（事実） |
|---|---|---|---|
| Background | ページ全体の背景 | `bg-white`中心 | `#07101F`（kamimusubiDark.background） |
| Surface | Card等のコンテナ背景 | `bg-slate-50`/`bg-stone-50`等 | `#101827`（surface）/`#0B1424`（surfaceSoft） |
| Text | 本文・見出しの文字色 | `text-slate-700`〜`900`系 | `#F7F0E3`（text）/`#A99B80`（muted） |
| Border | 境界線 | `border-slate-200`/`border-stone-200`系 | `#384154`（border）/`#1A2336`（borderSoft） |
| Action | ボタン等の操作要素 | `emerald-*`系 | `gold`（`#E0B963`）系 |
| Status | success/error/warning/info | `red-*`/`rose-*`（error）が中心、success/warning/infoの体系的定義は未確認 | `error`/`errorBackground`定義はあるが未接続（`#FCA5A5`が孤立直書き）。success/warning/infoは未確認 |
| Premium | Premium機能の強調表現 | `amber-*`系 | `gold`/`borderGold`（`#8A6C32`） |
| Overlay | モーダル背景等の半透明オーバーレイ | `bg-black/50`と`bg-stone-950/35`が混在（不統一） | `rgba(7, 16, 31, 0.82)`と`rgba(7, 16, 31, 0.72)`が混在（不統一） |
| Focus | フォーカスリング | `focus:border-emerald-300`, `focus:ring-stone-200`, `focus-visible:ring-neutral-400`が混在 | 明示的なfocus tokenは未確認 |
| Message-own | チャット等における自分側発言の背景・文字色 | `bg-gray-900`（Concierge）。ただしrepo横断で見ると、billing各画面・error画面・`ConciergeCard.tsx`等が独立にslate-900/neutral-900/stone-950で似た「強調ダークサーフェス」を実装しており、単一のチャット固有概念ではない | 専用色を持たず、既存のSurface系（`surface`/`surfaceSoft`）の使い分けで表現 |
| Selection | リスト項目等の選択中状態の背景・境界・文字色 | `border-blue-500`/`bg-blue-50`（`ThreadListItem.tsx`）。同一機能内の`OriginSelector.tsx`は同じ「選択中」をemerald（Action Tokenと一致）で実装しており、Web内で表現が2系統に分裂している | `chipSelected`が`theme.gold`（Action/Premiumブランド色）を再利用。独立した選択専用色は持たない |
| Dark Surface（強調操作面） | ボタン・リンク等、操作要素の強調背景・反転文字色（チャット固有のMessage-ownとは別責務） | `bg-slate-900`（billing各画面・`error.tsx`・`PlanView.tsx`・`ConciergeClientFull.tsx`のLink等13箇所超）、`bg-neutral-900`/`hover:bg-neutral-800`（`ConciergeSectionsRenderer.tsx`・`components/ConciergeCard.tsx`）。文字色は`text-white`直書きが大半だが、`ShrineDetailShell.tsx`のみ既存の`text-inverse`を先行採用済み。同一パレットでも責務が異なるdebug出力パネル（`ConciergeClientFull.tsx`の`<pre>`）とmodal overlay（`GoshuinDetailModal.tsx`の`bg-stone-950/35`）は対象外 | 独立したDark Surface概念を持たない。Mobile基調自体がdark（`kamimusubiDark`）のため、Web同様の「light UI内での強調dark面」という概念自体が存在しない |

**中立色統合方針（決定済み、詳細は`docs/audit/design-token-stage3-neutral-semantic-decision.md`）**: Webのニュートラル系（slate/stone/gray/neutralの4系統）は、**Option B**（palette名をSemantic Token名にせず、意味が同じなら同じSemantic Tokenへ吸収し、実色差はPlatform Theme層で吸収する）を正式方針として採用する。Option A（1色への機械統合）は不採用。移行中はOption C（既存Tokenで意味が一致する箇所のみ移行必須とし、Semantic Token未定義の箇所はliteralを残す＝`PARTIAL_MIGRATION_ALLOWED`）を暫定Fallbackとして許容する。残存箇所は「TODO」ではなく「Blocked by Contract」として明記し、対象Migration PRは「DONE」と扱わない。

**Message-own / Selection Semantic Tokenの新設（決定済み）**: 上記2カテゴリはいずれも既存のSemantic Token体系に該当が無いことを確認し、新設することを決定した。候補名（実値・最終命名は実装PRで確定）: `color.message.own.background` / `color.message.own.text`、`color.selection.background` / `color.selection.border` / `color.selection.text`。`ThreadListItem.tsx`のblueをemeraldへ機械的に置換することはしない。

**Premium subtle ring（決定済み）**: `ring-amber-100`（`ModeBadge.tsx`）は repo全体で1箇所のみの使用であることを確認した。新規Token化は急がず、`KEEP_LITERAL_FOR_NOW`（リテラルのまま残す）とする。複数箇所で同じ意味の使用が確認された時点で`color.premium.ring.subtle`相当のTokenを候補化する。

**Dark Surface Semantic Tokenの新設（決定済み、詳細は`docs/audit/design-token-stage3-dark-surface-decision.md`）**: 操作要素（ボタン・リンク）の強調背景として repo横断で使われる「強調ダークサーフェス」のうち、debug出力パネル・modal overlayとは別責務の用途（Group A）のみを対象に新設することを決定した。候補名: `color.surface.emphasis` / `color.surface.emphasis.hover`（実値・最終命名は実装PRで確定）。文字色は既存の`color.text.inverse`を再利用し、専用text tokenは新設しない。Group A内の実値不一致（slate-900 vs neutral-900）を本決定では機械的に統一しない。Light Surface 100系（`bg-slate-100`等）・Guest Notice amber・Action Border・Disabled surface・Badge/decorative neutral surfaceは今回Contract化せず、`KEEP_LITERAL_FOR_NOW`とする。

**Stage 3残存カテゴリ（未決定、詳細は`docs/audit/design-token-stage3-residual-contract.md`）**: PR-A〜PR-C3完了時点で、Dark Surface Group A内の2クラスタ問題（slate系/neutral系）、Light Surface 100系、Guest Notice、Disabledは依然未決定である。上記文書は各カテゴリの調査事実と判断材料のみを記録し、値・命名・Contract化の可否は確定していない。Stage 3の完了基準（`STAGE3_PARTIALLY_DONE`とするか、代替DONE条件を新設して`STAGE3_DONE_WITH_DOCUMENTED_LITERAL_EXCEPTIONS`とするか）も未確定であり、本文書のPARTIAL_MIGRATION_ALLOWED運用を変更するものではない。

**Action Border / Selection Divergence再分類（一部確定、詳細は`docs/audit/design-token-selection-divergence-decision.md`）**: 当初「Action Border」と一括りにしていたemerald border系literalを再監査し、`ConciergeEntryCard.tsx`送信ボタン（真のAction Border、1箇所）と、`OriginSelector.tsx`・`ConciergeFilterPanel.tsx`・`ConciergeEntryCard.tsx`相談テーマchip（実体はSelection divergence、`docs/audit/design-token-stage3-neutral-semantic-decision.md`が既に指摘したblue/emerald 2系統分裂の追加インスタンス）に分離した。前者は`KEEP_LITERAL_FOR_NOW`とする（確定）。後者のSelection divergence自体の解決方針（値統一・variant化・現状維持のいずれか）は未確定。`ConciergeFilterPanel.tsx`の残存literalは`ACCIDENTAL_REMAINDER`から`KNOWN_SELECTION_DIVERGENCE`へ再分類した（確定）。`ShrineSaveButton.tsx`のfavorite状態を同クラスタに含めるかは未検証のまま。

**Stage 4 Mother Ship Decisions（決定済み、詳細は`docs/audit/design-token-stage4-mother-ship-decisions.md`）**: Stage 4（Shrine Detail）着手前調査で発見した4カテゴリを決定した。(1) Saved/Favorite: `ShrineSaveButton.tsx`のfav状態はSelection・Statusのいずれとも別責務であることを確認し、独立Semantic category（候補: `color.saved.background`/`border`/`text`/`hover`）として新設することを決定（`SAVED_FAVORITE_SEMANTIC_REQUIRED`、実値は実装PRで確定）。(2) Dark Surface hover方向差: `ShrineDetailShell.tsx`は`surface-emphasis`と同一paletteだがhover方向が逆であることを確認し、既存Tokenへの統合はせずliteral維持（`DARK_SURFACE_VARIANT_DEFERRED`）。(3) Light Surface 100系: Stage 3の`KEEP_LITERAL_FOR_NOW`をStage 4スコープでも維持（`LIGHT_SURFACE_100_KEEP_LITERAL`）。(4) Rose palette: `ShrineDetailArticle.tsx`・`ShrineReflectionPrompt.tsx`のrose使用箇所はエラー状態表示であることを確認し、text部分のみ既存`status-error`と意味が一致すると判断（`EXISTING_STATUS_MATCH`）。border部分は対応するstatus-errorトークンが存在しないため対象外。palette名の近さのみを理由にした機械統合は行っていない。

**Stage 4 D3 Semantic Decisions（決定済み、詳細は`docs/audit/design-token-stage4-d3-semantic-decisions.md`）**: PR-D1/PR-D2完了後のD3対象監査で発見した4件を決定した。(1) `ShrineDetailArticle.tsx`の`FAVORITE_LABELS.saved`表示テキストは`saved-text`と値が完全一致するため適用可（`SAVED_TEXT_EXACT_MATCH`）。(2) `ShrineReflectionPrompt.tsx`の保存成功文言（`emerald-700`）はStatus Success責務と意味は一致するが`status-success-text`（`emerald-800`）と値が一致しないため、Option Bの拡大解釈で機械統合せずliteral維持（`STATUS_SUCCESS_SHADE_GAP_KEEP_LITERAL`）。(3) `bg-emerald-50 text-emerald-700`のTag/Chipパターン（3箇所）は再利用根拠を確認したが、Badge/Tag（Component Token P1領域）の別Trackで扱うためliteral維持（`TAG_CHIP_CONTRACT_CANDIDATE`、`KEEP_LITERAL_FOR_NOW`）。(4) `ShrineReflectionPrompt.tsx`の送信ボタン（`emerald-700`/`emerald-800`）は`action-primary`より1 shade濃く、意図した視覚階層の可能性があるためliteral維持（`ACTION_VARIANT_KEEP_LITERAL_FOR_NOW`）。D3実装は`SPLIT_BY_COMPONENT_RESPONSIBILITY`によりD3-1（exact match閉域）/D3-2（保留）へ分割する。

---

## Typography

| カテゴリ | 想定用途 | Web現行の近似値（事実、arbitrary値含む） | Mobile現行の近似値（事実） |
|---|---|---|---|
| Display | 最上位の大見出し | `text-4xl`（1件のみ確認） | fontSize 40/44/48台（数件） |
| Heading | セクション見出し | `text-xl`(26回)/`text-2xl`(5回) | fontSize 22/26台 |
| Body | 本文 | `text-sm`(325回)/`text-base`(17回) | fontSize 14/15台 |
| Label | フォームラベル・補助見出し | `text-xs`(298回) | fontSize 12/13台 |
| Caption | 補足・注記 | `text-[10px]`(22回)/`text-[9px]`(2回) | fontSize 10/11台 |
| Eyebrow | セクション先頭の英字ラベル | `text-[11px] font-medium tracking-[0.2em]`（8ファイルで文字列完全一致、後述） | letterSpacing 0.3〜2.0の分布あり、専用カテゴリとしての明確な切り出しは未確認 |
| Button | ボタン内テキスト | `text-sm font-semibold`が多数 | fontWeight "700"〜"900"が中心 |

**Eyebrowカテゴリの根拠**: Phase 6監査で`text-[11px] font-medium tracking-[0.2em] text-stone-500`という4値セットが、home/concierge/explore/map横断で8ファイルに文字列として完全一致・重複していることを確認した。これは既に実質的な「共通パターン」として存在しており、v1で最優先にToken化する候補とする。

**FontFamily**: WebはGeist（Sans/Mono）、Mobileはシステムデフォルト（fontFamily指定なし、未確認）。この差を統一するかは保留事項とする。

### Mobile Typography実値（2026-11 決定、iOSリリース対応）

Mobileの実値を確定した。正本は`apps/mobile/design/typography.ts`、契約テストは`apps/mobile/lib/__tests__/typographyTokens.test.ts`。

決定の理由（事実）: 確定前のMobileは246のテキストスタイルでfontSizeが20種（10〜48pt）に分散し、fontWeightは190件（77%）が700以上だった。本文の最頻値は13pt/12ptで、Apple HIGのBody 17ptに対して小さく、太さで可読性を補う構造になっていた。iOS App Store向けのリリースにあたり、HIGの標準スケールへ寄せる判断をした。

| Token | fontSize | fontWeight | lineHeight | 用途 | HIG対応 |
|---|---|---|---|---|---|
| `display` | 32 | 700 | 42 | 画面最上位の大見出し（1画面1つ） | Large Title |
| `heading` | 22 | 700 | 30 | セクションの大見出し | Title2 |
| `subheading` | 20 | 600 | 28 | セクション見出し | Title3 |
| `title` | 17 | 600 | 24 | カード見出し・リスト項目名 | Headline |
| `body` | 17 | 400 | 26 | 本文 | Body |
| `bodyStrong` | 17 | 600 | 26 | 入力文字・主CTAラベル | Body (emphasized) |
| `subhead` | 15 | 400 | 23 | 補助説明 | Subhead |
| `label` | 15 | 500 | 21 | フォームラベル・選択肢 | Subhead (emphasized) |
| `footnote` | 13 | 400 | 19 | 注記・日時・住所 | Footnote |
| `footnoteStrong` | 13 | 600 | 19 | タグ・ピル・順位 | Footnote (emphasized) |
| `caption` | 12 | 500 | 17 | 最小の補足。これより小さい文字は使わない | Caption1 |
| `eyebrow` | 12 | 600 | 16（字間1.2） | セクション先頭のラベル | Caption1 |
| `button` | 17 | 600 | — | ボタン内テキスト | Headline |
| `buttonCompact` | 15 | 600 | — | compactボタン内テキスト | Subhead |

**対象外**: 絵文字・記号・数値を表示するスタイル（⛩ ♡ ↑ ✓ › のグリフ、円バッジ内の1文字、カウント値、ブランドロゴの字詰め）。これらは文字サイズではなく図形の寸法であるため、本スケールに載せない。対象外キーの一覧は契約テストが保持する。

**Webは対象外**: 本決定はMobileのPlatform Theme実値のみを確定する。Web（`text-sm`基準）との統一可否は引き続き保留事項とする（設計原則2）。

---

## Spacing

4px基準のscaleを候補とする（Phase 6監査で確認したWeb/Mobile双方の値分布が4/8/12/16/20/24前後に集中しているため）。

| Web現行の頻出値（事実） | Mobile現行の頻出値（事実） |
|---|---|
| `p-4`(107回), `px-4`(91回) ≒ 16px | `spacing.contentX20`(20) |
| `px-3`(121回), `p-3`(53回) ≒ 12px | `spacing.smGap8`(8), `spacing.mdGap10`(10) |
| `gap-2`(80回) ≒ 8px | `spacing.tightGap4`(4) |
| `space-y-4`(42回) ≒ 16px | `spacing.lgGap12`(12), `spacing.xlGap16`(16) |

WebとMobileの数値体系は現状別スケールであり、v1では両者を無理に一致させず、意味（Page/Section/Card/Button/Input/List/Inline）でSemantic Token名を揃えることを優先する。

---

## Radius

役割ベースの分類を候補とする。

| 役割 | Web現行の対応値（事実） | Mobile現行の対応値（事実） |
|---|---|---|
| Button | `rounded-md`(shadcn既定) | 個別画面ごとに14〜24が混在 |
| Card | `rounded-xl`(103回)/`rounded-2xl`(123回、最多) | `radius.xl`(20)/`radius.lg`(18) |
| Input | `rounded-md`(shadcn既定、ただし実採用率低い) | `radius.md`(16) |
| Tag/Badge/Pill | `rounded-full`(108回、ほぼ全て) | `radius.pill`(999) |
| Modal/Sheet | `rounded-xs`(sheet.tsx閉じるボタンのみ) | 個別画面ごとに分散 |
| Image | 未確認（Card分類との重複が多い） | `radius.xs`(12)相当が一部使用 |

---

## Shadow / Elevation

| 役割 | Web現行（Tailwindクラス） | Mobile現行（iOS shadow* + Android elevation） |
|---|---|---|
| elevation-0（フラット） | `shadow-none` | 未確認 |
| elevation-1（Button/Input既定） | `shadow-xs` | 未確認 |
| elevation-2（Card標準） | `shadow-sm`(41回、最多) | `card`（token定義済み、実採用は未検出） |
| elevation-3（Card hover強調） | `shadow-md` | `softCard`（token定義済み、実採用は未検出） |
| elevation-4（Modal/Sheet/強調CTA） | `shadow-lg` | `goldCta`（token定義済み、実採用2箇所で確認済み） |

Mobileはプラットフォーム特性上、iOS用（`shadowColor`/`shadowOffset`/`shadowOpacity`/`shadowRadius`）とAndroid用（`elevation`）の値を1つのSemantic Tokenが両方保持する設計とする（Phase 6監査で確認した`app/design/shadow.ts`の既存パターンを踏襲）。

---

## Component Token

Phase 6監査で確認した重複実装の規模に基づき、優先順位を以下のとおりとする。

### P0（最優先）

- **Button**: Web共通コンポーネント使用率1/47、Mobile共通コンポーネント使用率0/22という、両Platformで最も重複が大きい領域
- **Card**: Web使用率2/43、Mobile少なくとも15画面で個別実装
- **Input / Textarea**: Web使用率0/5、Mobile共有コンポーネント不在

### P1

- **Badge / Tag**: Web 20種以上、Mobile複数画面でキー名重複（`tagRow`/`tagPill`/`tagText`）
- **Section**: Web 2系統並存（`DetailSection`/`SectionCard`）、Mobile 7画面以上で個別実装
- **Premium CTA**: Web 5箇所でほぼ同一パターン重複、Mobileは`app/premium/index.tsx`に集約（他画面への重複は未確認）
- **Status**: Web エラー表示で8種の独自実装、Mobile `statusCard`/`statusLabel`が2画面で別定義

### P2

- **Hero**: Web/Mobileともに複数の独立実装があるが、画像有無等の役割差があり全面共通化の可否は保留事項
- **Modal / Sheet**: Web `sheet.tsx`（低使用率）、Mobile個別画面実装
- **Navigation**: Mobile `_layout.tsx`のTabs設定のみ確認、Web側のNavigation Tokenは本監査範囲外

各ComponentのToken（variant/size/state）の具体的な定義は、P0から着手する実装PR（後述Migration方針）の中で個別に確定する。本文書では優先順位と対象範囲のみを定める。

---

## 命名規則

Token名は以下の階層で構成する（区切り文字・大文字小文字等の具体的なフォーマットはWeb/Mobile実装PRの中で確定し、本文書では階層構造のみを定める）。

```text
[layer].[category].[role].[variant?]
```

例（構造のみ、実際のToken名は未確定）:
- `semantic.color.background.surface`
- `semantic.color.action.primary`
- `semantic.typography.eyebrow`
- `semantic.spacing.card.padding`
- `semantic.radius.pill`

画面名・機能名（例: `concierge`, `shrineDetail`）をToken名に含めない（設計原則4）。

---

## Web実装形式

- Primitive / Semantic Tokenは、現行の`apps/web/src/app/globals.css`の`@theme`ブロックに準ずる形式（CSS custom properties）での実装を候補とする。
- 現行のshadcn `@theme`セマンティック層（`--background`, `--primary`等）と、v1で新設するSemantic Tokenの関係（統合するか、並存させるか）は実装PRの中で確定する。
- Tailwindユーティリティクラスの直接使用（`bg-emerald-600`等）から、Semantic Token参照への移行は、Component単位で段階的に行う（一括置換は行わない）。

## Mobile実装形式

- Primitive / Semantic Tokenは、現行の`apps/mobile/design/*.ts`の構造（TypeScriptオブジェクトのexport）に準ずる形式を候補とする。
- `app/theme.ts`（`colors`/`kamimusubiDark`）、`app/design/*.ts`、`lib/tokens/*.ts`という3系統の並存状態は、v1導入時に整理する（Migration方針「5. Mobile Token正本整理」を参照）。
- `lib/tokens/*.ts`は本文書の時点ではデッドコードと確認済みだが、削除は別PR（Migration方針「7. デッドコード整理」）で判断する。

## Fallback方針

- Semantic Tokenが未定義のComponent・画面では、既存の直接指定（Tailwindクラス直書き、StyleSheet直書き）を維持してよい。v1は既存実装の破壊的な一括置換を前提としない。
- 新規実装においては、可能な限りSemantic Tokenを参照する。Semantic Tokenで表現できない値が必要な場合は、Primitive Tokenへの直接参照を許容し、その理由をコード上に記録する。

---

## Migration方針

Design Token v1の導入は、以下7段階のPRに分割する。各PRの目的・変更範囲・非対象・依存関係・Rollback方針を記録する。値・優先順位の詳細な見直しは、各PR着手時点の状況に応じて行ってよい。

### 1. Token定義基盤

- **目的**: Primitive / Semantic Tokenの型・値を実装し、Web（CSS custom properties）・Mobile（TypeScriptオブジェクト）双方に定義ファイルを作成する
- **変更範囲**: 新規Token定義ファイルの追加のみ
- **非対象**: 既存Componentの参照切り替え（このPRでは新Tokenをまだどこからも参照しない）
- **依存関係**: なし（最初に着手する）
- **Rollback方針**: 新規ファイルの削除のみで完全に戻せる。既存実装への影響なし

### 2. Web Button / Card / Input適用

- **目的**: P0 Componentのうち、Web側のButton/Card/Inputを新Semantic Tokenへ切り替える
- **変更範囲**: `apps/web/src/components/ui/{button,card,input}.tsx`、およびこれらを参照するよう追加移行する機能コンポーネント（段階的、一括ではない）
- **非対象**: Recommendation画面・Shrine Detail画面固有のCTA（PR 3, 4で対応）
- **依存関係**: PR 1（Token定義基盤）
- **Rollback方針**: 対象Component単位でrevert可能。Token定義自体（PR 1）には影響しない

### 3. Recommendation画面適用

- **目的**: Concierge結果画面（Hero/他候補カード等）のColor/Radius/Spacing/Shadowを新Semantic Tokenへ切り替える
- **変更範囲**: ディレクトリ基準ではなく**Recommendation UI責務基準**で定義する。判定基準: (A) Recommendation画面の主要表示責務を持つ (B) Stage 3画面から直接使用される (C) Token未移行が画面全体の整合性に影響する。`apps/web/src/features/concierge/**`に加え、上記基準に該当する共有UI（例: `apps/web/src/components/ConciergeCard.tsx`）を含める。shared componentであることを理由に一律除外しない
- **非対象**: Backend・Analytics Event・Score/Ranking（別トラック）
- **移行方針**: `PARTIAL_MIGRATION_ALLOWED`。既存Semantic Tokenで意味が一致する箇所は移行必須、未定義の箇所（Message-own/Selection等、新設Token実装待ち）はliteral残置を許容し「Blocked by Contract」と明記する。全箇所のToken化をもって初めて本PRを「DONE」とする
- **実装順序**: 依存関係に基づき PR-A（既存Tokenでexact match可能な箇所）→ PR-B（Message-own/Selection Token実装後に移行する箇所）→ PR-C（`ConciergeEntryCard`/`ConciergeCard`等、主要Recommendation UI）の順に分割する。詳細は`docs/audit/design-token-stage3-neutral-semantic-decision.md`を参照
- **依存関係**: PR 1、可能であればPR 2（共通Button/Card活用のため）。PR-B/PR-Cの一部はMessage-own/Selection Semantic Tokenの実装に依存する
- **Rollback方針**: featureディレクトリ単位、およびPR-A/B/C単位でrevert可能

### 4. Shrine Detail適用

- **目的**: 神社詳細画面のColor/Radius/Spacing/Shadowを新Semantic Tokenへ切り替える
- **変更範囲**: `apps/web/src/components/shrine/**`
- **非対象**: 神社詳細の文章・情報階層（別Epic、Phase 5監査で分離済み）
- **依存関係**: PR 1、可能であればPR 2
- **Rollback方針**: ディレクトリ単位でrevert可能

### 5. Mobile Token正本整理

- **目的**: `app/theme.ts`/`app/design/*.ts`/`lib/tokens/*.ts`の3系統並存を解消し、v1のSemantic Token構造へ統合する
- **変更範囲**: `apps/mobile/app/theme.ts`, `apps/mobile/design/*.ts`
- **非対象**: `lib/tokens/*.ts`の削除（PR 7で判断）、個別画面のStyleSheet切り替え（PR 6）
- **依存関係**: PR 1
- **Rollback方針**: Mobile側のtheme定義ファイルのみの変更のため、画面実装への影響を確認の上revert可能

### 6. Mobile共通Component適用

- **目的**: P0 Component（Button/Card/Input）のMobile版共通コンポーネント化と、主要画面への適用
- **変更範囲**: `apps/mobile/components/ui/**`、適用対象画面（段階的）
- **非対象**: 全22画面への一括適用（画面単位で分割する）
- **依存関係**: PR 5
- **Rollback方針**: 画面単位でrevert可能。共通コンポーネント自体の変更は影響範囲を確認の上判断

### 7. デッドコード整理

- **目的**: Phase 6監査で特定したデッドコード候補（`apps/mobile/lib/tokens/*.ts`, `apps/mobile/components/ui/Button.tsx`旧実装, `apps/web/src/components/SampleButton.stories.tsx`等）の削除判断
- **変更範囲**: 削除対象ファイルの再確認（他PRのマージ後に参照が本当にゼロか再検索）と削除
- **非対象**: このPR以前に判明していない新規デッドコードの調査（別途監査が必要な場合は別PR）
- **依存関係**: PR 1〜6が完了し、旧実装への参照が完全になくなったことを確認してから着手
- **Rollback方針**: `git revert`で削除ファイルを復元可能。削除前に対象ファイルが本当に無参照であることをPR本文に記録する

---

## Governance

- 本文書のToken名・実値・カテゴリ構造を変更する場合は、`docs/audit/`配下に変更理由・影響範囲を記録した監査文書を作成した上で本文書を更新する。
- Migration方針の各PRは、`docs/audit/legacy-settings-audit-update-policy.md`に準じ、共有文書（本文書・Phase 6監査文書）を並行更新しない。複数PRが同時に本文書を編集する必要がある場合は、専用の文書更新PRを別途作成する。
- 保留事項（次節）の決定は、実装PRの中で暗黙的に行わない。決定した場合は本文書を更新し、決定の経緯を`docs/audit/`に記録する。

---

## 保留事項

以下は本文書の時点では独断で確定しない。

1. Web Emerald / Mobile Goldのブランドカラー統一可否 — **2026-12-15 決定**：Web・Mobile とも主なボタンは金 `#C9A66B`（ドライブ「KAMI MUSUBI — Visual Direction v1 母艦承認記録（2026-12-15）」§10）
2. Web Light / Mobile Darkの統一可否 — **2026-12-15 決定**：Web・Mobile とも深藍 `#081B2C`・濃紺 `#041525` を基調にする（同 §10）
3. Geist / System Fontの統一可否
4. dark modeの正式対応（Webへの追加を含む）
5. Web/Mobileで完全に同じ実値を使うか、意味とToken名のみ共通化し実値はPlatform Themeに委ねるか — **色は 2026-12-15 決定**：同じ値と同じ使い方を共通にする（同 §10）。色以外（Typography・Spacing など）は保留のまま
6. Heroコンポーネントの全面共通化可否
7. WebのTypography実値をMobile（HIG準拠スケール）へ合わせるか（Mobile側は2026-11に確定済み。「Mobile Typography実値」節を参照）

---

## 品質確認

- [x] Primitive / Semantic / Platform Themeの3層構造を、Componentからの参照方向を含めて定義した
- [x] Token値・ブランド方針は確定させず、保留事項として明記した
- [x] Web/Mobile差を統一しない前提を設計原則・各カテゴリ表で明記した
- [x] 実装PR分割を7段階、各々目的/変更範囲/非対象/依存関係/Rollback方針付きで記録した
- [x] 中立色統合方針（Option B）、Message-own/Selection Semantic Token新設、Premium subtle ring方針、Stage 3スコープ再定義を、母艦決定に基づき反映した（`docs/audit/design-token-stage3-neutral-semantic-decision.md`参照）。Token実値・最終命名は未確定のまま据え置いた
- [x] `git diff --check`
