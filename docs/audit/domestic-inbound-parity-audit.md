# 国内版・海外版 横断監査（共通資産・意図的な差・意図しない差）

> **Status: Audit / Historical**
>
> 2026-12-02 時点の読み取り専用監査の記録である。現在有効な仕様の正本ではない。プロダクト思想の正本はGoogleドライブ「KAMI MUSUBI — Product Philosophy v2」（写し：`docs/core/product-philosophy.md`）。
>
> 本書は実装・修正・優先順位・MVP範囲を決めない。分類（SHARED / INTENTIONAL / UNINTENTIONAL / CANDIDATE / UNVERIFIED）は修正の実施を承認するものではない。母艦判断はすべて PENDING のまま返す。

## 1. Executive Summary

1. **国内版と海外版は、神社ID・知識基盤・推薦の候補条件・課金状態・認証を共有している。** 英語版の神社詳細とコンシェルジュは、国内版と同じ数値の神社IDと同じ詳細APIを使い、推薦も同じ処理の上に並べ替えを足す構成である（静的確認）。国内外でデータの正本が分かれている箇所は、英語の特徴語（`ShrineFeatureWordEn`、正本はドライブ）だけで、これは承認済みの英語用の語彙である。
2. **意図的な差は、承認済みのルールで説明できる。** 英語の相談は地域の絞り込みと特徴語による並べ替えを使い、近さの物差しを当てない。商品は国内が月額、海外が旅行パスで、Webは表示言語、iOSは販売国で分ける（2026-11-30 実装、コミット `dde45f98`・`140dfca0` ほか）。
3. **意図しない差として証拠で確認できたのは2件。** Mobile の「参拝回数」が神社詳細を開いた回数になっていること（Product Philosophy v2 §5.5 と Journey 05 に反する）と、停止が決まった Compass Weekly がコードに残っていること（§5.2 に反する。実装待ち）。
4. **判断できない差が最も多い（6件）。** 英語版にホーム・地図・検索・Compass・保存・記録が無いこと、英語版の神社詳細が祭神・由緒を出さないこと、英語版に独自の計測イベントが無いことなどは、意図した範囲かを示す承認記録が見つからない。承認記録が無いことだけでは「意図しない」と判定していない。
5. **英語の特徴語の 25社→38社の差は、Git履歴と本番の取り込み記録で追跡できた。** PR #3550（4社）と PR #3552（9社）が 2026-11-29 にシードへ追加し、本番の取り込み `import_feature_words_en 2026-11-29-v1` が同日 10:59:02 UTC に成功している。どちらのコミットも「Gate 2（2026-11-29 母艦承認）」に基づくと書いている。前回の監査（PR #3565）で「経緯不明」とした点はこれで解消する。
6. 分類件数は **SHARED 5 / INTENTIONAL 5 / UNINTENTIONAL 2 / CANDIDATE 3 / UNVERIFIED 6（計21）**。監査の完了度（静的監査と本番集計）と、製品のリリース準備度は別である。リリース準備度は根拠から算出できないため UNVERIFIED とする。

---

## 2. Baseline & Scope

| 項目 | 内容 |
| --- | --- |
| 監査日 | 2026-12-02 |
| 基準コミット | `4c8fba4d0f040b3704fec475ac9333da60d8a07e`（origin/develop、PR #3566 マージ後） |
| 前回監査との関係 | `835ef9c9`（PR #3565 の基準）から本基準までの差分は文書5ファイルだけで、アプリコードは変わっていない。前回の静的な根拠はそのまま有効 |
| 作業ブランチ | `audit/domestic-inbound-parity` |
| 作業ツリー | 開始時クリーン |
| 正本 | `CLAUDE.md`、ドライブのルール目次（2026-12-02 版）、Product Philosophy v2、インバウンド向けルール v1.1、海外市場向け指示書 v1.1、英語特徴語の当てはめ表、旅行パスの方針、コンシェルジュとコンパスの線引き、DB登録候補判定ルール v1.3 |
| 本番の読み取り | Supabase `kami-musubi-db` に集計 SELECT のみ（2026-12-02 11:47:05 UTC ほか） |
| ランタイム確認 | 実施していない（画面の起動・操作なし） |
| 変更 | 本書1ファイルの追加のみ |

### 2.1 監査した4領域

| 領域 | 判定方法 | 存在 |
| --- | --- | --- |
| 国内版Web | `apps/web/src/app`（`/en` 以外） | あり |
| 海外版Web | `apps/web/src/app/en/*`（concierge、shrines/[id]、billing、auth、purchase-terms） | あり（限定公開・noindex。ナビからのリンクなし。`app/en/shrines/[id]/page.tsx:5-10`） |
| 国内版Mobile | `apps/mobile`（日本語UI） | あり（新規開発は保留中） |
| 海外版Mobile | 英語UI・多言語化の仕組み | **なし**（`apps/mobile` に i18n・英語画面・travel モードの実装が見当たらない）。ただし iOS の課金は旅行パス商品を持ち、販売国で出し分ける（`apps/mobile/lib/appleStoreKit.ts:3-7,73-90`） |

---

## 3. Approved Product Philosophy

本監査は Product Philosophy v2（2026-12-02 母艦承認：MD-06 = SCOPED、MD-12 = DUAL_MOTIVATION、MD-11 = HISTORICAL_ONLY）を前提とする。特に次の条項を判定の基準に使った。

| 条項 | 内容 |
| --- | --- |
| §5.2 | Compass の Weekly 停止方針を維持する |
| §5.5 | 本人が選んだ参拝などの記録を蓄積する |
| §6 | 国内版と海外版は共通の神社・Knowledge Model を使う。英語特徴語の国内再利用は G-25 と別途の母艦判断 |
| §8 | 推薦可能条件と文化情報の公開条件を混同しない |
| §10 | 実装・DB・API・課金・Mobile保留の解除などを自動承認しない |

---

## 4. Existing Asset Inventory

### Table A — Asset Inventory

| Asset | Domestic Web | Inbound Web | Domestic Mobile | Inbound Mobile | Source of Truth | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 神社詳細API `GET /api/shrines/<id>/`（`/data/` 同一） | 使用（全項目） | 使用（名称・住所・座標のみ） | 使用 | なし | Backend（`ShrineDetailSerializer`） | `backend/temples/api/urls.py:123-124`、`apps/web/src/features/en-shrine/buildEnShrineDetailModel.ts:45-60` |
| 祭神・由緒（`ShrineDeity`・`ShrineHistory`） | 表示 | 表示しない | 表示 | なし | Backend＋`docs/knowledge/shrine-knowledge-contract.md` | `ShrineDetailArticle.tsx:831`、`apps/mobile/app/shrines/[id].tsx:799` |
| 見どころ（`ShrineHighlight`＋`ShrineHighlightTranslation` ja/en） | 表示（ja） | 表示しない | 表示しない | なし | Backend（`highlight_publication.py`）、公開5条件 | `backend/temples/models_highlights.py:161-194` |
| 英語の特徴語（`ShrineFeatureWordEn`）と API `/api/shrines/<id>/feature-words-en/` | 使わない | 使用（詳細・相談） | 使わない | なし | ドライブ（当てはめ表・指示書 v1.1）。コード・シードは写し | `backend/temples/api/urls.py:126`、`apps/web/src/app/api/shrines/[id]/feature-words-en/route.ts` |
| 興味6分類（`travel_inputs.py`） | 使わない | 使用 | 使わない | なし | ドライブ（指示書 v1.1「興味の対応表」） | `backend/temples/domain/travel_inputs.py:32` |
| 相談 API（`concierge/chat/`、mode need / travel） | need | travel | need | なし | Backend（`api_views_concierge.py`、`concierge_chat.py`） | `backend/temples/api_views_concierge.py:569-590`、`backend/temples/services/concierge_chat.py:754-757,965-973,1030-1035` |
| Compass（Monthly・Weekly） | 使用 | なし | Monthly のみ | なし | Backend＋ドライブ（線引き） | `apps/web/src/features/compass/CompassClient.tsx:238-310,486-487`、`apps/mobile/app/compass/index.tsx:9` |
| Deep Dive | 使用 | なし | なし | なし | Backend | `backend/temples/api/views/deep_dive.py:76` |
| Favorite・Visit・Reflection・Journey | 一部（Favorite・相談履歴） | なし | 使用（参拝回数は端末内） | なし | Backend | 前回監査 §8.6 |
| 御朱印 | Backend（登録画面） | なし | 端末内のみ | なし | Backend（Web）／端末（Mobile） | `apps/mobile/app/goshuin/index.tsx:5` |
| 課金状態 | Backend | Backend | Backend | iOS 旅行パス商品あり | Backend（`billing_state.py`）、ドライブ（旅行パスの方針） | `backend/temples/services/billing_state.py:141-152` |
| 購入画面 | 月額 780円（Stripe 自動更新） | 旅行パス（`/en/billing/upgrade`）、My Pass | 月額・旅行パス（App Store の販売国で出す商品が変わる） | 同左 | ドライブ（旅行パスの方針 2026-11-30） | `apps/web/src/lib/api/billing.ts:14,36-45`、`apps/mobile/lib/appleStoreKit.ts:3-7` |
| 認証 | BFF＋Backend | 英語のログイン・登録画面（同じ認証） | JWT | なし | Backend | `apps/web/src/app/en/auth/*` |
| 計測（PostHog） | 独自イベントあり | 独自イベントなし（自動のページビューのみと推定） | 独自イベントあり | なし | `docs/analytics/` | §11 |
| 周辺歴史スポット（`ShrineNearbySpot`） | 未実装 | 未実装 | 未実装 | 未実装 | ドライブ（DB登録候補判定ルール v1.3 9章）、`docs/product/shrine-nearby-spot-spec.md` | モデル未作成（`backend/temples` に該当クラスなし） |

---

## 5. Domestic / Inbound Data Comparison

| 確認項目 | 結果 | 根拠 | 検証 |
| --- | --- | --- | --- |
| 同じ神社IDか | 同じ。英語版の相談結果は `/en/shrines/${id}` へ、国内版は `/shrines/${id}` へ遷移し、どちらも数値の `Shrine.id` | `apps/web/src/features/concierge/travel/buildTravelChatPayload.ts:102`、`apps/web/src/lib/nav/buildShrineHref.ts` | 静的 |
| 国内外でデータの正本が分かれていないか | 神社・祭神・由緒・見どころ・出典は共通。英語の特徴語だけが英語用の別テーブル（神社FKで同じ神社を指す） | `backend/temples/models_feature_words_en.py:18-37` | 静的 |
| 翻訳が既存Factと整合しているか | 祭神・由緒の英訳は存在しない（翻訳モデルなし）。見どころは翻訳モデルがあるが英訳は0件 | 本番集計（§14） | 集計 |
| 事実・伝承・解釈の区別 | 祭神・由緒は `verification_status`・`confidence` で区別。英語の特徴語は「根拠の性質」をドライブのシートにだけ持ち、DB・API には無い（PR #3550 のコミット本文「JSON の項目は増やしていない」） | `git show 238cac91` | 静的・文書 |
| 出典の確認状態の引き継ぎ | 特徴語は1語ごとに `source_url`・`checked_on`・`source_type`（本番288件すべて「神社公式」） | 本番集計 | 集計 |
| 公開判定のBackend一元化 | 祭神・由緒（Evidence Gate）、見どころ（公開5条件）、特徴語（APIで季節の語を除外）はいずれも Backend で判定 | `backend/temples/api/views/shrine_feature_words_en.py:43-68` | 静的 |
| 同じ用途のデータの二重管理 | 御朱印：Web は Backend の `Goshuin`、Mobile は端末内の `stamps`。同じ用途で保存先が分かれている | `apps/mobile/app/goshuin/index.tsx:5`、`apps/mobile/app/goshuin/upload.tsx:6` | 静的 |
| 言語固有のデータ構造の理由 | 英語の特徴語は「出典は神社公式のみ、公式の文言を引用」という英語版用の決まりで作られ、正本がドライブにある（D-05） | ドライブ「英語版の特徴語と10社の当てはめ表」 | 文書 |
| 未翻訳と未確認の区別 | 見どころは翻訳ごとに `review_status` を持つので区別できる。祭神・由緒は英訳自体が無く、未翻訳かどうかを表す状態も無い | `backend/temples/models_highlights.py:166-183` | 静的 |

---

## 6. Knowledge Model Comparison

| 層 | 国内版 | 海外版 | 差の性質 |
| --- | --- | --- | --- |
| Fact（祭神・由緒） | 詳細で表示 | 表示しない | UNVERIFIED（P-16） |
| Fact（見どころ） | 公開2社 | 英訳0件のため公開対象0 | CANDIDATE（P-13） |
| 英語の特徴語 | 使わない | 詳細の「History & culture」「Scenery & experience」に表示（Story→history_culture、Sight/Craft/Feel→scenery_experience） | INTENTIONAL（P-08）、再利用は CANDIDATE（P-14） |
| Meaning（history_theme） | 詳細の意味表示に使用 | 使わない | 国内の相談用の分類であり、差は設計どおり（前回監査 §5.3） |
| Trust | Evidence Gate、出典の折りたたみ | 特徴語ごとの出典URL・確認日 | 共通の考え方（出典なしに事実を主張しない）。仕組みは別 |

---

## 7. Recommendation & Service Comparison

| 項目 | 国内版 Concierge | 海外版 Travel Concierge | 分類 |
| --- | --- | --- | --- |
| 入力契約 | 相談文、参拝スタイル等。生年月日は入口で外す | 相談文、`mode=travel`、`interest`（6分類）、`region`（都道府県） | INTENTIONAL（指示書 v1.1 4章） |
| 推薦候補条件 | 祭神か由緒の事実が1件以上（共通） | 同じ | SHARED |
| 近さの物差し | 当てる（N=10、3倍） | 当てない（`reason: travel_mode`） | INTENTIONAL（目次「推薦の候補の範囲」英語の相談には当てない） |
| 地域 | なし | 都道府県で絞る。0件は他県で埋めない | INTENTIONAL |
| スコアリング・順位 | need のスコア | need で並べたあと、特徴語の重なり 0.59・場所の価値 0.41 で並べ替え | INTENTIONAL（インバウンド v1.1 4章、`travel_ranking.py`） |
| 出力 | 日本語のアンサー・推薦理由 | 英語のアンサー（`language_code="en"`）、英語の理由 | INTENTIONAL |
| 生年月日 | 推薦順位に使わない | 同じ | SHARED（Product Philosophy v2 §5.1） |
| Compass | あり | なし | UNVERIFIED（P-17） |
| Meaning Layer | 詳細で使用 | 使わない | 設計どおり |
| Publication Gate / Position Gate | 見どころは公開5条件。Position Gate は NearbySpot 未実装のため対象なし | 同じ仕組み | SHARED（仕組み）／データ差あり |

参考：英語の特徴語を持つ38社のうち、事実確認済みの祭神か由緒を持つのは36社（本番集計）。残る2社は、国内・海外どちらの相談でも推薦候補にならない（候補条件は共通）。

---

## 8. API Comparison

| Endpoint | 国内版の利用 | 海外版の利用 | 認証 | 備考 |
| --- | --- | --- | --- | --- |
| `GET /api/shrines/<id>/`・`/data/` | Web・Mobile | Web（一部項目のみ） | 不要 | 同じ契約。英語版が祭神・由緒を表示しないのはクライアント側の選択 |
| `GET /api/shrines/<id>/feature-words-en/` | なし | Web（BFF経由、`force-dynamic`） | 不要（AllowAny、throttle `shrines`） | 応答は `word_id`・`label_en`・`category`・`slot`・`source_url`・`checked_on`。`meaning_ja`・`evidence_quote` は返さない。季節の語は除外 |
| `POST /api/concierge/chat/` | need | travel | 任意 | 同じ Endpoint で mode により分岐 |
| `GET /api/billing/status` 等 | 共通 | 共通 | 要 | 商品だけ市場で分かれ、状態は共通 |
| `POST /api/deep-dive/ask/` | Web | なし | 不要 | — |
| `compass/*` | Web・Mobile | なし | — | — |

国内外で別の API になっているのは特徴語だけで、理由（英語用の語彙で正本がドライブ）は説明できる。統合の対象とは判断しない。

テスト：`backend/temples/tests/api/test_shrine_feature_words_en.py`、`tests/api/test_concierge_chat_travel_inputs.py`、`tests/api/test_concierge_chat_feature_words_en.py`、`tests/domain/test_feature_words_en.py`、`tests/domain/test_feature_words_en_seed.py`、`tests/domain/test_travel_inputs.py`、`tests/test_build_chat_recommendations_travel.py`、`apps/web/src/app/en/concierge/__tests__/TravelConciergeClient.test.tsx`、`apps/web/src/app/en/shrines/[id]/__tests__/EnShrineDetailClient.test.tsx`。

---

## 9. Web / Mobile Experience Comparison

| 体験 | 国内版Web | 海外版Web | 国内版Mobile | 海外版Mobile |
| --- | --- | --- | --- | --- |
| Home | あり | なし（`app/en/page.tsx` なし） | あり | なし |
| Concierge | あり（need） | あり（travel、限定公開） | あり | なし |
| Compass | あり（Weekly 残存） | なし | Monthly のみ | なし |
| Shrine Detail | 全セクション | 名称・所在地・特徴語・経路 | 祭神・由緒（見どころ・深掘りなし） | なし |
| 文化探索の既存資産 | 詳細内の祭神・由緒・見どころ・深掘り | 詳細内の特徴語 | 詳細内の祭神・由緒 | なし |
| Search / Map | あり | なし | 検索あり | なし |
| Favorite | あり | なし | あり | なし |
| My Page | あり | My Pass（課金の期限）のみ | あり | なし |
| Goshuin | Backend 登録 | なし | 端末内 | なし |
| Visit History | なし | なし | あり（件数表示は閲覧回数） | なし |
| Reflection | 作成のみ | なし | あり | なし |

Mobile と Web の機能差のうち、Mobile にしか無いもの・Mobile に無いものは、Mobile の新規開発保留（`docs/core/roadmap.md`、DB登録候補判定ルール v1.3 9.5）で説明できる可能性がある。保留は解除しない。

---

## 10. Billing & Entitlement Comparison

| 項目 | 方針（旅行パスの方針 2026-11-30） | 実装（基準コミット） | 状態 |
| --- | --- | --- | --- |
| 国内向け | 月額780円 | Web 日本語画面は月額（`startMonthlyCheckout`、コミット `dde45f98` 2026-11-30） | 一致（静的） |
| 海外向け | 旅行パス（1日・7日・14日） | Web 英語画面 `/en/billing/upgrade` で旅行パス（`140dfca0`）、英語の My Pass（`64e4d760`） | 一致（静的） |
| Web の区分 | 表示言語 | 日本語画面と英語画面で別の購入画面 | 一致（静的） |
| iOS の区分 | App Store の販売国 | 4商品（月額・パス3種）を問い合わせ、App Store が返した商品だけ価格を出す | 一致（静的）。App Store Connect の販売国設定は UNVERIFIED |
| 課金状態の正本 | Backend | `billing_state.py`（パスと月額の両方を見る） | 一致（静的） |
| 記録へのアクセス権 | — | 課金状態にかかわらず本人の記録 API は認証で保護 | 静的 |

文書との食い違い（P-20）：ドライブのルール目次「課金」行のメモは「App Store Connect の販売国の設定と Web の実装はまだ」と書いている（最終更新 2026-11-30）。コードでは同日に Web の売り分けが入っている。記録の更新漏れか、記録の時点が実装より前なのかは判断できない。ドライブは変更しない。

MD-13（無料・有料の境界）は PENDING のまま。価格・境界は決めない。

---

## 11. Analytics Comparison

| 項目 | 国内版 | 海外版 |
| --- | --- | --- |
| 独自イベント | `shrine_detail_view`、`concierge_result_impression`、`favorite_click` など | `apps/web/src/app/en`、`features/en-shrine`、`features/concierge/travel` に `track(` の呼び出しが見当たらない |
| 自動イベント | PostHog の `$pageview` 等 | 同じ PostHog を root layout から使うため、ページビューは送られると推定（実データは未確認） |
| 国内外の識別 | イベントに市場・言語のプロパティは無い（`apps/web/src/lib/analytics/track.ts`） | 同左。URL（`/en/`）でしか区別できない |
| Web / Mobile の識別 | SDK の種類（posthog-js / posthog-react-native）で区別できると推定 | 海外版 Mobile は無い |
| 推薦→詳細、保存、参拝、再訪、継続率、課金 | 国内版は前回監査 §12 のとおり | 推薦→詳細・保存・課金の転換を測る独自イベントは無い |

相談本文・感情の記録・個人を特定できる位置情報は、本書に載せていない。計測の追加・変更はしていない。

---

## 12. Parity Classification

### Table B — Parity Classification

| Audit ID | Domain | Difference | Classification | Evidence | Related MD | Verification |
| --- | --- | --- | --- | --- | --- | --- |
| P-01 | Data | 神社IDは国内外で共通 | SHARED | `buildTravelChatPayload.ts:102`、`buildShrineHref.ts` | — | Static |
| P-02 | Knowledge | 詳細APIは国内外で共通 | SHARED | `buildEnShrineDetailModel.ts:45-60` | — | Static |
| P-03 | Recommendation | 推薦候補条件と生年月日の除外は共通 | SHARED | `concierge_chat_candidates.py:83`、`api_views_concierge.py:46` | — | Static |
| P-04 | Billing | 課金状態の正本は Backend で共通 | SHARED | `billing_state.py:141-152` | MD-13 | Static |
| P-05 | Auth | 認証は同じ Backend | SHARED | `apps/web/src/app/en/auth/*` | — | Static |
| P-06 | Recommendation | 英語の相談は地域で絞り、特徴語で並べ替え、近さの物差しを当てず、英語で答える | INTENTIONAL | `concierge_chat.py:754-757,965-973,1030-1035`、指示書 v1.1 4章 | — | Static + Documentation |
| P-07 | Billing | 国内は月額、海外は旅行パス。Web は言語、iOS は販売国で分ける | INTENTIONAL | `billing.ts:14,36-45`、`appleStoreKit.ts:3-7,73-90`、旅行パスの方針 | MD-13 | Static + Documentation |
| P-08 | Knowledge | 英語の特徴語は英語版だけが使う | INTENTIONAL | 当てはめ表、指示書 v1.1 | MD-02 | Static + Documentation |
| P-09 | UI | Mobile に英語UIが無い | INTENTIONAL | Mobile 新規開発保留（roadmap、v1.3 9.5） | MD-05 | Documentation |
| P-10 | UI | Mobile の詳細に見どころ・深掘り質問が無い | INTENTIONAL | Mobile 保留。ドライブ目次「画面の表示（見どころの出典）」メモ「モバイルは見どころの表示が未実装」 | MD-05 | Documentation |
| P-11 | Personal Archive | Mobile の参拝回数が閲覧回数 | UNINTENTIONAL | `apps/mobile/app/shrines/[id].tsx:386`、`apps/mobile/app/(tabs)/mypage/index.tsx:269`。Product Philosophy v2 §5.5、Journey 05 に反する | MD-07 | Static |
| P-12 | Compass | Weekly がコードに残る | UNINTENTIONAL（停止決定の実装待ち） | `backend/temples/api/urls.py:145`、`CompassClient.tsx:487`。§5.2・線引き文書に反する。本番の提供状態は UNVERIFIED | MD-01 | Static |
| P-13 | Knowledge | 見どころの英訳が0件で、英語版に見どころが出せない | CANDIDATE（既存の翻訳モデルの利用） | `models_highlights.py:161-194`、本番集計 | MD-09 | Static + Database Aggregate |
| P-14 | Knowledge | 英語の特徴語を日本語の文化探索に使っていない | CANDIDATE（G-25） | §13 | MD-02 | Static + Documentation |
| P-15 | Analytics | イベントに市場・言語の識別が無い | CANDIDATE | `track.ts` | MD-10 | Static |
| P-16 | Shrine Detail | 英語版の詳細が祭神・由緒を出さない | UNVERIFIED | `buildEnShrineDetailModel.ts:29-34`。インバウンド v1.1 5章は詳細の4番目に「歴史・文化情報」を置くが、英訳の扱いの決定は見つからない | MD-09 | Static |
| P-17 | UI | 英語版にホーム・地図・検索・Compass・保存・記録が無い | UNVERIFIED | `app/en` の構成、限定公開のコメント（`app/en/shrines/[id]/page.tsx:5`） | MD-05、追加提案 MD-15 | Static |
| P-18 | Analytics | 英語版に独自の計測イベントが無い | UNVERIFIED | `app/en` 等に `track(` なし | MD-10 | Static |
| P-19 | Personal Archive | Mobile の御朱印が端末内で、Web は Backend | UNVERIFIED | `apps/mobile/app/goshuin/index.tsx:5` | MD-07 | Static |
| P-20 | Billing（文書） | ドライブ目次のメモ「Webの実装はまだ」とコードの実装（2026-11-30）が食い違う | UNVERIFIED | 目次「課金」行、コミット `dde45f98`・`140dfca0` | — | Documentation + Static |
| P-21 | Shrine Detail | 英語版に深掘り質問が無い | UNVERIFIED | `app/en` に該当なし | MD-05 | Static |

分類件数は SHARED 5 / INTENTIONAL 5 / UNINTENTIONAL 2 / CANDIDATE 3 / UNVERIFIED 6（計21）である。

---

## 13. G-25 Related Evidence

### 13.1 既存資産（基準コミットで再確認）

| 対象 | 内容 | 根拠 |
| --- | --- | --- |
| 語彙（41種類） | `FEATURE_WORDS`。各語は `id`（言語に依存しない識別子。例 `ST_MYTH`）、`category`（Sight / Craft / Story / Feel）、`label_en`、`meaning_ja`（日本語の意味の説明。例「山の上・山頂にある」）を持つ。バージョン `2026-11-29` | `backend/temples/domain/feature_words_en.py:18-32` |
| 入力分類（6分類） | 興味の選択肢。各分類が特徴語の集合を指す。41語のうち10語はどの分類にもつながない（季節の2語、F_QUIET ほか） | `travel_inputs.py:32`、指示書 v1.1「興味の対応表」 |
| 神社への付与 | `ShrineFeatureWordEn`。本番288行・38社・41語。全件「神社公式」 | 本番集計 |
| API | 英語の詳細用。`meaning_ja`・`evidence_quote` を返さない。季節の語を除外 | `shrine_feature_words_en.py:43-68` |
| 取り込み | `import_feature_words_en`、本番の取り込み記録（2026-11-12-v1、2026-11-13-v2、2026-11-29-v1 すべて success） | `bootstrap_production_data.py:45-48`、本番集計 |

41種類は語彙の数、6分類は利用者が選ぶ入力の分類であり、別の物である。

### Table C — G-25 Reuse Assessment

| Existing Asset | Current Usage | Potential Reuse | Missing Requirements | Evidence | Risk | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 語彙ID（41種類） | 英語の相談・詳細 | 日本語の文化探索で、神社を横断して集める軸 | 日本語の表示名（`meaning_ja` は説明文で、表示名として承認されていない） | `feature_words_en.py` | 英語用に作った語の意味が日本語で変わる | 未検証 |
| Sight / Craft / Story / Feel | 英語詳細の2枠への振り分け | 文化テーマの候補 | 国内版の文化テーマとして採用する決定（自動採用しない）。インバウンド v1.1 未決事項9（A〜E との正本関係）が未解決 | D-03 未決事項9 | 分類の正本が二重になる | 未検証 |
| 興味6分類 | 英語の相談の入力 | 国内版の探索の入口の分け方 | 提案UIグループとの差（「信仰・風習」に対応なし、自然・建築が2つに分かれる。前回監査 §2.4.4） | 指示書 v1.1 | 国内の利用者の関心と合わない可能性 | 未検証 |
| 付与データ（38社） | 英語詳細・並べ替え | 日本語詳細での表示、神社横断の一覧 | 付与されているのは131社中38社。日本語の根拠文（`evidence_quote`）は DB にあるが API に出していない | 本番集計 | 対象が38社に偏る | 未検証 |
| 根拠の性質（史実・伝承） | ドライブのシートだけ | 日本語で史実と伝承を分けて見せる | DB・API に項目が無い。ST_SAMURAI を史実だけにするかも一部未決（当てはめ表 #4） | `git show 238cac91` | 伝承を事実のように見せる | 未検証 |
| 出典条件 | 神社公式のみ | — | 国内版の祭神・由緒は公的資料も使う（出典条件が違う） | 当てはめ表「方針と未確認」、shrine-knowledge-contract | 同じ画面で出典基準が混ざる | 未検証 |
| API | 英語詳細 | 日本語画面からの再利用 | 返す項目の追加（API 契約の変更）が要る可能性 | `shrine_feature_words_en.py` | 契約変更 | 未検証 |
| 既存の祭神・由緒との重なり | — | — | Story の語（ST_MYTH、ST_SHOGUN など）と由緒の本文が同じ事実を別の形で持つ | 本番集計（両方を持つ36社） | 二重の説明 | 未検証 |

MD-02 と G-25 の採否は決めない。既存分類の変更・新しい分類の作成はしない。

---

## 14. Data Coverage

### Table D — Data Coverage

| Data Domain | Numerator | Denominator | Coverage | Environment | Timestamp | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 本番の神社 | 131 | — | — | 本番 Supabase | 2026-12-02 05:29:44 UTC | 前回監査 §6.1 |
| 確認済みの祭神または由緒 | 115 | 131 | 87.8% | 同上 | 同上 | 同上 |
| 出典が紐付く | 115 | 131 | 87.8% | 同上 | 同上 | 同上 |
| 公開済みの見どころを持つ | 2 | 131 | 1.5% | 同上 | 同上 | 同上 |
| 見どころの日本語訳（approved） | 12 | 12 | 100% | 同上 | 2026-12-02 11:47:05 UTC | `temples_shrinehighlighttranslation` |
| 見どころの英訳（approved） | 0 | 12 | 0% | 同上 | 同上 | 同上 |
| 英語版で公開できる見どころを持つ神社 | 0 | 131 | 0% | 同上 | 同上 | 公開＋英訳承認の条件で集計 |
| 公開済みの周辺歴史スポット | — | — | 対象なし（モデル未実装） | — | — | `backend/temples` に `ShrineNearbySpot` なし |
| 英語の特徴語を持つ | 38 | 131 | 29.0% | 同上 | 2026-12-02 10:39:19 UTC | `temples_shrine_feature_word_en` |
| 英語の特徴語の行数 | 288 | — | — | 同上 | 同上 | 同上 |
| 特徴語を持ち、確認済みの祭神か由緒も持つ | 36 | 38 | 94.7% | 同上 | 2026-12-02 11:47:05 UTC | 同上 |
| 特徴語の確認日（社数） | 2026-11-12：10、2026-11-13：15、2026-11-29：13 | 38 | — | 同上 | 同上 | 同上 |
| 祭神・由緒の英訳 | 構造なし | — | — | — | — | 翻訳モデルなし |

特徴語ごとの登録数（本番、件数）：F_FESTIVAL 25、ST_ANCIENT 17、ST_IMPERIAL 15、F_PERFORMANCE 14、ST_MYTH 14、ST_SHOGUN 14、C_TREASURE_HALL 12、ST_SAMURAI 12、C_HERITAGE 11、S_FOREST 10、C_ORIGINAL_BUILDINGS 9、F_CHARM 9、F_GOSHUIN 9、S_FLOWERS 9、ST_MOUNTAIN_WORSHIP 8、ST_SYNCRETISM 8、F_HIKE 6、F_URBAN_OASIS 6、S_GIANT_TREE 6、C_OLDEST 5、C_VERMILION 5、ST_ANIMAL 5、ST_POP_CULTURE 5、C_CARVINGS 4、C_NATIONAL_TREASURE 4、F_CAFE 4、F_PHOTO 4、F_QUIET 4、S_AUTUMN 4、S_POND 4、S_STEPS 4、S_TREE_AVENUE 4、C_WORLD_HERITAGE 3、F_CEREMONY 3、S_VIEW 3、S_MOUNTAIN 2、ST_SCHOLAR 2、ST_SPIRIT_LEGEND 2、C_SHIMENAWA 1、F_DOG 1、S_SEA 1（計288、2026-12-02 UTC）。

### 14.1 25社と38社の差の追跡

| 時点 | 社数 | 根拠 |
| --- | --- | --- |
| 2026-11-12 | 10 | 本番の取り込み `2026-11-12-v1` success 13:08:32 UTC、確認日 2026-11-12 の10社 |
| 2026-11-13 | 25 | PR #3471（コミット `69d899c4`）、取り込み `2026-11-13-v2` success 04:17:52 UTC、確認日 2026-11-13 の15社 |
| 2026-11-29 | 38 | PR #3550（コミット `238cac91`、4社22件）と PR #3552（コミット `e40ecf43`、9社47件）。取り込み `2026-11-29-v1` success 10:59:02 UTC、確認日 2026-11-29 の13社 |

PR #3550・#3552 のコミット本文は「Gate 2（2026-11-29 母艦承認）」に基づくと書いている。承認そのものの記録（ドライブの判定シート）は本監査で開いていない。ドライブの「興味の対応表」の「当たる社数（25社中、2026-11-29）」は、同日の追加より前の集計と読める。

---

## 15. Operational Impact

### Table F — Operational Impact

| Candidate | Development Scope | Recurring Cost | Content Maintenance | Regression Risk | Dependencies |
| --- | --- | --- | --- | --- | --- |
| P-13 見どころの英訳 | 小（既存の翻訳モデルと公開判定を使う。画面は英語詳細に追加が要る） | なし | 見どころ1件ごとの英訳と承認（現在12件） | 低 | MD-09、英語表示の決まり（ドライブ「神社に付けている語の一覧」） |
| P-14 英語の特徴語の国内再利用（G-25） | UNVERIFIED（API の返す項目の追加、日本語の表示名、根拠の性質の保存が要る可能性） | なし | 日本語の表示名の監修、38社以外への付与 | 中（分類の正本が二重になる） | MD-02、D-03 未決事項9 |
| P-15 計測に市場・言語を足す | 小 | PostHog のイベント量は変わらない | なし | 低 | MD-10、計測契約文書 |
| P-11 Mobile の参拝回数 | 小 | なし | なし | 低（ただし保留中の Mobile への変更） | MD-05、MD-07 |
| P-12 Weekly の停止 | 小〜中 | なし | なし | 低〜中（Compass 画面） | 線引き文書、実装承認 |
| P-16 英語詳細に祭神・由緒を出す | UNVERIFIED（英訳の構造が無い） | なし | 祭神・由緒の英訳と確認（115社分の可能性） | 高（翻訳の誤りが事実の誤りになる） | MD-09、新たな翻訳の決まり |

工数・費用は根拠となる見積りが無いため幅だけを示した。金額は算出しない。実装の優先順位は決めない。

---

## 16. Risks & Unverified Items

| 項目 | 状態 |
| --- | --- |
| Compass Weekly の本番での提供状態 | UNVERIFIED（本番 Web のビルドには含まれる。前回監査 §2.4.5） |
| App Store Connect の販売国の設定 | UNVERIFIED |
| 英語版で PostHog のページビューが実際に送られているか | UNVERIFIED |
| 英語版の画面の実際の表示（375 / 390 / 430px など） | UNVERIFIED（ランタイム確認なし） |
| PR #3550・#3552 が根拠とする「Gate 2 母艦承認」の記録本体 | 本監査では開いていない |
| P-16・P-17・P-18・P-21 が意図した範囲か | 承認記録が見つからない。意図しない差とは判定していない |
| リスク：英語用の語彙を国内版にそのまま広げると、日本語の利用者に伝承を事実のように見せる恐れがある（根拠の性質が DB に無い） | — |
| リスク：同じ用途（御朱印）で Web と Mobile の保存先が違うまま記録が増えると、後で統合しにくくなる | — |

---

## 17. Mother Ship Decision Register

### Table E — Mother Ship Decision Register

| MD ID | Verified Facts | Options | Dependencies | Trade-offs | Status |
| --- | --- | --- | --- | --- | --- |
| MD-01 ナビゲーション | 英語版にナビは無い（限定公開）。国内版Webにも常設ナビは無い | 前回監査 §10 | P-17 | — | PENDING |
| MD-02 文化テーマ分類 | 英語の語彙41種類・興味6分類・Sight/Craft/Story/Feel がある。日本語用は無い | 新設 / 既存語彙の再利用（G-25 を先に検証） / 持たない | G-25、D-03 未決事項9 | 正本の二重化 | PENDING |
| MD-05 Mobile開発範囲 | Mobile に英語UIなし。見どころ・深掘りなし | 保留のまま / 部分解除 | P-09、P-10、P-21 | — | PENDING |
| MD-07 Mobile記録の不整合 | 参拝回数が閲覧回数。御朱印が端末内 | 直す / 表示を外す / 保留 | P-11、P-19 | 保留中の Mobile への変更 | PENDING |
| MD-09 文化データ整備計画 | 見どころの英訳0件、祭神・由緒の英訳構造なし | 見どころの英訳から / 祭神・由緒の英訳の仕組みを決める / 後に回す | P-13、P-16 | 翻訳の誤りのリスク | PENDING |
| MD-10 Analytics | 市場・言語の識別なし、英語版の独自イベントなし | 追加する / 機能確定後 | P-15、P-18 | — | PENDING |
| MD-13 無料・有料の境界 | 商品の区分は実装済み。境界は未決 | — | P-04、P-07 | — | PENDING |
| MD-14 文化データの公開判定 | 特徴語は英語詳細で公開済み。文化テーマ・関係データの判定ルールは無い | — | G-25 | — | PENDING |
| MD-15（追加提案）英語版の提供範囲 | 英語版は相談・詳細・課金・認証だけ（限定公開、noindex）。ホーム・地図・検索・Compass・保存・記録は無い | 現状維持 / 範囲を決めて広げる | P-17、P-21、MD-05 | 範囲を広げるほど英訳の運用が増える | PENDING |

MD-03、MD-04、MD-08 は本監査で新しい事実が無いため、前回の記録（PR #3565 の監査報告書 §17）のまま PENDING。

---

## 18. Verification Results

| 手順 | 結果 |
| --- | --- |
| 変更ファイル | 本書1ファイルのみ |
| アプリコード・テスト・DBモデル・マイグレーション・依存・環境変数・CI・本番設定 | 変更なし |
| markdownlint-cli 0.47.0（`.markdownlint.json`） | エラー0件 |
| 本番DB | 集計 SELECT のみ。書き込みなし |
| ドライブ | 読み取りのみ（本フェーズでは変更していない） |
| ランタイム確認 | 実施していない |

監査の完了度：4領域・データ・G-25・サービス・API・UI・課金・分析の静的監査と本番集計は、本書で全項目を扱った。ランタイム確認は0%。製品のリリース準備度は UNVERIFIED。

---

## 19. STOP Statement

本監査は報告書と監査文書だけのPRの作成で停止する。実装、修正、Weekly の停止、Mobile 開発保留の解除、課金設定の変更、分類の新設、未決の母艦判断の承認は行わない。後続の作業は母艦の個別承認を待つ。
