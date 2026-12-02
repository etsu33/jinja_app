# 体験アーキテクチャv2 既存資産・UX不足領域 監査

> **Status: Audit / Historical**
>
> 本書は2026-12-02時点の読み取り専用監査の記録である。現在有効な仕様の正本ではない。現在仕様は `docs/core/architecture.md`、`docs/core/roadmap.md`、`docs/product/kami-musubi-experience-design.md` 等のActive正本を参照する。
>
> 本書は製品判断・実装優先順位・MVP範囲・ナビゲーション案の選択を行わない。判断事項はすべて「17. 母艦判断台帳」にPENDINGとして返す。

## 監査メタ情報

| 項目 | 値 |
| --- | --- |
| 監査日 | 2026-12-02 |
| 基準コミット | `835ef9c91d1afd3ad907b65d8e3b4e5f9e05470f`（`origin/develop`、2026-12-02T14:05:38+09:00、PR #3564 マージ後） |
| 作業ブランチ | `audit/experience-architecture-v2`（上記から分岐） |
| 作業ツリー | 監査開始時クリーン（未コミット変更なし） |
| 変更範囲 | 本書1ファイルの新規追加のみ |
| 本番データ確認 | Supabase `kami-musubi-db`（ref `uigvlbwnsthqqklzpfml`）へ集計SELECTのみ。取得時刻 2026-12-02 05:29:44 UTC |
| 分析基盤確認 | PostHog project 430556（app_urls: `https://jinja-app-web.vercel.app`）のイベント一覧を読み取りのみ。取得時刻 2026-12-02T05:34:27Z |
| ランタイム確認 | 未実施（Web/Mobileとも起動・実画面確認を行っていない） |

本書で「静的」と書いた所見は、ソースコードを読んだ結果であり、実行して確かめた結果ではない。

---

## 1. Executive Summary

1. **神社詳細を共有ハブにする土台はある。** Web・Mobileとも、すべての神社カードは数値の `shrine.id` で同じ詳細API（`GET /api/shrines/<id>/`）に到達する。相談・Compass・一覧・地図・ランキング・お気に入りからの遷移は既存実装で成立している（静的）。
2. **文化知識の「事実層」はあるが、「文化テーマ」と「神社間の関係」は無い。** 祭神（`ShrineDeity`）と由緒（`ShrineHistory`）は本番131社中115社に確認済みのものがある。一方、文化テーマの正式分類は無く、`HistoryThemeAssignment` は本番0件、見どころ（`ShrineHighlight`）の公開は2社だけである。神社と神社の明示的な関係（分霊・勧請など）を持つモデルは存在しない。
3. **相談しなくても文化知識には触れられるが、入口が無い。** Webの神社詳細は祭神・由緒・見どころ・深掘り質問（Deep Dive）を相談なしで表示する。しかしホームにも常設ナビにも文化探索の入口は無い。
4. **WebとMobileで「記録」の実装が逆向きにずれている。** WebのMy Pageには参拝履歴・振り返り・御朱印が無い。Mobileにはあるが、「参拝回数」は神社詳細を開いた回数を数えており、御朱印は端末内だけに保存され神社とも紐付かない。前者は承認済みJourney 05の「詳細閲覧を参拝として扱わない」に反する既存実装である。
5. **正本文書と承認済み決定の間に、言葉の上での食い違いがある。** `docs/core/architecture.md` と `docs/product/kami-musubi-experience-design.md` は「Concierge First」「神社ではなくユーザーの変化を主役」を最上位原則としている。承認済み決定1・7（相談以外の動機も支える、相談を前提にしない）と整合させる文書更新が要る。またロードマップはMobileの新規開発を保留しているが、v2のJourneyとUX-10はMobileを対象に含む。どちらも母艦へ返す。
6. A〜E分類は **A 7 / B 5 / C 6 / D 5 / E 3（計26項目）**。リリース準備度は検証済み根拠から算出できないため **UNVERIFIED** とする。

---

## 2. Baseline Commit and Audit Scope

### 2.1 ベースライン確認

| 確認 | 結果 |
| --- | --- |
| 開始時ブランチ | `audit/legacy-coordinate-provenance`（PR #3564でマージ済み） |
| `git status --short` | 出力なし（クリーン） |
| `git fetch origin develop` | `4c092528..835ef9c9` |
| 基準SHA | `835ef9c91d1afd3ad907b65d8e3b4e5f9e05470f` |
| リポジトリ指示 | `AGENTS.md` は存在しない。`CLAUDE.md`（34行）を確認 |

`CLAUDE.md` は、神社の選定・推薦・データに関わるルールについてGoogleドライブの目次を正本とする。本監査はルールを変更しないため、ドライブの目次は本タスクでは再読していない。Knowledge契約に関する記述は `docs/` と実装に基づく。ドライブ側に新しい定めがある場合、そちらが優先する。

### 2.2 正本文書の所在

| 種別 | 文書 |
| --- | --- |
| 最上位技術正本 | `docs/core/architecture.md`（428行） |
| ロードマップ | `docs/core/roadmap.md`（487行） |
| 最上位体験設計 | `docs/product/kami-musubi-experience-design.md`（183行） |
| Explore | `docs/product/explore-integration-design.md` |
| Knowledge | `docs/knowledge/shrine-knowledge-contract.md`、`docs/knowledge/README.md` |
| history_theme分類 | `docs/product/history-theme-taxonomy.md` |
| Compass | `docs/product/compass-*.md`、`docs/analytics/compass-analytics-contract.md` |
| Analytics入口 | `docs/analytics/README.md` |
| Design Token | `docs/design/design-token.md` |
| 先行監査 | `docs/audit/web-mobile-experience-parity.md`（2026-07-22、`b7ea1548`） |
| audit索引 | `docs/audit/README.md`（Navigation Only。個別監査の追加時に更新する運用ではない） |

`docs/experience/` は存在しない。監査記録は `docs/audit/` に置く運用のため、本書もそこに置いた。新しい設計正本は作っていない。

### 2.3 監査範囲と対象外

対象は指示書§5〜§15の全項目。対象外は指示書§16のとおり（実装、モデル・マイグレーション、データ変更、推薦・ランキング・Compass・Meaning Layer、分類体系、認証、課金、API契約、本番設定、デプロイ、依存追加、既存テスト変更、ナビゲーション案の選択、MVP範囲、優先順位）。

---

## 3. Approved Architecture Contract

母艦承認済みの9決定を、本監査では解釈を変えずに前提とする。

| # | 決定 | 本監査での扱い |
| --- | --- | --- |
| 1 | 個人の相談と文化的好奇心の両方を動機として支える | 既存正本の「Concierge First」記述との整合を§16・§17で返す |
| 2 | ConciergeとCompassを2本柱として維持する | 両者の計算・順位ロジックは読むだけで評価しない |
| 3 | Discoveryは独立機能とは限らない文化探索の体験領域 | 独立画面を前提にせずA/B両案を比較（§10） |
| 4 | 神社詳細を共有ハブにする | §8.4で単一実装かを確認 |
| 5 | 6つのJourneyを支える | §7で個別に監査 |
| 6 | My Pageを個人体験の蓄積点にする | §8.6 |
| 7 | 相談・参拝・個人記録を無関係な体験の前提にしない | UX-01/UX-02/UX-07 |
| 8 | 既存Knowledge Modelを共通基盤として再利用する | §5 |
| 9 | 飲食店検索を追加せず、観光機能を拡張しない | §16の境界確認 |

---

## 4. Existing Asset Inventory

### Table A — Existing Asset Matrix

| Experience | Existing Asset | Backend | Web | Mobile | Data Coverage | Classification | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Concierge推薦→詳細 | `ConciergeThread` / 推薦スナップショット、`ConciergeShrineCard` | あり | あり（`ctx=concierge&tid`） | あり（route params） | 推薦候補は事実確認済み祭神または由緒を持つ神社に限定（本番115/131） | A | `backend/temples/services/concierge_chat_candidates.py:51` `is_recommendation_eligible`、`apps/web/src/components/shrine/ConciergeShrineCard.tsx:22`、`apps/mobile/app/(tabs)/concierge/index.tsx:1008-1015` |
| Compass→詳細 | `CompassRecommendationsView`、`CompassWeeklyView` | あり | あり（`ctx=compass`） | あり（ctxなし） | — | A | `backend/temples/api/urls.py:144-145`、`apps/web/src/features/compass/components/CompassRecommendationsSection.tsx:149`、`apps/mobile/app/compass/index.tsx:428` |
| 神社詳細（事実） | `ShrineDetailSerializer`（deities / histories / highlights / deity_collectives） | あり | あり | 一部（highlightsなし） | 祭神110、由緒112、見どころ2、合祀集合6（/131） | Web A / Mobile B | `backend/temples/api/serializers/shrine.py:304-387` |
| 深掘り質問 | `DeepDiveAskView` | あり | あり | なし | 事実確認済み知識に依存 | Web A / Mobile B | `backend/temples/api/views/deep_dive.py:76`、`apps/web/src/components/shrine/detail/ShrineDetailArticle.tsx:869` |
| 意味層 | `ShrineMeaningView` / `compose_shrine_meaning_payload` | あり | あり | なし（params経由のコピーのみ） | `history_theme` 本番0/131 | A（Web）/ 範囲外 | `backend/temples/api/views/shrine_meaning.py:29`、`backend/temples/services/shrine_meaning_composer.py:908` |
| 文化テーマ | （該当モデルなし） | なし | なし | なし | — | D | §5.3 |
| 関連神社 | （該当モデル・APIなし。`ShrineDeity.canonical_name` は存在） | なし | なし | なし | 共通祭神を持つ神社 54/131 | C / D | §5.4 |
| 保存（神社） | `Favorite` | あり | あり | あり | — | A | `backend/temples/models.py:1289` |
| 参拝・振り返り | `Visit`、`ShrineReflection` | あり | 作成のみ | 作成・一覧 | 個人データは集計していない | A / B | `backend/temples/models.py:1404,1429` |
| 御朱印 | `Goshuin`、`GoshuinImage`、`MyGoshuinViewSet` | あり | 登録画面あり・My Pageに未表示 | 端末ローカルのみ | — | B / C | `backend/temples/models.py:1573,1602`、`apps/mobile/app/goshuin/index.tsx:5` |
| 個人の蓄積 | `JourneyTimelineView`、`/visits/`、`/reflections/` | あり | 未使用 | 使用 | — | B（Web） | `backend/temples/services/journey_timeline.py:14`、`apps/mobile/lib/journey.ts:135` |
| 保存した文化 | （該当モデルなし） | なし | なし | なし | — | D | §8.6 |
| 分析 | PostHog（Web: `posthog-js`、Mobile: `posthog-react-native`） | 一部（`ShrineInteractionLog`、`ActionEvent`） | あり | あり | 文化探索のイベントなし | C | §12 |

---

## 5. Knowledge Model Audit

### 5.1 層ごとの実装状況

「データ」列の数値は本番Supabaseの集計（分母131社。§6.1）。

| 層 | 正本となるモデル・実装 | 主なフィールド・関係 | マイグレーション | Serializer / API | Service | 推薦での利用 | Web | Mobile | テスト | 実データ | v2での再利用性 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fact | `ShrineDeity`（`models.py:497`）、`ShrineHistory`（`:749`）、`ShrineDeityCollective`（`:544`）、`ShrineHighlight`（`models_highlights.py:52`） | `display_name` / `canonical_name` / `role`、`history_type`（6種、`:752-759`）、`verification_status` / `confidence`、Source M2M | 適用済み（本番にテーブルと行あり） | `ShrineDetailSerializer.get_deities/get_histories/get_highlights`（`serializers/shrine.py:353-378`）、`GET /api/shrines/<id>/` | `evidence_gate.decide_detail_display_state`、`highlight_publication` | 事実確認済みの祭神または由緒が推薦候補の条件 | `ShrineFactSection`、`ShrineHighlightSection`（`ShrineDetailArticle.tsx:831,836`） | `ShrineKnowledgeFactSection`（`app/shrines/[id].tsx:799`）。見どころは未使用 | `tests/api/test_shrine_detail_knowledge_api.py`、`tests/test_highlights_publication_gate.py` ほか | 祭神110・由緒112・見どころ2 | 高い（文化知識の土台） |
| Meaning | `shrine_meaning_composer.py`、`meaning_translation.py`、`Shrine.history_theme`（`models.py` Shrine内）、`HistoryThemeAssignment`（`:957`） | `history_theme` 7分類（相談の意味文脈）、`canonical_key` / `lifecycle` | 適用済み | `GET /api/shrines/<id>/meaning/` | `compose_shrine_meaning_payload`（`:908`） | 表示補助。順位は変更しない（`architecture.md` Meaning Translation節） | 神社詳細で使用 | 未使用 | `test_shrine_meaning_composer.py`、`test_shrine_meaning_endpoint.py` | `HistoryThemeAssignment` 0、`Shrine.history_theme` 非空 0 | 低い（相談用の分類であり文化テーマに転用すべきでない。§8.5） |
| Consultation | `consultation_interpreter.py`、`ConciergeThread` / `ConciergeMessage`（`models.py:1324,1368`） | スレッドは user または anonymous_id に所属 | 適用済み | `concierge/chat/`、`concierge-threads/`（`api/urls.py:139-143`） | 解釈は backend が正本 | 主入力 | あり | あり | 多数 | 未集計（個人データのため） | Journey 01・06で再利用 |
| Action | `action_suggestions.py`、`ActionEvent`（`models.py:1517`） | `action_suggestion_id`、`history_theme` | 適用済み | `POST /api/action-events/` | `get_action_suggestions_for_theme`（`:211`） | 推薦結果に付随 | あり | あり | 有 | 未集計 | 文化探索には直接使わない |
| Reflection | `ShrineReflection`（`models.py:1429`）、`Visit`（`:1404`） | shrine FK、thread FK（任意）、`answer`、`mood_*` | 適用済み | `POST /api/shrines/<id>/reflection/`、`GET /api/reflections/`、`POST /api/shrines/<id>/visit/`、`GET /api/visits/` | `journey_timeline.py` | 推薦順位には使わない | 作成のみ | 作成・一覧 | `test_shrine_reflection_api.py`、`test_visit_api.py`、`test_journey_timeline_api.py` | 未集計 | Journey 05・06で再利用 |
| Trust | `ShrineKnowledgeSource`（`models.py:449`）、`ShrineFactSourceCitation`（`:805`）、`EvidenceLink`（`:1144`）、`evidence_gate.py` | `source_type`、`verification_status`（7値）、`confidence` | 適用済み | 詳細APIに `sources` として出る | `decide_detail_display_state` | 推薦は disputed を除外、詳細は disputed も表示（`serializers/shrine.py:305-321`） | `CollapsibleSourceList` | ViewModelに `sources` を保持（`lib/shrineKnowledgeFact.ts:37`）。画面表示は未確認 | `test_shrine_knowledge_serializers.py` | Source 166件、出典が紐付く神社 115 | 高い（UX-06の土台） |
| Recommendation Readiness | `concierge_chat_candidates.is_recommendation_eligible`（`:51`）、`docs/core/recommendation-readiness.md`、`knowledge_coverage_report.py` | 事実確認済み祭神 OR 由緒 | — | — | `filter_recommendation_eligible_candidates` | 候補の足切り | — | — | `test_shared_recommendation_eligibility.py` | 115/131 | 文化探索の「対象にできる神社」の判定に流用できる可能性（判断は母艦） |

### 5.2 論理ドメインと既存モデルの対応

| 論理ドメイン | 既存の相当物 | 状態 |
| --- | --- | --- |
| Shrine | `Shrine`（`models.py:239`） | あり |
| Deity | `ShrineDeity`（神社ごと）。全体の `Deity`（`models.py:1614`）は管理画面登録のみで API・推薦から参照なし | 神社ごとにはある。神社横断の祭神エンティティは事実上なし（`canonical_name` で名寄せは可能） |
| Belief（山王信仰・八幡信仰など） | なし | なし |
| History | `ShrineHistory`（`history_type`: official_origin / founding / historical_event / tradition / regional_context / editorial_summary） | あり |
| Historical Person | なし（由緒本文の自由記述に出てくるだけ） | なし |
| Mythology | `history_type=tradition` が近いが、神話としての分類ではない | 部分的 |
| Cultural Theme | なし。`history_theme` は相談の意味文脈用の7分類 | なし |
| Cultural Practice | なし | なし |
| Seasonal Culture | `ShrineHighlight.Category.RITUAL_FESTIVAL` のみ（日付・季節の属性なし） | 部分的 |
| Shrine Relationship | なし。分霊・勧請は由緒本文の自由記述にのみ現れる（例: `migrations/0096_source_backfill_id10_id22.py:128`） | なし |
| Evidence | `ShrineKnowledgeSource`、`ShrineFactSourceCitation`、`EvidenceLink`、`ShrineSourceFact` | あり |
| Personal Archive | `Favorite`、`Visit`、`ShrineReflection`、`Goshuin`、`ConciergeThread` | あり（保存した文化は除く） |

### 5.3 文化テーマについて

既存の分類体系は2つあり、どちらも提案中のUIグループ（神話・祭神 / 歴史・人物 / 信仰・風習 / 自然・建築 / 季節・祭事 / 参拝文化）とは一致しない。

- `history_theme`（守り・静寂・再出発・復興・勝負・学び・縁）は `docs/product/history-theme-taxonomy.md` で「UI・Backend・Analyticsでカテゴリ名を独自に追加しない」と定められた、相談の意味文脈である。文化テーマとして流用すると分類の意味が変わる。
- `ShrineHighlight.Category`（architecture / cultural_heritage / nature / ritual_festival / historical_site / experience）は見どころの種別であり、神社全体の文化テーマではない。

### 5.4 神社間の関係について

確認済みの関係と、推定できる類似を分けて記す。

| 種類 | 状態 | 根拠 |
| --- | --- | --- |
| 明示的な神社間関係（分霊元・勧請元・本社/摂末社） | **データ構造なし** | モデル・APIに該当なし（全文検索で `related_shrine` / `ShrineRelation` 等なし） |
| 共通の祭神 | **推定類似**として算出は可能。事実確認済みで `canonical_name` が入った祭神のうち、2社以上で共有される名前が32件、該当神社54社（最大8社で共有） | 本番集計（§6.1） |
| 共通の信仰・歴史人物 | データなし | — |

共通の祭神は「同じ神を祀る」という事実の重なりであり、歴史的な関係（分霊など）を意味しない。表示する場合は推定類似であることを区別する必要がある。

---

## 6. Data Coverage and Evidence

### 6.1 本番カバレッジ

- データセット: 本番 Supabase `kami-musubi-db`（ap-northeast-1）。本番Backendが参照するDBであることは、PR #3564の監査で本番131社と照合済みの前提による
- 方法: 集計のみの SELECT（個人データの行は読んでいない）
- 時刻: 2026-12-02 05:29:44 UTC
- 分母: `temples_shrine` 全131行（kind='shrine' 131）

| 指標 | 分子/分母 | 率 | 注記 |
| --- | --- | --- | --- |
| 対象神社数 | 131 | — | 全件 kind=shrine |
| 祭神を持つ | 110/131 | 84.0% | 全件が source_confirmed / reviewed |
| 由緒・歴史を持つ（verified history） | 112/131 | 85.5% | 同上。種類別: historical_event 79、tradition 67、founding 23、regional_context 9、official_origin 7（社数） |
| 祭神と由緒の両方 | 107/131 | 81.7% | — |
| 祭神または由緒（推薦候補条件） | 115/131 | 87.8% | — |
| 出典が紐付く（source attribution） | 115/131 | 87.8% | 祭神・由緒のいずれかに Source が1件以上。Sourceの確認状態は区別していない |
| 祭神 canonical_name あり | 88/131 | 67.2% | 名寄せできる神社 |
| 共通祭神で関連付け可能（推定類似） | 54/131 | 41.2% | §5.4 |
| 明示的な神社間関係 | 0/131 | 0% | 構造なし |
| 信仰（belief）関係 | 0/131 | 0% | 構造なし |
| 文化テーマ（`HistoryThemeAssignment`） | 0/131 | 0% | 構造はあるが行なし |
| `Shrine.history_theme` 非空 | 0/131 | 0% | — |
| 公開中の見どころ | 2/131 | 1.5% | 12件。architecture 5、historical_site 2、nature 2、cultural_heritage 1、experience 1、ritual_festival 1 |
| 合祀集合 | 6/131 | 4.6% | 詳細表示は runtime selector が認めたものだけ |
| ご利益タグ | 114/131 | 87.0% | タグ39種 |
| `Shrine.description`（旧フィールド） | 0/131 | 0% | 詳細APIは旧フィールドへフォールバックしない |
| 文化探索の対象にできる神社 | **UNVERIFIED** | — | 対象条件が未定義のため算出しない。仮に推薦候補条件を使えば115/131 |

### 6.2 データ状態の区分

| 状態 | 該当 |
| --- | --- |
| スキーマあり・データあり | 祭神、由緒、Source、ご利益タグ |
| スキーマあり・カバレッジ不足 | 見どころ（2/131）、合祀集合（6/131）、`HistoryThemeAssignment`（0/131） |
| データあり・APIに出ていない | `Shrine.visit_style_tags`（101/131）は詳細APIに出ない。`ShrineDeity.canonical_name` は詳細APIに出るが神社横断の検索APIは無い |
| APIあり・UIで未使用 | Web: `/api/journeys/timeline/`、`/api/reflections/`（一覧）、`/api/visits/`（一覧画面なし。詳細内の参拝済み判定にのみ使用）。Mobile: `/api/shrines/<id>/meaning/`、`/api/deep-dive/ask/`、詳細の `highlights` |
| 関係データあり・問い合わせ不可 | 共通祭神（`canonical_name` の一致） |
| 構造なし | 信仰、歴史人物、神話分類、季節文化、神社間関係、保存した文化 |
| 検証不能 | Deep Dive の本番LLM有効状態（Render の環境変数を見ていない） |

---

## 7. Six User Journey Audit

### Journey 01 — Consultation

| 確認項目 | 結果 | 根拠 |
| --- | --- | --- |
| 推薦結果の構造 | 推薦はスレッドのスナップショットに保存され、詳細側は `tid` から再取得する | `apps/web/src/app/shrines/[id]/page.tsx:374-412` |
| 推薦根拠 | `reason_facts`、`recommendation_reason_v4_detail` を thread から取得（URLに載せない） | 同 `:482-488` |
| 神社IDの連続性 | 数値 id を維持 | `ConciergeShrineCard.tsx:22` |
| 個人の推薦文脈 | `ConciergeThreadDetailView` は本人（user または anonymous_id）のスレッドだけを返す | `backend/temples/api/views/concierge.py:88-126` |
| 詳細への遷移 | Web: `/shrines/<id>?ctx=concierge&tid=…`。Mobile: `pathname:"/shrines/[id]"` に推薦理由を params で渡す | `(tabs)/concierge/index.tsx:1008-1015` |
| 保存・振り返り | 保存・参拝・振り返りとも詳細から任意で実行 | §8.4 |

判定: 既存実装で成立（A）。Mobileが推薦理由本文を画面遷移パラメータで渡している点は、`kami-musubi-experience-design.md` §1「推薦理由全文をURLへ渡さない」と食い違う既存実装（端末内の遷移であり共有URLではない）。

### Journey 02 — Cultural Curiosity

| 確認項目 | 結果 |
| --- | --- |
| 文化知識の資産 | 神社ごとの祭神・由緒・見どころ・Deep Dive はある |
| テーマ分類 | 無い（§5.3） |
| 祭神・信仰・歴史と神社の関係 | 祭神・由緒は神社に属する。信仰は無い。神社横断の問い合わせAPIは無い |
| 検索・絞り込み | `ShrineViewSet` の `search_fields = ["name_jp","name_romaji","address","goriyaku"]`（`api/views/shrine.py:276`）。祭神・由緒では検索できない |
| 文化テーマの保存 | 無い |
| 再利用できるAPI・部品 | 詳細API、`ShrineFactSection`、`ShrineHighlightSection`、`ShrineDeepDivePrompt` |

判定: 「Home → 文化テーマ → 文化知識 → 関連神社」の前半2段は成立しない。最後の「関連神社 → 神社詳細」以降は既存で成立。Discovery専用画面は前提にしない。

### Journey 03 — Compass Discovery

| 確認項目 | 結果 | 根拠 |
| --- | --- | --- |
| 入口 | Web: Home の `/compass?ref=home`。Mobile: Home から `pathname:"/compass"`（ref=home） | `HomeActionGrid.tsx:47`、`app/(tabs)/index.tsx:56` |
| Web/Mobileの差 | Webは `ctx=compass` と `recommendation_instance_id` を詳細へ渡す。Mobileは id だけ | `CompassRecommendationsSection.tsx:149`、`compass/index.tsx:428` |
| 方位の結果文脈 | Webは詳細で Compass 用の文脈を保持し、下流の close/save 等では ctx を null にする | `app/shrines/[id]/page.tsx:236-244` |
| 文化情報へのアクセス | 詳細の祭神・由緒から（Mobileは見どころなし） | — |
| 保存・遷移 | 詳細から可能 | — |

Compass の計算・順位は対象外であり、読んでいない。

### Journey 04 — Cultural Relationship Exploration

| 関係 | 状態 |
| --- | --- |
| 共通祭神 | 推定類似として算出可能（54社）。API・UIなし |
| 共通信仰 | 構造なし |
| 歴史的関係 | 由緒本文の自由記述のみ |
| 歴史人物 | 構造なし |
| 神社の起源 | `history_type=founding / official_origin` として本文あり（founding 23社、official_origin 7社） |
| 文化テーマ | 構造なし |
| 明示的な神社間関係 | 構造なし |

判定: 現状のデータからは、検証済みの関係に基づく「関連神社 → 詳細」は作れない。推定類似（共通祭神）は作れるが、歴史・宗教上の関係として提示してはならない。

### Journey 05 — Visit and Record

| 確認項目 | 結果 | 根拠 |
| --- | --- | --- |
| 参拝記録 | `Visit`（user/shrine FK、status added/removed のトグル、`note`、thread FK任意） | `models.py:1404-1424` |
| 御朱印 | `Goshuin`（user/shrine FK、`is_public`）、`GoshuinImage`。`/api/my/goshuins/` に list / create / destroy | `api/views/goshuin.py:60-123` |
| 所有と外部キー | いずれも user FK・shrine FK を持つ | — |
| 写真・メディア | `GoshuinImage.image`（`upload_to="goshuin/"`）。参拝写真のモデルは無い | `models.py:1602-1612` |
| メモ・振り返り | `Visit.note`、`ShrineReflection.answer` | — |
| 詳細へ戻る導線 | Mobileの履歴・Journey画面は `/shrines/<id>` へ遷移 | `apps/mobile/app/recently-viewed/index.tsx:60` ほか |

**確認済みの逸脱**: Mobileの神社詳細は画面にフォーカスするたび端末内カウンタ `sanpai:visits` を1増やし（`app/shrines/[id].tsx:382-387` → `lib/storage.ts:40-45`）、My Pageはその値を「参拝回数 / 記録された参拝」として表示する（`app/(tabs)/mypage/index.tsx:269-279,348-354`）。詳細閲覧を参拝として数えており、Journey 05の「詳細閲覧を確認済み参拝として扱わない」に反する。Mobileの御朱印画面は端末内の `stamps` だけを読み書きし（`app/goshuin/index.tsx:5`、`app/goshuin/upload.tsx:6`）、神社とも Backend の `Goshuin` とも紐付かない。

Webの参拝記録は詳細の「参拝しました」ボタンで `POST /api/shrines/<id>/visit/`（BFF経由）を呼ぶ明示操作であり、閲覧と区別されている（`ShrineDetailArticle.tsx:905-932`、`apps/web/src/app/api/shrines/[id]/visit/route.ts`）。

### Journey 06 — Return and Continue

| 確認項目 | Web | Mobile |
| --- | --- | --- |
| 履歴取得 | 相談スレッド一覧（`/mypage`、`/mypage/history`） | 相談履歴、Journey（`/api/journeys/timeline/`）、参拝履歴（`/api/visits/`）、最近見た神社（端末内） |
| 保存の永続化 | `Favorite`（Backend） | 同左 |
| 文化コンテンツの永続化 | なし | なし |
| 参拝履歴 | 画面なし | あり |
| ユーザーが制御できる相談履歴 | 閲覧のみ。スレッド削除APIは無い（`ConciergeThreadDetailView` は GET のみ） | 同左。退会（`DELETE /api/users/me/`）は可能 |
| 以前の文脈の復元 | 相談スレッドから推薦神社へ（`ctx=concierge&tid`） | 相談履歴詳細から `/shrines/[id]` へ |

相談データの自動再利用: 神社詳細が前回の相談を参照するのは `ctx=concierge&tid` が付いた場合だけ（`page.tsx:374-412`）。直接アクセスでは相談文脈を読まない（`:502` 付近のコメント）。

---

## 8. Web and Mobile UI Audit

### 8.1 Home

| 項目 | Web | Mobile |
| --- | --- | --- |
| Concierge入口 | ヒーローの相談入力（`HomeHero.tsx:35`） | 相談入力→`/consultation`（`(tabs)/index.tsx:66-69`）、タブ「相談」 |
| Compass入口 | カード「今月から探す」（`HomeActionGrid.tsx:47`） | `(tabs)/index.tsx:56` |
| 神社検索 | 「神社一覧」`/shrines`、「地図から探す」`/map` | `/search`（`(tabs)/index.tsx:50`） |
| 文化コンテンツ入口 | なし | なし |
| 保存コンテンツ入口 | なし（ヘッダーのアカウント導線から My Page） | タブ「記録」「マイページ」 |
| 再開・履歴 | なし | 「記録」タブ（Journey / お気に入り / 御朱印） |
| 情報の階層 | ブランド → 見出し → 相談入力 → 補助導線グリッド（`HomeMainClient.tsx`） | 相談CTA中心 |
| 空・読込・エラー状態 | Suspense の「読み込み中…」（`app/page.tsx`） | 未確認 |

`HomeGoshuinFeedSection` と `HomeRankingSection` は定義されているがどこからも描画されていない。`HomeActionGrid.tsx` 冒頭のコメントに、4枚目のカードは母艦決定で「よく見られている」とし、参拝記録はHomeに置かない、とある（同 `:19-26`）。

文化探索をHomeに入れる場合、既存の `HomeActionCard` / `HomeActionGrid` の枠組みは再利用できる。ただし遷移先（文化知識を神社横断で見せる画面またはAPI）が無い。

### 8.2 Concierge

相談入力・推薦出力・推薦理由・詳細遷移・文脈保持・任意の保存は既存で成立（§7 Journey 01）。推薦の挙動は変更しない。

### 8.3 Compass

| 項目 | Web | Mobile |
| --- | --- | --- |
| 入口 | `/compass`、Homeカード | `/compass`、Home |
| 結果の表示 | `CompassRecommendationsSection`、`WeeklyFeaturedShrinesSection` | `compass/index.tsx` |
| 詳細遷移 | `ctx=compass` 付き | id のみ |
| 文化情報 | 詳細側に委ねる | 同左 |

### 8.4 Shrine Detail — 共有ハブ

**共有実装の有無**: Backendは `ShrineViewSet.retrieve` 一本（`api/urls.py:108,123-124`）。Webの日本語詳細は `app/shrines/[id]/page.tsx` 一本で、`/shrines/hub/[id]` は数値なら `/shrines/<id>` へ、それ以外は resolve へリダイレクトするだけ（`app/shrines/hub/[id]/page.tsx`）。英語の限定公開ページ `app/en/shrines/[id]/page.tsx`（`EnShrineDetailClient`）は別実装である。Mobileは `app/shrines/[id].tsx` 一本。

| 機能 | Web | Mobile |
| --- | --- | --- |
| 名称・所在地 | あり | あり |
| 由緒・起源 | `ShrineFactSection` | `ShrineKnowledgeFactSection` |
| 祭神・信仰 | 祭神あり・信仰なし | 同左 |
| 神話・伝承 | `history_type=tradition` として由緒内 | 同左 |
| 文化的特徴 | 見どころ（`ShrineHighlightSection`） | なし |
| 出典・確認状況 | `CollapsibleSourceList` | ViewModelに保持。表示は未確認 |
| 入口ごとの推薦理由 | `ctx=concierge` で推薦理由、`ctx=compass` で Compass 文脈 | params で推薦理由 |
| 関連文化テーマ | なし | なし |
| 関連神社 | なし | なし |
| 保存 | `ShrineSaveButton` | `toggleFavorite` / `createFavoriteByShrineId` |
| 地図・経路 | `gmapsDirUrl`、`GoogleMapRouteLink` | `trackShrineRouteOpen` |
| 参拝・御朱印記録 | 参拝ボタン、御朱印登録リンク（`/goshuin/new?…`、`page.tsx:321`） | 参拝ボタン。御朱印は神社と無関係の端末内画面 |

**入口ごとの文脈**: Webの `normalizeCtx` は `map` / `concierge` / `compass` だけを受け付ける（`page.tsx:64-66`）。文化探索・直接検索・保存した神社・参拝履歴からの入口は区別されず、すべて `ctx=null` になる。既存の ctx の仕組みを広げれば、詳細を複製せずに入口別の表示や戻り先を出せる構造ではある（C）。

**個人文脈と共有事実の分離**: 推薦理由は本人のスレッドからのみ取得し、共有の詳細APIの応答には個人情報を含めない。ただし詳細APIの `is_favorite` は要求ユーザーごとの注釈（`annotate_is_favorite`）である。

**データ契約の不一致**: 詳細APIは `description` と `history_theme` を返さない。Mobileは `api.deities` / `api.histories` を独自の型で読み直している（`app/shrines/[id].tsx:136-182`）。同じAPIを各クライアントがそれぞれ型定義している。

### 8.5 Cultural Discovery

| 方式 | 実現性 | 根拠 |
| --- | --- | --- |
| Homeに文化コンテンツを埋め込む | UI枠は再利用可能。神社横断の文化データとAPIが無い | §8.1、§6.2 |
| 神社詳細に文化テーマを埋め込む | 祭神・由緒・見どころは表示済み。テーマ分類が無い | §5.3 |
| 既存検索を拡張する | `search_fields` に祭神・由緒が無い。拡張はAPI変更になる | `api/views/shrine.py:276` |
| Discovery専用画面 | 既存ルートなし。新規実装 | — |
| 再利用できる文化詳細部品 | `ShrineFactSection`、`ShrineHighlightSection`、`ShrineDeepDivePrompt` は神社単位の部品であり、テーマ単位の詳細部品は無い | — |

**提案UIグループと既存分類の対応**（既存分類は変更しない）

| UIグループ | 対応しうる既存要素 | 対応度 | 衝突 |
| --- | --- | --- | --- |
| 神話・祭神 | `ShrineDeity`、`history_type=tradition` | 部分 | 神話という分類は無い |
| 歴史・人物 | `history_type=founding / historical_event / official_origin`、`Highlight.historical_site` | 部分 | 人物のエンティティは無い |
| 信仰・風習 | なし | なし | `history_theme` を流用すると相談分類と衝突 |
| 自然・建築 | `Highlight.nature / architecture` | 構造は一致 | データ2社 |
| 季節・祭事 | `Highlight.ritual_festival` | 部分 | 季節・日付属性なし |
| 参拝文化 | `docs/knowledge/action-guide.md` の文書のみ | なし | 作法・御朱印の一般知識モデルは無い |

### 8.6 My Page / Personal Archive

| 項目 | Web | Mobile |
| --- | --- | --- |
| 保存した神社 | あり（`FavoritesSection`、`/favorites`） | あり |
| 御朱印 | My Pageに無い。`MyGoshuinList` / `MyPageScreen` は未マウント | 端末内のみ |
| 参拝記録 | 無い | あり（`/visit-history`）。ただし件数表示は閲覧回数（§7 Journey 05） |
| 写真 | 御朱印画像のみ（Web登録） | 端末内の画像 |
| 振り返り | 一覧無し | Journey内 |
| 保存した文化 | 無い | 無い |
| 相談履歴 | あり（`RecentConsultationsSection`、`/mypage/history`） | あり |
| 削除・プライバシー | 御朱印削除API、お気に入り解除、参拝のトグル。相談スレッド・振り返りの削除APIは無い | 同左＋退会 |
| 関連神社・文化への戻り | 神社詳細へ | 神社詳細へ |

**実記録と分析イベントの区別**: 実記録は `Favorite` / `Visit` / `ShrineReflection` / `Goshuin` / `ConciergeThread`。`ShrineInteractionLog`（detail_view / route_open / shrine_card_click）と PostHog イベントは行動ログであり、My Pageの記録として扱っていない（Web）。Mobileの「最近見た神社」は端末内の閲覧履歴であり、記録ではなく閲覧の利便機能である。受動的な行動データから利用者像を作る提案はしない。

---

## 9. UX-01 through UX-10 Acceptance Matrix

検証方法はすべて静的コード読解。ランタイム検証は未実施。PASSは「静的にはそう読める」の意味であり、実行確認ではない。

### Table B — UX Acceptance Matrix

| UX ID | Web Status | Mobile Status | Evidence | Gap | Verification Method |
| --- | --- | --- | --- | --- | --- |
| UX-01 相談なしで文化知識に触れられる | PARTIAL | PARTIAL | 詳細の祭神・由緒・見どころ・Deep Dive は相談を要求しない（`ShrineDetailArticle.tsx:831-869`、`deep_dive.py:76` AllowAny）。Mobileは祭神・由緒のみ | 文化知識への入口が無い（G-08）。Mobileは見どころ・Deep Dive未対応（G-06b, G-07b） | 静的 |
| UX-02 参拝なしで文化探索を完了できる | PARTIAL | PARTIAL | 参拝を前提にする分岐は見当たらない | 完了させる探索体験自体が未整備（G-09〜G-14） | 静的 |
| UX-03 神社カードが同一IDで共有詳細へ | PASS（静的） | PASS（静的） | Web: 全カードが `buildShrineHref(id)`。place_id のみのお気に入りは `/shrines/resolve`（`FavoriteShrineCard.tsx:41`）。Mobile: 全遷移が `/shrines/[id]` | 英語版詳細は別実装（限定公開） | 静的 |
| UX-04 検証済みの関係がある時に関連文化・関連神社へつながる | FAIL | FAIL | 関連文化・関連神社の表示が無い | G-10, G-12, G-13 | 静的 |
| UX-05 My Pageから保存体験を再開できる | PARTIAL | PARTIAL | Web: お気に入り・相談履歴のみ。Mobile: お気に入り・参拝履歴・Journey・相談履歴 | Web: 参拝・振り返り・御朱印（G-16）。Mobile: 件数誤表示・御朱印ローカル（G-17, G-18）。両方: 保存した文化（G-19） | 静的 |
| UX-06 欠けた情報を捏造・断定しない | PARTIAL | PARTIAL | 詳細APIは Evidence Gate を通ったものだけ返し旧フィールドへフォールバックしない（`serializers/shrine.py:305-316`）。Deep Dive は LLM 失敗時に固定文へ縮退（`deep_dive_answer.py:148-170`） | Web: Meaning生成文の「生成」表示の有無は未確認。Mobile: 閲覧回数を「記録された参拝」と表示（G-17） | 静的 |
| UX-07 相談データを利用者の管理なしに再利用しない | PARTIAL | PARTIAL | スレッドは本人のみ取得（`concierge.py:119-126`）。詳細は `ctx=concierge&tid` の時だけ相談文脈を読む | 相談スレッド削除手段が無い（G-20）。Mobileは推薦理由を遷移パラメータで運ぶ | 静的 |
| UX-08 文化探索の失敗が既存機能を壊さない | NOT APPLICABLE | NOT APPLICABLE | 文化探索が未実装 | 参考: My Pageは section 単位で失敗を隔離（`app/mypage/page.tsx` `loadSection`） | 静的 |
| UX-09 戻る操作で直前の閲覧文脈を保つ | PARTIAL | UNVERIFIED | Web: `buildShrineClose({ctx, tid})`（`page.tsx:248`）。Compassは下流で ctx を null にする | 文化探索・保存・参拝履歴の入口は ctx を持たない（G-15）。Mobileは Stack の挙動を実機確認していない | 静的 |
| UX-10 Web/Mobileで同等の中核価値 | PARTIAL | PARTIAL | §8の差分 | 見どころ・Deep Dive・記録・ナビゲーションの差（§20参照） | 静的 |

---

## 10. Navigation Option A/B Comparison

どちらも選択しない。比較のみを母艦へ返す。

前提となる現状:

- Webには常設のプライマリナビが無い。`app/layout.tsx` はロゴとアカウントボタンのみ（`:59-63`）。`components/navigation/HamburgerMenu.tsx` は定義されているがどこからも描画されていない
- Mobileは4タブ（ホーム / 相談 / 記録 / マイページ）（`app/(tabs)/_layout.tsx:78-85`）。Compassはタブではない

| 観点 | Option A（独立Discovery: Home / Concierge / Compass / Discovery / My Page） | Option B（統合: 既存ナビ維持、Home・詳細・検索から露出） |
| --- | --- | --- |
| 既存ルートとの整合 | Web: プライマリナビ自体の新設が必要。Mobile: 4タブ→5タブ（Compassもタブ化するなら構成変更）。`docs/product/mobile-bottom-navigation.md` の更新が要る | Web・Mobileとも既存ルートを維持。Homeカード・詳細セクション追加で済む |
| 部品の再利用 | 新画面が必要。神社単位の部品は流用可 | `HomeActionCard`、詳細の各セクションを流用 |
| ナビの複雑さ | 入口が増え、主導線の比重が分散 | 入口が埋もれる可能性 |
| Web/Mobile差 | Webはナビ新設、Mobileはタブ追加で、作業内容が非対称 | 両方とも既存の面に追加で、対称に近い |
| コード変更 | 中〜大（ナビ・新画面・状態） | 小〜中（入口と詳細セクション） |
| API変更 | 神社横断の文化問い合わせAPIが必要（両案共通） | 同左（両案共通） |
| 見つけやすさ | 高い | 中（配置次第） |
| アクセシビリティ | タブ数増加でタップ領域・ラベル短縮の検討要。iOSのVoiceOver確認は未完了（`docs/mobile/ios-ui-runtime-qa.md`） | 既存構造の範囲 |
| 保守コスト | 画面1つ分の恒常コスト | 既存画面の責務が増える |
| 回帰リスク | ナビ変更は全画面に影響 | 局所的 |

両案共通の前提: 文化テーマの分類（G-09）とデータ（G-11）、神社横断API（G-10）が無いと、どちらの案でも中身が成立しない。

---

## 11. API and Data Contract Audit

### 11.1 Journeyごとの経路

| Journey | UI → API Client → Endpoint → Serializer/View → Service → Model → Evidence |
| --- | --- |
| 01 | `ConciergeShrineCard` → `lib/api/concierge*.ts` → BFF `/api/concierge-threads/[id]` → `ConciergeThreadDetailView` → スナップショット → `ConciergeThread` / `ConciergeMessage` → `reason_facts` |
| 02 | （入口なし）→ 詳細: `getShrineDetailServer` → `/api/shrines/[id]/data` → `ShrineViewSet.retrieve` / `ShrineDetailSerializer` → `evidence_gate` → `ShrineDeity` / `ShrineHistory` / `ShrineHighlight` → `ShrineKnowledgeSource` |
| 03 | `CompassRecommendationsSection` → BFF `/api/compass/*` → `CompassRecommendationsView` → （対象外）→ 詳細は02と同じ |
| 04 | なし |
| 05 | `ShrineDetailArticle` → `lib/api/visits.ts` `addVisit` → BFF `/api/shrines/[id]/visit` → `VisitCreateView` → `Visit`。振り返り: `ShrineReflectionPrompt` → `/api/shrines/[id]/reflection` → `ShrineReflectionCreateView` → `ShrineReflection` |
| 06 | Web: `MyPageView` → `getFavoritesServer` / `getConciergeThreadsServer`。Mobile: `lib/journey.ts` → `/api/journeys/timeline/` → `JourneyTimelineView`（IsAuthenticated）→ `build_journey_timeline` |

### 11.2 主要エンドポイント

| Endpoint | 認証 | 認可 | 応答の要点 | ページング | テスト | 消費者 |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /api/shrines/<id>/` | 不要 | AllowAny（読み取り） | 詳細＋知識＋`is_favorite` | なし | `test_shrine_detail_knowledge_api.py`、`test_shrine_detail_deity_collectives_api.py` | Web・Mobile |
| `GET /api/shrines/` | 不要 | AllowAny | 一覧（知識なし） | DRF既定 | 有 | Web・Mobile |
| `GET /api/shrines/<id>/meaning/` | 不要（plan は backend 判定） | AllowAny | Meaning payload v2 | — | `test_shrine_meaning_endpoint.py` | Web |
| `POST /api/deep-dive/ask/` | 不要 | AllowAny、throttle `deep_dive` 8/min（`settings.py:324`） | answer / facts_used / sources_used / limitations | — | `test_deep_dive_ask_api.py` | Web |
| `POST /api/shrines/<id>/visit/` | 要 | 本人 | トグル | — | `test_visit_api.py` | Web・Mobile |
| `GET /api/visits/` | 要 | 本人 | 一覧 | あり | 同上 | Web（詳細内判定）・Mobile |
| `POST /api/shrines/<id>/reflection/`、`GET /api/reflections/` | 要 | 本人 | — | あり | `test_shrine_reflection_api.py` | Web（作成）・Mobile |
| `GET /api/journeys/timeline/` | 要 | 本人 | 相談・参拝・振り返りの時系列 | — | `test_journey_timeline_api.py` | Mobile |
| `/api/my/goshuins/` | 要（JWT） | 本人 | list / create / destroy | — | 有 | Web |
| `/api/favorites/` | 要 | 本人 | — | — | `test_favorites_api*.py` | Web・Mobile |

### 11.3 指摘

| 種別 | 内容 |
| --- | --- |
| 再利用できる | 詳細API、Deep Dive、visits / reflections / journeys / my/goshuins |
| 欠けているフィールド | 詳細APIに文化テーマ・関連神社のフィールドは無い |
| 欠けている関係問い合わせ | 「祭神 canonical_name / 見どころ category / history_type で神社を一覧する」API |
| 重複する契約 | 英語版詳細が別実装。Mobileが詳細APIの型を独自定義 |
| N+1 の可能性 | 詳細は retrieve 時のみ prefetch（`api/views/shrine.py:323-369`）。神社横断の文化一覧を作る場合、一覧側には知識の prefetch が無いため、一覧Serializerに知識を足すとN+1になりうる（推定） |
| 不要なAI呼び出し | 文化探索は確認済み知識の表示で足り、AIを要しない。Deep Dive は質問ごとにLLMを1回呼ぶ（有効時） |
| 外部API依存 | 文化探索に新しい外部API依存は不要。地図・経路は既存 |

---

## 12. Analytics Audit

### 12.1 実装と本番取り込みの状況

PostHog の「直近30日に取り込まれたイベント」一覧（2026-12-02T05:34Z）と、コード上のイベント名を突き合わせた。

| 測りたいもの | 既存イベント | 状態 |
| --- | --- | --- |
| 推薦→神社詳細 | `concierge_result_impression`、`shrine_card_click`、`shrine_detail_view`（`source=concierge_result`） | 既存・取り込みあり |
| 神社詳細→文化知識 | `shrine_highlights_view`、`shrine_highlight_link_click`（見どころのみ） | 見どころ分は既存。祭神・由緒の閲覧、Deep Dive の質問送信はイベントなし（Deep Dive は失敗時の `deep_dive_ask_failed` のみ） |
| 文化知識→関連神社 | なし | 欠落（機能が無い） |
| 文化テーマ保存 | なし | 欠落（機能が無い） |
| 神社の保存 | `favorite_click`（コード上あり） | 直近30日の取り込み一覧に無い |
| 利用者が記録した参拝 | `visit_done`（コード上あり）、Backend `Visit` | PostHog の取り込み一覧に無い。Backend `Visit` が実記録 |
| 体験をまたぐ遷移 | `shrine_detail_view.source`（`map` / `concierge_result` / `compass` / `shrine_detail`。`ShrineDetailViewTracker.tsx:34-35`） | プロパティ追加が必要（文化探索・保存・履歴の入口値が無い） |
| 保存体験の再開 | `consultation_history_*`、`thread_resume` | 相談履歴のみ |
| 7日・30日リテンション | `$identify`、`$pageview` は取り込みあり | 算出可能性あり。本監査では算出していない（UNVERIFIED） |
| Premium転換 | `upgrade_click`、`checkout_started`、`checkout_success`、`premium_active` | 既存・取り込みあり |

`reflection_saved` も直近30日の取り込み一覧に無い。一覧に無いことは「送信されていない」か「直近30日に使われていない」かを区別できない。

### 12.2 プライバシー境界

- Web の `track()` は文字列・数値・真偽値だけを送る（`apps/web/src/lib/analytics/track.ts` `serializeAnalyticsPayload`）
- Mobile の `lib/analytics.ts` は認証情報・決済識別子を送信禁止キーとして持つ（`:20`）
- 相談原文・正確な位置履歴・振り返り本文を新たにイベントへ入れる提案はしない。文化探索のイベントを足す場合も、神社ID・文化テーマのキー・入口の種別にとどめる前提

### 12.3 区分

| 区分 | 該当 |
| --- | --- |
| 既存 | 推薦・詳細・見どころ・経路・Premium の各イベント |
| 既存だが取り込み確認できない | `favorite_click`、`visit_done`、`reflection_saved` |
| プロパティ追加が必要 | `shrine_detail_view.source`（入口種別の拡張） |
| 欠落 | 祭神・由緒の閲覧、Deep Dive 送信、文化テーマ閲覧・保存、関連神社遷移 |
| 現状算出できない | 文化知識→関連神社の転換、文化テーマ保存率 |

KPIの基準値・目標値は作らない。

---

## 13. A–E Gap Classification

### Table C — Gap Inventory

| Gap ID | Requirement | A–E | Existing Reuse | Potential Change | Dependencies | Effort | Risk |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G-01 | J01 推薦→詳細（ID連続・推薦文脈） | A | `ctx=concierge&tid`、スレッド再取得 | なし | — | — | 低 |
| G-02 | 詳細からの保存 | A | `Favorite` | なし | — | — | 低 |
| G-03 | 詳細からの参拝・振り返り作成 | A | `Visit`、`ShrineReflection` | なし | — | — | 低 |
| G-04 | 詳細の祭神・由緒と出典 | A | `ShrineDetailSerializer`、`evidence_gate` | なし（Mobileの出典表示はランタイム確認が要る） | — | — | 低 |
| G-05 | Compass→詳細 | A | 既存遷移 | なし | — | — | 低 |
| G-06a | Web 見どころ表示 | A | `ShrineHighlightSection` | なし | データはG-11 | — | 低 |
| G-07a | Web Deep Dive | A | `ShrineDeepDivePrompt` | なし | — | — | 低 |
| G-06b | Mobile 見どころ表示 | B | 詳細APIは返している | Mobile詳細に表示を追加 | Mobile保留方針（MD-05） | 1〜3日 | 低 |
| G-07b | Mobile Deep Dive | B | `/api/deep-dive/ask/` | Mobileに入力・表示を追加 | MD-05 | 2〜4日 | 中（LLM利用増） |
| G-08 | Home の文化探索入口 | B | `HomeActionCard` | 入口の追加 | G-09〜G-11、MD-01 | 1〜2日/プラットフォーム（遷移先がある前提） | 低 |
| G-16 | Web My Page の参拝・振り返り・御朱印・時系列 | B | `/api/visits/`、`/api/reflections/`、`/api/journeys/timeline/`、`MyGoshuinList`（未マウント） | 表示追加 | — | 3〜6日 | 低〜中 |
| G-21 | Web の常設ナビ | B | 未使用の `HamburgerMenu` | ナビ構成 | MD-01 | 1〜3日 | 中（全画面） |
| G-10 | 神社横断の文化問い合わせ | C | `ShrineDeity.canonical_name`、`ShrineHighlight.category`、`ShrineHistory.history_type` | 一覧APIの絞り込み追加（API契約変更） | MD-02 | 3〜5日 | 中（N+1・契約） |
| G-12 | 関連神社（共通祭神） | C | `canonical_name`（54社で算出可） | 詳細APIか別APIで推定類似を返す | MD-03 | 2〜5日 | 中（誤認表示） |
| G-15 | 詳細の入口文脈（文化探索・保存・参拝履歴） | C | `normalizeCtx`、`buildShrineClose`、`ShrineDetailViewTracker` | ctx の値追加 | MD-01 | 1〜3日 | 低 |
| G-17 | Mobile 参拝回数が閲覧回数 | C | `/api/visits/`、`listVisits` | 件数の取得元変更 | MD-05、MD-07 | 0.5〜1日 | 低 |
| G-18 | Mobile 御朱印が端末内のみ | C | `/api/my/goshuins/`、`Goshuin` | Mobileから Backend 連携 | MD-05、MD-07、画像機能保留方針 | 3〜6日 | 中（既存端末データの扱い） |
| G-22 | 文化探索の計測 | C | `track()`、`shrine_detail_view.source` | イベント・プロパティ追加 | 機能実装後 | 1〜2日 | 低 |
| G-09 | 文化テーマの正式分類 | D | なし（`history_theme` 転用は不可） | 分類の新設 | MD-02 | 分類設計 3〜5日（コンテンツ別） | 中 |
| G-13 | 明示的な神社間関係 | D | 由緒本文 | モデル新設 | MD-03 | 5〜10日＋調査 | 高（史実の誤り） |
| G-14 | 信仰・歴史人物・神話・季節文化 | D | なし | モデル新設 | MD-02 | 10日以上＋調査 | 高 |
| G-19 | 保存した文化 | D | `Favorite` の設計（shrine / place_id のどちらか一方） | モデル新設 | MD-04、G-09 | 3〜6日 | 中 |
| G-20 | 相談履歴の削除（利用者の管理） | D | 退会API | 削除API・UI | MD-08 | 2〜4日 | 中（スナップショット参照） |
| G-11 | 文化テーマ・見どころのデータ被覆 | E | Highlight 12件 / 2社、Assignment 0 | コンテンツ整備 | MD-09 | 人手。社数に比例 | 中 |
| G-23 | リテンション・転換の算出 | E | `$identify`、Premium イベント | クエリ作成 | — | — | 低 |
| G-24 | 375 / 390 / 430px、VoiceOver 等のランタイム確認 | E | 既存記録（`docs/mobile/ios-ui-runtime-qa.md`、`web-mobile-experience-parity.md`） | 実画面確認 | 実行環境 | — | — |

件数は **A 7 / B 5 / C 6 / D 5 / E 3（計26）**。

工数は1人日単位のおおよその幅で、前提は「既存のテスト・CI規約に沿う」「コンテンツ作成を含まない」「母艦判断が済んでいる」。分類は優先順位を意味しない。

### 13.1 各項目の補足（確信度・運用コスト・影響層）

| Gap ID | 影響層 | 運用コスト | 確信度 |
| --- | --- | --- | --- |
| G-06b / G-07b | Mobile、（G-07bはAI） | G-07b は質問数に比例してLLM費用 | 高 |
| G-08 | Web、Mobile、Analytics | なし | 高（遷移先は未定） |
| G-16 | Web | なし | 高 |
| G-21 | Web、Design system | なし | 高 |
| G-10 | Backend、API、Tests | クエリ負荷 | 中 |
| G-12 | Backend、API、Web、Mobile | なし（表示文言の管理） | 中 |
| G-15 | Web、Analytics | なし | 高 |
| G-17 | Mobile | なし | 高 |
| G-18 | Mobile、Backend（既存API）、Infrastructure（画像保存） | 画像ストレージ | 高 |
| G-22 | Analytics | PostHog のイベント量 | 高 |
| G-09 | Database、Backend、Docs | 分類の維持 | 中 |
| G-13 / G-14 | Database、Backend、API、Web、Mobile | 史料調査と継続的な確認 | 中 |
| G-19 | Database、Backend、API、Web、Mobile、Privacy | 個人データ保持 | 中 |
| G-20 | Backend、API、Web、Mobile、Privacy | なし | 中（削除時のスナップショット参照の扱いが未調査） |
| G-11 | Content、Trust | 人手の継続整備 | 高 |

---

## 14. Impact and Cost Analysis

### 14.1 B〜E項目の影響範囲

| 層 | 影響するGap |
| --- | --- |
| Backend | G-10, G-12, G-13, G-14, G-19, G-20 |
| Database（スキーマ） | G-09, G-13, G-14, G-19 |
| API | G-10, G-12, G-19, G-20 |
| Web | G-08, G-12, G-15, G-16, G-21, G-22 |
| Mobile | G-06b, G-07b, G-08, G-12, G-17, G-18 |
| Recommendation / Compass | 影響なし（いずれも読むだけ） |
| Authentication | 影響なし（既存の BFF・JWT を使う） |
| Privacy | G-19, G-20, G-18 |
| Analytics | G-22, G-23 |
| Design system | G-21（ナビ）。新トークンは不要と推定 |
| Tests | 全C・D項目でテスト追加 |
| Deployment | C・D項目はBackend/Webのデプロイを伴う。Mobileはストア公開保留 |
| Infrastructure cost | G-18（画像保存）。その他は推定上ほぼ増えない |
| AI API | G-07b のみ増加。文化探索そのものは確認済み知識の表示で足り、AI生成を要しない |
| 外部地図API | 増加なし |
| 人手のコンテンツ整備 | G-11, G-13, G-14（最大のコスト要因） |

### 14.2 一回性と継続コスト

| 種別 | 内容 |
| --- | --- |
| 一回性の開発 | §13の工数幅 |
| 継続 | 見どころ・文化テーマ・関係データの調査と確認（社数×項目数に比例）、Deep Dive のLLM利用（質問数に比例）、御朱印画像の保存 |
| 金額 | 料金・利用量の根拠が無いため算出しない |

AI生成を避ける機会: 文化テーマの説明や関連神社を毎回AIで生成せず、確認済みの `ShrineDeity` / `ShrineHistory` / `ShrineHighlight` を表示に使えば、継続のAI費用は発生しない。Deep Dive は既に事実0件で短絡する（`deep_dive.py` docstring）。

---

## 15. Reusable Existing Assets

| 資産 | 場所 | 再利用先 |
| --- | --- | --- |
| 詳細API（Evidence Gate込み） | `backend/temples/api/views/shrine.py:271-383`、`serializers/shrine.py:304-387` | 共有ハブ、文化知識の表示 |
| Evidence Gate | `backend/temples/services/evidence_gate.py` | UX-06 |
| 推薦候補条件 | `concierge_chat_candidates.py:51` | 文化探索の対象範囲の候補 |
| Deep Dive | `deep_dive.py`、`deep_dive_answer.py` | 相談なしの深掘り |
| Journey Timeline | `journey_timeline.py:14`、`/api/journeys/timeline/` | Web My Page |
| 参拝・振り返り・御朱印API | `api/urls.py:129-131,103,136` | Web My Page、Mobile御朱印 |
| 詳細部品（Web） | `ShrineFactSection`、`ShrineHighlightSection`、`ShrineDeepDivePrompt`、`CollapsibleSourceList` | 文化知識の表示 |
| Home部品（Web） | `HomeActionCard`、`HomeActionGrid` | 入口追加 |
| 入口文脈 | `normalizeCtx`、`buildShrineClose`、`ShrineDetailViewTracker` | 入口ごとの表示・戻り・計測 |
| 未マウント部品（Web） | `MyGoshuinList`、`MyPageScreen`、`HamburgerMenu`、`HomeGoshuinFeedSection` | 再利用前に内容確認が要る |
| Mobile記録画面 | `visit-history`、`journey`、`consultation-history` | Webとの同等性の参照 |
| 分析基盤 | `track()`、PostHog provider | 文化探索の計測 |

---

## 16. Risks and Unverified Items

### 16.1 主要なアーキテクチャ上の食い違い（母艦へ返す）

| ID | 内容 | 根拠 |
| --- | --- | --- |
| C-1 | `architecture.md` は「KAMI MUSUBI は Concierge First を採用する。主導線は神社検索ではなく、相談テーマから…」とし、画面責務で Top を「相談開始」と定める。`kami-musubi-experience-design.md` は「神社ではなく『ユーザーの変化』を主役」とする。承認済み決定1・7（文化的好奇心も動機、相談を前提にしない）と文言上整合しない。決定2（Concierge維持）とは矛盾しない | `docs/core/architecture.md` 全体フロー節・画面責務節、`docs/product/kami-musubi-experience-design.md` 設計原則 |
| C-2 | ロードマップ・アーキテクチャは「Mobile（Expo / Android / iOS）は新規開発を保留」とする（2026-10-25）。v2のJourney 03（Web/Mobile parity）と UX-10 は Mobile を対象に含む | `docs/core/roadmap.md` 現行フェーズの運用方針、`docs/core/architecture.md` 現行運用スコープ |
| C-3 | 決定9（観光機能を拡張しない）と、承認済み・未着手の `ShrineNearbySpot`（境内外の歴史スポット）、見どころの `experience` 区分、インバウンド旅行パスの境界が文書上で整理されていない | `docs/core/architecture.md` ShrineNearbySpot節、`models_highlights.py` Category |
| C-4 | 既存実装の不一致（v2決定との衝突ではない）: Mobileは推薦理由本文を遷移パラメータで渡し、体験設計の「推薦理由全文をURLへ渡さない」と食い違う | `(tabs)/concierge/index.tsx:1008-1015` |

### 16.2 リスク

- 共通祭神を「関連」として表示すると、歴史的な関係があるように読まれる恐れがある
- `history_theme` を文化テーマに流用すると、推薦・分析・振り返りで同じ語の意味が二重になる
- Mobileの「参拝回数」の誤表示は、承認済みJourney 05の原則に反する状態で既に公開済みである（Mobileはストア公開保留中のため、利用者への露出範囲は未確認）
- 端末内御朱印を Backend へ移す場合、既存端末データの扱いが未定義

### 16.3 未検証

| 項目 | 理由 |
| --- | --- |
| 375 / 390 / 430px の表示、文字切れ、横はみ出し、タップ領域、コントラスト | Web/Mobileとも起動していない |
| Mobileの出典表示 | コンポーネントの描画を実行確認していない |
| Mobileの戻る挙動 | 実機確認なし |
| Deep Dive の本番LLM有効状態 | Render の環境変数を見ていない（Render Shellは無料プランのため前提にしない） |
| リテンション率 | PostHog でクエリを実行していない |
| Meaning生成文が生成文として区別表示されているか | 実画面未確認 |
| 文化探索の対象神社数 | 対象条件が未定義 |

---

## 17. Mother Ship Decision Register

### Table D — Mother Ship Decision Register

| Decision ID | Topic | Verified Facts | Available Options | Trade-offs | Status |
| --- | --- | --- | --- | --- | --- |
| MD-01 | ナビゲーション（Option A / B） | Webに常設ナビなし。Mobileは4タブ | A / B / 段階的 | §10 | PENDING |
| MD-02 | 文化テーマの分類 | 正式分類なし。`history_theme` は相談用。`Highlight.Category` は見どころ用 | 新しい分類を作る / 既存の `Highlight.Category`・`history_type`・祭神へUIグループを対応付けるだけにする / 文化テーマを持たない | 新設は整備コスト大。対応付けのみは「信仰・風習」「参拝文化」を埋められない | PENDING |
| MD-03 | 関連神社 | 明示的関係の構造なし。共通祭神は54社で算出可 | 推定類似（共通祭神）を明示して表示 / 明示的関係モデルを作ってから表示 / 表示しない | 推定類似は早いが誤認の恐れ。関係モデルは調査負担大 | PENDING |
| MD-04 | 保存した文化 | モデルなし | モデル新設 / 神社保存のみで当面運用 | スキーマ追加とプライバシー責務 | PENDING |
| MD-05 | Mobileの扱い | Mobile新規開発は保留（2026-10-25） | v2をWebのみで進める / Mobileの保留を部分解除 / 保留のまま差分を記録 | UX-10の判定基準に直結 | PENDING |
| MD-06 | 正本文書の整合 | §16 C-1 | `architecture.md` と体験設計を改訂 / 現状維持でv2文書を別に追加 | 改訂しないと正本間で原則が並立 | PENDING |
| MD-07 | Mobile記録の誤表示・端末内御朱印 | §7 Journey 05 | 件数の取得元を Backend に直す / 表示を外す / 保留 | 保留中Mobileへの変更になる | PENDING |
| MD-08 | 相談履歴の削除 | 削除APIなし。退会は可 | スレッド削除を追加 / 退会のみ | スナップショット・Visit・Reflection の thread FK（SET_NULL）への影響確認が要る | PENDING |
| MD-09 | 文化データの整備計画 | 見どころ2社、テーマ0社 | 整備する社数・項目の範囲を決める | 人手コストが最大要因 | PENDING |
| MD-10 | 文化探索の計測 | 入口種別・祭神閲覧・Deep Dive 送信のイベントなし | 追加する / 機能確定後に検討 | イベント契約文書の更新が要る | PENDING |
| MD-11 | 観光機能との境界 | §16 C-3 | 境界を文書化 / 現状維持 | 決定9の適用範囲 | PENDING |

推奨案は示さない。

---

## 18. Documentation Update Proposals

以下は提案であり、本PRでは適用していない。適用は母艦承認後。

| 文書 | 提案内容 |
| --- | --- |
| `docs/core/architecture.md` | 「全体フロー」「画面責務」に文化探索の入口を併記し、Concierge First の位置づけを決定1・2・7と整合する表現にする（MD-06） |
| `docs/product/kami-musubi-experience-design.md` | Experience Flow に文化的好奇心からの流れを追加。設計原則「神社ではなくユーザーの変化を主役」の適用範囲を明記 |
| `docs/core/roadmap.md` | v2の位置づけ（どのフェーズに入るか）と Mobile保留方針との関係（MD-05） |
| `docs/product/explore-integration-design.md` | 文化探索を Explore に含めるかの整理（MD-01） |
| `docs/product/mobile-bottom-navigation.md` | Option A を採る場合のタブ構成 |
| `docs/analytics/` | 文化探索イベントの契約文書（MD-10） |
| `README.md` | 変更不要（体験設計の詳細を持たない） |

---

## 19. Verification Results

| 手順 | 結果 |
| --- | --- |
| 変更ファイルが本書のみであること | 確認（`git status --short`、`git diff --stat origin/develop`） |
| アプリコード・マイグレーション・依存・本番設定の変更なし | 確認（差分は `docs/audit/` の1ファイルのみ） |
| markdownlint（リポジトリの `markdownlint-cli` 0.47.0、`.markdownlint.json`） | 実行。結果はPR本文に記載 |
| 本番DBへの書き込み | なし（集計 SELECT 3回のみ） |
| PostHog への書き込み | なし（project 読み取り、イベント一覧読み取りのみ） |
| Backend / Web / Mobile のテスト | 実行していない（文書のみの変更のため） |
| ランタイム確認（375 / 390 / 430px） | 実行していない（§16.3） |

**監査の完了度**: 指示書の静的監査項目（§4〜§15）は本書で全て扱った。ランタイム検証は0%。

**リリース準備度**: UNVERIFIED（検証済みの根拠から算出できない）。

---

## 20. STOP Statement

本監査は報告書と文書のみのPRの作成で停止する。実装、MVP範囲の選定、ナビゲーション案の選択、製品アーキテクチャの変更は行わない。後続の実装は母艦の明示的な承認を待つ。

### 参考: Web / Mobile の主な差分

| 項目 | Web | Mobile |
| --- | --- | --- |
| 見どころ | 表示 | なし |
| Deep Dive | あり | なし |
| Meaning | あり | なし |
| Compass文脈の受け渡し | あり | なし |
| 常設ナビ | なし | 4タブ |
| 参拝履歴・Journey | なし | あり |
| 参拝回数 | なし | 閲覧回数を表示（誤り） |
| 御朱印 | Backend（My Pageに未表示） | 端末内のみ |
| 最近見た神社 | なし | 端末内 |
