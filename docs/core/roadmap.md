> **Status: Active**
>
> 本ドキュメントは、KAMI MUSUBIの開発フェーズ、実装順序、各フェーズのゴールおよび完了条件を管理する現行ロードマップである。
>
> 個別タスク、実装履歴およびPR単位の進捗は、GitHub Issue、Pull Requestおよび関連文書を正本とする。


# KAMI MUSUBI 開発ロードマップ

## 目的

本ドキュメントは、KAMI MUSUBIの現在地、今後の開発順序、各フェーズの完了条件を定義する。

個別タスク、実装履歴、API契約、テスト項目は本書へ記載せず、GitHub Issue、Pull Request、各正本ドキュメントへ分離する。

---

## 現行フェーズの運用方針（2026-10-25）

現在の開発対象は **Web MVPの継続利用検証** とし、①AIコンシェルジュ、②神社情報・推薦品質、③Web地図・経路案内、④ユーザー獲得・行動分析に集中する。Recommendation品質・Shrine Data Qualityはこの範囲で継続し、Release Readinessでは既存機能のセキュリティと安定性を確認する。

Mobile（Expo / Android / iOS）・実機QA・ストア公開、御朱印画像登録等の画像機能拡張、課金機能拡張は新規開発を保留する。過去の実装済み事実は維持するが、現在の作業順には含めない。**保留はAPI停止を意味しない**ため、公開済みの画像・Mobile関連の入口も安全性確認の対象に残す。再開条件は母艦判断とし、ユーザー数の閾値は未確定とする。

2026-10-25のWebセキュリティ監査（`docs/audit/web-production-security-effectiveness-audit-2026-10-25.md`、PR #3349）で新たなCritical/High所見が報告されている。過去のSecurity Foundation対策完了は**当時の対象範囲**に限る。現行の公開安全性や今回の所見の修正完了を示すものではない。修正・本番検証・マージ判断は独立PRと母艦判断で扱う。

2026-11-24の個別承認により、ホームの実画面承認後、iOS全画面のプレゼンテーション層へIndigo & Goldを展開する。Web/Android・API・認証・推薦・課金・ルーティングは対象外。色定義は既存theme.tsへ集約し、platformTheme.tsがiOSでのみ選択する。構成と検証範囲は `apps/mobile/README.md` を参照。Mobileの機能追加・ストア公開の保留方針を解除するものではない。

2026-11-25のXCTest操作・アクセシビリティ確認とiOS限定の入力・モーダル修正は[検証記録](../mobile/ios-ui-runtime-qa.md)にまとめる。実機VoiceOverと全データ状態の確認は未完了。

---

## 現在地

KAMI MUSUBIは、Concierge Firstを起点として、推薦、神社詳細、経路確認、参拝、振り返りまでを接続する主要基盤を実装済みである。

現在は、完成した基盤を利用しながら、Recommendation品質、神社データ品質、Premium価値および継続利用を検証・改善する段階にある。

```text
相談
↓
推薦
↓
神社理解
↓
経路確認
↓
参拝
↓
振り返り
↓
継続利用
```

### 基盤実装済み

以下の主要基盤は実装済みである。

- Concierge First
- 相談テーマを主入力とする導線
- Explore List / Map基盤（Web: MapLibre GL JS、Mobile: Native地図）
- 神社詳細画面
- Recommendation Reason（V4構造化表示、Backend契約・Web・Mobile実装済み）
- Shrine Knowledge Model Foundation（ShrineDeity / ShrineHistory / ShrineKnowledgeSource）
- Evidence Gate Foundation（Fact単位の利用可否判定・confidence表現制御・disputed表示、Web/Mobile UI接続済み）
- Concierge相談履歴（Web / Mobile一覧・詳細画面、Analytics計測）
- Action Suggestion
- Recommendation Snapshot
- Favorite / Visit / Reflectionモデル
- Visitと推薦Threadの接続
- Reflection保存
- Journey Timeline
- Behavior Funnelの基礎
- Score v3 shadow observation
- Shrine Submissionの受付・審査基盤
- Next.js BFF / JWT認証基盤
- Web / MobileのPremium導線
- Billing状態取得基盤
- Web / MobileのAnalytics送信基盤
- Runtime Security Baseline（従来の監査対象での対策実績。2026-10-25の新規所見は未解決。正本は`docs/core/runtime-security-baseline.md`）

### 基盤実装済み・検証継続

以下は基盤実装済みであるが、本番データおよび継続利用による検証を続ける。

- Premium価値の理解度
- Premium導線表示率
- Premium導線クリック率
- 課金転換率
- 継続率
- Visit登録率
- Reflection保存率
- Journey Timeline再閲覧率
- Recommendationから詳細・経路・参拝への遷移率
- Recommendation Scoreと行動結果の関係
- Web / Mobile間の主要体験差

### 実装進行中・完了判定待ち

以下は実装が進行しているが、完了範囲または完了判定に母艦判断を要する。

- Shrine Knowledge Model Foundationの100%完了判定（Real Data Pilotは明治神宮・品川神社の2社で実施済みだが、3〜5社規模のPilot本体、105件Rolloutは未着手）
- Recommendation Readiness（Governance Capability観測・Coverage集計・Admin表示）は未着手。Fact単位の利用可否判定（Evidence Gate）とRuntime candidate boundary（Shared Recommendation Eligibility）は実装済みであり、いずれもGovernance観測とは別責務として混同しない
- Mobile Search / MapおよびWeb Map（MapLibre GL JS）は実装が進行しているが、roadmap上のPhase 8（Mobile展開）はPhase 7（Release Readiness）完了後に位置づけられており、実装順序と本書記載の順序が一致していない

### 現在の主フェーズ

現在の主フェーズはWeb MVPの安全性・推薦品質・神社データ品質・利用継続の検証である。

特に以下を優先する。

- Recommendation ReadinessのGovernance観測整備（Coverage集計・Capability観測・Admin表示は未着手。Fact単位のEvidence GateとShared Recommendation Eligibilityは実装済み）
- Coverageの定義統一
- Fact / Meaning / Runtime / Governanceの責務分離（Evidence Gateの実装によりFact usability判定は分離済み）
- 神社固有情報を利用したRecommendation Reason（Reason V4として実装済み、継続改善）
- Action / Reflectionとの一貫性
- 神社データの出典・検証・利用可能性（Shrine Knowledge Model FoundationとEvidence Gateとして実装済み、Pilot拡大は未着手）
- Governance Coverage / Capability観測とAdmin / Rollout判断の接続

PremiumおよびAnalyticsは独立した一時的フェーズとして終了させず、Recommendation品質、継続利用および収益性を確認する横断的な検証基盤として運用する。

---

## 開発原則

優先順位は以下とする。

1. 既存機能を壊さない
2. 仕様と実装を一致させる
3. ユーザー行動を計測できる状態にする
4. 継続利用につながる体験を完成させる
5. 課金機能を接続する
6. 拡張機能を追加する

以下は主役にしない。

- 地図機能単体
- 占術・方位単体
- 人気順だけの推薦
- 長い説明文だけの体験
- データ根拠のないAI解釈

---

## Phase 1: Visit Flow統合

### ゴール

推薦された神社を見て終わる状態から、実際の参拝行動へ接続する。

### 対象

- 神社詳細から経路確認への導線
- 保存状態の表示
- 参拝済み登録
- Visitと推薦Threadの接続
- Journey Timelineへの反映
- route_open / visitの計測

### 完了条件

```text
Recommendation
↓
Detail
↓
Route
↓
Visit
```

の一連の操作が、同じ神社・同じ推薦文脈として追跡できる。

---

## Phase 2: Reflection Timeline

### ゴール

参拝後の体験を保存し、ユーザーが過去の相談・参拝・変化を振り返れる状態にする。

### 対象

- Reflection Prompt
- 回答保存
- mood_before / mood_after
- Visitとの関連付け
- Journey Timeline表示
- 過去の相談・推薦・参拝・振り返りの接続

### 完了条件

ユーザーが以下を時系列で確認できる。

```text
相談内容
↓
推薦された神社
↓
参拝行動
↓
振り返り
```

Reflectionは診断や正解提示ではなく、ユーザー自身の言語化を支援する。

---

## Phase 3: Premium導線

### ゴール

無料体験を壊さず、継続利用と記録価値を中心にPremium体験を成立させる。

### Premiumの中心価値

- より深いパーソナル理由
- 相談履歴の継続分析
- Visit / Reflection履歴の拡張
- 保存件数や記録機能の拡張
- 過去との比較
- 継続的な振り返り支援

### Premiumの中心にしないもの

- 地図表示
- 神社検索
- 基本的な経路案内
- 占術結果だけの表示
- 単純な検索件数増加

### 完了条件

無料ユーザーが基本体験を完了でき、Premiumユーザーには継続利用による追加価値が明確に提供される。

---

## Phase 4: Analytics整備

### ゴール

推薦品質と収益導線を、印象ではなく行動データで改善できる状態にする。

### 主要ファネル

```text
consultation_started
↓
recommendation_viewed
↓
detail_view
↓
save
↓
route_open
↓
visit
↓
reflection_saved
```

### 主要指標

- 相談完了率
- 推薦から詳細への遷移率
- 保存率
- 経路確認率
- 参拝登録率
- Reflection保存率
- 再訪率
- Premium導線表示率
- Premium導線クリック率
- 課金転換率
- 継続率

### 完了条件

各ファネルの件数・CVR・離脱点を確認でき、改善施策の前後比較ができる。

---

## Phase 5: Recommendation品質改善

### ゴール

相談内容と神社固有情報の接続を強化し、どの神社にも当てはまる推薦文を減らす。

### 対象

- Fact / Meaning / Consultation / Recommendationの責務分離
- Recommendation Readiness
- Coverage
- deity / shrine_historyの整備
- culture_translationの運用
- Recommendation Reasonの固有性
- Action / Reflectionとの一貫性

### Score v3

Score v3はshadow modeで観測を続ける。shadow modeは`SCORE_V3_MODE`のdefaultであり、この状態ではRankingの並び順にScore v3を使用しない（`resolve_score_sort_key()`）。

したがってCurrent Score Authorityは`docs/analytics/recommendation-score-v2-current-design.md` + 現行Backend実装 + 関連テストのままである（`docs/audit/rule-conflict-resolution.md` Decision B）。`docs/analytics/recommendation-score-v3-design.md`はReference / Future Designであり、shadow観測が存在することはv3をCurrent Score正本に昇格させるものではない。

active化は、推薦ログと行動ファネルの実測を確認した後に検討する。

### 完了条件

- 推薦理由に神社固有情報が含まれる
- FactとMeaningが混在しない
- Actionが推薦理由と矛盾しない
- Reflectionが相談・推薦・参拝に接続する
- Knowledge整備が不足している神社をGovernance観測で識別できる

### 現在の状況

Recommendation Reasonの固有性（V4構造化表示）、FactとMeaningの分離（Evidence Gate）、Runtime candidate boundary（Shared Recommendation Eligibility）は実装済み。Knowledge整備不足神社のGovernance観測（Coverage集計・Capability観測）は未着手。

---

## Phase 6: Shrine Data Quality

### ゴール

推薦品質を支える神社データを、継続的に追加・検証・更新できる状態にする。

### 対象

- Shrine Profile
- 祭神
- 由緒
- ご利益
- history_theme
- place_context
- Trust provenance
- Coverage
- Recommendation Readiness
- Shrine Submission Review

### 完了条件

神社データについて以下を判別できる。

- 登録済みか
- 値が入力済みか
- 出典確認済みか
- 推薦に利用可能か

### 現在の状況

祭神・由緒のModel Foundation（`ShrineDeity` / `ShrineHistory` / `ShrineKnowledgeSource`）と、出典確認済みかを判別するEvidence Gate（Fact単位の利用可否・confidence表現・disputed表示）は実装済み。Real Data Pilotは明治神宮・品川神社の2社で実施済みだが、3〜5社規模のPilot本体および105件Rolloutは未着手。Foundationとして100%完了とみなせるかは`docs/knowledge/shrine-knowledge-contract.md`の完了条件（Pilot対象確定含む）に基づき母艦判断待ちとする。

位置情報については Gate C（参拝ナビ座標と神社中心座標を分離）を選択済み。PHASE_1の保存構造・状態表現・将来consumer routingは`docs/core/split-anchor-architecture.md`へ正本化され、Schema Foundationも実装済み。PHASE_2のsubject_type × point_method matrixおよびread-only調査・判定手順は正本化済みだが、Batch 01（春日大社・宇佐神宮・日光東照宮）の実調査は未実行。Canonical backfillおよびCompass等のruntime cutoverも未実施であり、それぞれ別のMother Ship指示を必要とする。

神社マスタの書き込みはstaff限定に統一した（MVP Shrine Admin-Only Access）。`/api/shrines/`の直接CRUDに加え、place_idからの取り込み（`/api/shrines/ingest/`）でも新規作成はstaffのみ、公開の`/api/places/resolve/`は神社マスタを作らない。一般ユーザーの追加はShrine Submissionの審査経路に限る。

続けて、認証なしの`POST /api/places/resolve/`（未登録Placeで Google Place Details 呼び出しと PlaceRef / ShrineCandidate 書き込みを伴う）に専用throttle `places-resolve`（10/min、POSTのみ）を追加した。GETとglobalの匿名制限は従来どおりで、`DISABLE_THROTTLE`でも緩めない。PlaceRef / ShrineCandidate の保持・掃除方針は未決定（別Gate）。

神社周辺の歴史スポット（ShrineNearbySpot）は、2026-11-24 に母艦が設計方針・API / UI契約を承認し、仕様を`docs/product/shrine-nearby-spot-spec.md`へ正本化した（PR-0）。モデル・公開判定・神社詳細API・Web UI・Mobile UI（PR-1〜PR-5）は未着手で、各PRの開始にそれぞれ母艦承認を必要とする。初期対象の乃木神社3件の本番公開は範囲外。

**Mobileの例外（2026-11-24 母艦判断）：** 現行のMobile新規開発保留は維持しつつ、ShrineNearbySpotに限ってWebと同じ公開・位置・出典・翻訳・同一神社性のルールを適用し、PR-5でMobile UIを実装することを例外的に対象へ戻す。Backendが公開判定の正本。PR-1（モデル）→PR-2（整合性・Gate）→PR-3（API）→PR-4（Web UI）→PR-5（Mobile UI）の段階実装を想定し、各PRの開始・マージ・本番反映は個別に母艦が判断する。Mobile全体の開発再開・ストア公開・Phase 8の順序変更は承認されていない。

---

## Phase 7: Release Readiness

### ゴール

Web版を一般ユーザーへ公開し、安全に運用できる状態にする。

### 対象

- 本番環境設定
- CI
- エラー監視
- Rate Limit
- 外部APIコスト制御
- 利用規約
- プライバシーポリシー
- 画像アップロード検証
- バックアップ
- Rollback手順
- 課金状態の監査

### 完了条件

- main / developのCIが安定している
- 本番環境で主要導線が動作する
- 課金事故を防止できる
- 障害時に切り戻せる
- 利用データを安全に扱える

---

## Phase 8: Mobile展開

### ゴール

Web版で検証済みの体験をモバイルへ展開する。

### 前提条件

- Web版の主要ファネルが完成している
- 継続利用の兆候が確認できる
- Premium価値が検証できている
- Web / Mobileでbackend正本を共有できる

### 方針

Mobile独自の推薦・意味判定ロジックは持たない。

以下はbackendを正本とする。

- Consultation Interpretation
- Meaning Translation
- Recommendation
- Action
- Reflection
- Billing State

---

## 現在の実装順序

### 主フェーズ

```text
Recommendation品質改善
↓
Shrine Data Quality
↓
Release Readiness
↓
Webユーザー獲得・継続利用検証
```

Mobile本番配布準備は保留。Phase 8の再開条件は母艦判断とする。

### 横断的な検証

以下は基盤実装済みとし、主フェーズと並行して継続的に検証・改善する。

- Visit Flow
- Reflection Timeline
- Premium導線
- Analytics
- Recommendationから参拝までの行動ファネル
- Premium転換率および継続率
- Web / Mobile間の主要体験差

Phase 1〜4は独立した新規実装フェーズとしては完了している。

ただし、各基盤の品質、利用率、CVRおよび継続価値の検証は完了扱いにせず、後続フェーズでも継続する。

### Cross-cutting: Security Foundation

従来のRuntime/CI/Supply Chain Security ReviewにおけるCritical/High所見への対応とSecurity Contractの正本化は実施済み（`docs/core/runtime-security-baseline.md`）。ただし、新たなWebセキュリティ監査（2026-10-25、PR #3349）でCritical/Highを含む未修正の所見が報告されている。現在の全Critical/Highが解消済みとはみなさず、修正状況は個別監査資料とPRを参照する。

### Cross-cutting: Data Growth Track

データ構築を、主フェーズと並行する独立した横断開発軸として扱う（2026-12-03 母艦承認、MD-16〜MD-23）。管理契約は Googleドライブ「KAMI MUSUBI — Data Governance Contract v1」（同期された写し：`docs/core/data-governance-contract.md`）。

主目標は、既存Gate（Recommendation Track：G7・G8、Catalog-only Track：C6・C7）に従って正式に本番登録された神社1,500社とする（MD-17）。推薦適格性、祭神・由緒、出典確認済みFact、特徴語、見どころの充足度は独立したKPIとして扱い、KPIのために既存の品質判定・公開判定を緩めない。

工程候補：Governance Foundation、Data Reconciliation、Knowledge Conversion、Batch Pipeline、Population Growth、Knowledge Enrichment、Experience Feedback。

Data Build Batch・Ready Handoff（最大5社）とOperating Group（目標10社、運用上のまとまり）の既存の決定は変えない。工程の優先順位と投入件数は本書では定めない。

### Phase順序に関する観察事項

Mobile Search / MapおよびWeb Mapの実装は、上記「主フェーズ」の順序（Release Readinessの後にMobile本番配布準備）に先行して既に進行している。この事実のみを記録し、正式なPhase順序の変更は行わない。順序を変更するかどうかは母艦判断（`MOTHER_SHIP_DECISION_REQUIRED`）とする。

---

## 文書管理ルール

本書には以下を記載しない。

- PR単位の細かなチェックリスト
- 完了済み実装の詳細履歴
- APIレスポンスの具体的なschema
- Migration番号
- テストケース一覧
- 一時的なブランチ名
- 調査用コマンド
- 一時的な外部API移行案

個別情報は以下へ分離する。

- タスク: GitHub Issue / Pull Request
- システム構造・横断契約: `docs/core/`
- 体験・機能設計: `docs/product/`
- 神社データ・意味・コピー原則: `docs/knowledge/`
- Analytics: `docs/analytics/`
- 監査: `docs/audit/`
- インフラ: `docs/infra/`
- 実装履歴: Git履歴 / Pull Request

本書は、フェーズ、順序、ゴール、完了条件が変わる場合のみ更新する。
