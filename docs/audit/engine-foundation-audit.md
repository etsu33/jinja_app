# Engine Foundation Audit — 九星気学・西洋占星術・神社知識の共通基盤と既存資産の横断監査

> **Status: DOCS_PR_SUBMITTED（監査工程のみ受理・PARTIAL VERIFICATION）**
>
> - 2026-12-08 の母艦レビューで、**監査工程の結果だけ**が受理された。計算規則の正しさ、設計案、新しい実装、本番の挙動は**承認されていない**。
> - 母艦判断：**MD-E01 = INCLUDE_PLAN_API（APPROVED）**、**MD-E03 = NO_UNSUPPORTED_COMPATIBILITY_EXPLANATION（APPROVED）**、F-05 は案 A を採用、F-01 の追加ログは実装しない、C-2（過去の compat 相談履歴）は HOLD。MD-E02・E04・E05・E06・E07 は PENDING。MD-N01・N07・N11 と既存の未決事項は変わらない（§0 母艦レビュー記録）。
> - 承認の状態：DOCS_PR_APPROVAL = GRANTED（本書を docs-only PR で保存）。ENGINE_IMPLEMENTATION_APPROVAL・P0_FIX_IMPLEMENTATION とも NOT_GRANTED。EFA-08 = PARTIAL。
> - 版の記録：v1.0（レビュー提出版）SHA-256 `8328aef8c45b2c53ee83b825360c3505da7d25be9d5b5b78f491dbf2fdee18e1`（67,244 bytes）。v1.1（保存準備版）SHA-256 `bd55dc1e19471d8b29dd09596a9b25ba2829d1d24c74549a392db75fbf98e96b`（74,338 bytes）。本書（リポジトリ版）は v1.1 に、2026-12-08 の2回目の母艦判断を判断欄（冒頭・§0・§17・§20）へ反映したもの。所見の本文（§1〜§16・§18・§19・§21）は v1.1 から変えていない。
> - 監査基準：`develop` = `origin/develop` = `909bb988b89a620cdbc2bf5686d0a14fe59cfebe`（PR #3584 マージ済み）。
> - 作成日：2026-12-08。担当：Claude Code（独立監査）。
> - 監査の工程で、コード・Schema・Seed・DB・Ranking・Scoring・Drive・判断台帳・正本文書は一切変更していない。この文書の追加（docs-only PR）だけが変更である。
> - 本書は九星気学・西洋占星術の計算や解釈が現実の結果を保証するとは主張しない。既存の `compass-product-contract.md` §2.1 の立場（「占術的な正しさを主張するものではない」）を引き継ぐ。

### 証拠区分

| 区分 | 意味 |
| --- | --- |
| VERIFIED | `909bb988b` のコードを読んで、または import／呼び出しを追跡して、またはローカル実行で確かめた |
| CITED | 既存の監査記録・Drive 文書の記載を引用（再測定していない） |
| PROPOSED | 本書の提案。採用されていない |
| HYPOTHESIS | 仮説。根拠が足りない |
| UNVERIFIED | 確かめられていない（本番挙動、動的 import、性能など） |
| BLOCKED | 正本の依存が欠けていて判断できない |

「証拠が無い（missing evidence）」と「無いことの証拠（evidence of absence）」は区別して書く。例：「静的 import が見つからない」は前者であり、動的 import の不在までは示さない。

**本番での利用状況・発生頻度は、本書のどの所見でも UNVERIFIED のままである**（本番DB・本番ログ・Render Shell は使っていない）。

---

## 0. 母艦レビュー記録（2026-12-08、2回）

| 項目 | 内容 | 状態 |
| --- | --- | --- |
| 監査工程の結果 | 受理 | ACCEPTED（PARTIAL VERIFICATION） |
| 計算規則の正当性・設計案・新規実装・本番挙動 | 承認しない | NOT APPROVED |
| MD-E01 | INCLUDE_PLAN_API：Concierge Plan API（`/api/concierge/plan/`）も、2026-11-25 の Concierge と Compass の役割分離の対象に含める。既存の正本と矛盾すれば STOP | **APPROVED（方針）**。実装は NOT_GRANTED |
| MD-E03 | NO_UNSUPPORTED_COMPATIBILITY_EXPLANATION：Concierge の神社詳細では、承認された推薦根拠が無い場合に、生年月日との相性を理由として生成しない。既存の説明契約は維持する | **APPROVED（方針）**。実装は NOT_GRANTED |
| MD-E02・E04・E05・E06・E07 | 変更なし | PENDING |
| MD-N01・N07・N11、既存の未決事項 | 変更なし | PENDING |
| P0 修正（F-01・F-05） | Codex への引き継ぎ準備のみ | P0_FIX_IMPLEMENTATION = NOT_GRANTED |
| F-05 の修正方針（2回目の判断） | 案 A を採用：`apps/web/src/app/shrines/[id]/page.tsx:428-451` の、`tid` なしで相性の説明を合成するブロックだけを止める方針。根拠の無い need 用の補い文まで止める案 B は採らない | **APPROVED（方針）**。実装は NOT_GRANTED |
| F-01 の追加ログ（2回目の判断） | 生年月日を外したことの件数ログは実装しない | **決定：実装しない** |
| C-2：過去の compat 相談履歴（2回目の判断） | PR #3464 より前に保存された thread の `mode=compat`（§21 S-8、HYPOTHESIS）を MD-E03 の対象に含めるか | **HOLD** |
| 文書の保存（2回目の判断） | 本書を `docs/audit/engine-foundation-audit.md` として docs-only PR で保存 | DOCS_PR_APPROVAL = GRANTED |
| 判断台帳への登録 | 本書は行わない（Drive・台帳の変更は禁止。登録は母艦の手順による） | 未登録 |

**MD-E01 と既存の正本の照合（矛盾なし・STOP しない）：**

- Drive「コンシェルジュとコンパスの役割の線引き」は、コンシェルジュで生年月日を推薦に使わないと定める。plan を対象外とする記述は無い → MD-E01 と整合。
- `docs/concierge/boundary.md` は plan の責務を「検索＋経路ヒント」とし、推薦理由の生成を MUST NOT とする。生年月日の扱いの定めは無く、生年月日を外すことはこの契約と矛盾しない（VERIFIED：文書を確認）。
- `docs/core/concierge-spec.md` §0.1〜0.3 には `birthdate` 入力と `compat` モードの記述が残っている。これは chat の入力仕様で、2026-11-25 の Drive 決定より古い記述である。CLAUDE.md の新旧の決まり（2026年11月以降の Drive が優先）により、矛盾ではなく**写しの更新漏れ**として扱う（既存の不整合。本書では直さない）。
- 参考（既存の不整合、範囲外）：`boundary.md` は plan が `recommendations` や理由を返すことを MUST NOT とするが、実装は返す（CITED：`docs/audit/shrine-recommendation-evidence-eligibility-audit-2026-11-01.md` P7、`recommendation-card-reason-path-audit.md`）。

---

## 1. エグゼクティブサマリー

1. **計算基盤の実体は小さい。** 九星気学（`domain/kyusei.py` 314行）、西洋占星術（`domain/astrology.py` 121行、太陽星座だけ）、十二支の五行（`domain/fortune.py` 64行）の3モジュールだけで、外部の暦・天文ライブラリは無い（VERIFIED）。節入り・立春は固定日の近似。出生時刻・出生地を使う計算は無い。
2. **本番の API 経路で実際に使われている個人計算は、Compass の九星（年盤・月盤）だけである。** `/api/compass/recommendations/` → `compass_runtime` → `kyusei.planned_visit_lucky_directions()`／`monthly_lucky_directions()`。Concierge の「今月の方角」もこの同じ runtime を再利用する（VERIFIED）。
3. **H-3 は解消方向で確定した。** `_score_profile_signal()`（+0.02）、`score_element`／`astro_bonus`、`_score_direction_signal()` は、**どの API の実行経路からも入力が届かない**（VERIFIED：コードの追跡）。Concierge は入口で外し、Compass orchestrator は `birthdate`・`profile_context` を共有ランキングへ渡さない。届くのは管理コマンド `export_recommendation_output_snapshot` とテストだけ。本番挙動は UNVERIFIED。
4. **新しい所見（PR #3584 に無い）：**
   - **F-01** `/api/concierge/plan/`（AllowAny）が、リクエスト本文の `birthdate` を**外さずに** `fortune_profile()` に渡し、五行のタグ一致で +1 して**並べ替える**（VERIFIED：コード）。2026-11-25 の決定（コンシェルジュで生年月日を推薦に使わない）と衝突し得る。Web の `/plan` は `birthdate` を送らず、内部リンクも見つからない。本番での利用は UNVERIFIED。
   - **F-04** 九星の本命星の計算が **Backend・Web・Mobile の3か所**にあり、Web・Mobile は**1月1日で年を切り替える**（Backend は2月4日）。Mobile のプロフィール画面は、端末で計算した九星・五行・**ライフパス数**・年の方位を表示する（VERIFIED：静的確認）。Backend が判断を持つ原則と食い違う。
   - **F-05** Web の神社詳細（`apps/web/src/app/shrines/[id]/page.tsx:428`）が、`ctx=concierge` で thread ID が無いとき、**「生年月日との相性」を主な理由とする説明を画面側で作る**（VERIFIED：コード。表示されるかは UNVERIFIED）。
   - **F-02** `concierge_input_contract.py` のコメント「コンパスも生年月日つきで呼ぶ」と、Drive「役割の線引き」の「相性の点数の処理はコンパスが使うためのもの」という記述は、**今のコードと一致しない**（Compass は渡していない）。
5. **再利用できる資産：** `kyusei.py` の年盤・月盤計算（Compass 契約が「唯一の計算源」として承認済み）、`compass_runtime`（状態判定）、`direction_reference._bearing`／`_direction_label`（方位角・8方位）、`compass_direction_filter`、`compass_distance_stage`、`concierge_input_contract`（入口の除去）、`shrine_meaning_access`（Premium の fail-closed）。
6. **教義・出典の正本は未整備：** 九星気学の出典ルール（MD-N01）は未承認。占星術は「Classical Evidence Matrix v1」が FROZEN RESEARCH BASELINE / NOT ADOPTED（採用 0/28）。CA-series（CA-W08〜W12）の正本は Drive・リポジトリとも**見つからなかった**。→ 教義に依存する判断はすべて BLOCKED。
7. **結論：** 実装承認は不要な段階。次は（a）F-01・F-05 の扱い、（b）利用者の五行・九星をどの計算に一本化するか、（c）死んだ相性経路の扱い、の母艦判断。教義の正しさは Task 05・06 に渡す。

---

## 2. Preflight 結果

| 項目 | 結果（2026-12-08） | 区分 |
| --- | --- | --- |
| CLAUDE.md・Data Governance Contract v1 §8 | 読んだ。§8 の手順（正本の確認→アクセス不可なら該当作業だけ止める）に従った | VERIFIED |
| `origin/develop` HEAD | `909bb988b89a620cdbc2bf5686d0a14fe59cfebe`（ローカル `develop` と一致。`git fetch` 済み） | VERIFIED |
| 現在のブランチ | `develop` | VERIFIED |
| 作業ツリー | 未追跡 `claude/` のみ（Group 01 の既存物。読まず、触れていない） | VERIFIED |
| stash | 29件。変更していない | VERIFIED |
| open PR | #3527（stripe 依存）、#3428（preflight 接続所有権）、#3358（公開御朱印 SSR）。いずれもエンジン領域と重ならない | VERIFIED |
| PR #3584 以降の変更 | `1233e6ee2..909bb988b` は監査文書1件の追加だけ。`backend`・`apps`・`packages` の差分は0 | VERIFIED |
| `docs/core/product-philosophy.md` | 読んだ（v2、MD-06/11/12 APPROVED） | VERIFIED |
| `docs/core/data-governance-contract.md` | 読んだ（MD-16〜23 APPROVED） | VERIFIED |
| Drive ルール目次・判断台帳 | 読んだ（下の §3） | VERIFIED |
| Group 01・Source Integrity r2 | 調べていない（指示どおり） | — |
| 本番DB・Render Shell・本番サービス | 使っていない | — |
| ローカルテスト | 既存テスト10ファイルを実行（§13）。DB はローカル `127.0.0.1` のテスト用 DB のみ | VERIFIED |

---

## 3. 正本の参照一覧（Authoritative reference inventory）

| 参照 | 場所・版 | 状態 | 本書での扱い |
| --- | --- | --- | --- |
| KAMI MUSUBI Project Instructions v2.1 | Drive で見つからない（チャットで提示された指示に従った） | UNVERIFIED（正本の場所） | 指示本文に従う |
| Common Execution Protocol | Drive で見つからない | UNVERIFIED（正本の場所） | Task 04 の指示本文 §3 に従う |
| Product Philosophy v2 | Drive `1rXkJmnU…`（2026-12-02）／写し `docs/core/product-philosophy.md` | 正本・確認済み | §5.1 生年月日はコンシェルジュの推薦順位に使わない、§5.4 共通情報と個人文脈の分離 |
| Data Governance Contract v1 | Drive `1EDuQo3m…`（2026-12-03）／写し `docs/core/data-governance-contract.md` | 正本・確認済み | §8 AI 共通参照ルール |
| ルール目次 | Drive スプレッドシート `1Om1otUh…`（最終更新 2026-12-06 23:00 UTC） | 正本・確認済み | エンジン・九星・占星術・CA-series の行は**無い** |
| 判断台帳 | 同ファイル「判断台帳」タブ | 正本・確認済み | MD-01〜05・07〜10・13〜15 PENDING。九星・占星術・エンジンの判断行は**無い** |
| コンシェルジュとコンパスの役割の線引き | Drive `1YNFhYzZ…`（2026-11-25 決定・11-26 追記） | 正本・確認済み（台帳では未採番の登録漏れとして有効） | Concierge＝相談×歴史・ご縁、Compass＝生年月日×方位、今月の方角は九星（年盤・月盤）、西洋四元素は使わない |
| Astrology Classical Evidence Matrix v1 ＋ handoff | Drive「占星術／参考文献」`1ECJ28pH…`・`1IXjhCdn…`（2026-12-07） | FROZEN RESEARCH BASELINE / NOT ADOPTED（採用 0/28、独立レビュー PENDING） | Task 05 の入力。本書では中身の当否を判断しない |
| 九星気学／参考文献フォルダ | Drive `1DtERMci…`（2026-12-06 作成） | コネクタから中身が見えない／子ファイルが見つからない | 九星の出典ルール＝**MISSING（MD-N01 PENDING）** |
| CA-series（CA-W08〜W12） | Drive・リポジトリを検索。**該当文書なし**（`docs/product/compass-meaning-contract.md` §4.1 の「Calculation Authority」は別概念） | MISSING | Task 05・08 の前提が未確認 |
| Compass Product Contract | `docs/product/compass-product-contract.md` | リポジトリの技術契約・有効 | `kyusei.py` が唯一の計算源、日盤は対象外、九星気学の表示は任意の補足のみ |
| Compass MVP Runtime Contract／Direction Response Contract／Direction Fail-safe | `docs/product/compass-mvp-runtime-contract.md`、`docs/core/direction-response-contract.md`、`docs/ops/direction-fail-safe.md` | 有効 | `annual_monthly_kyusei_v1` のみ受理、日盤・時盤の追加禁止 |
| Concierge Input Architecture | `docs/product/concierge-input-architecture.md` | 有効 | Level 3-A／3-C の区分、2本の生年月日優先順位は「Current Gap」 |
| Recommendation Signal Authority／Eligibility／Shrine Knowledge Contract | `docs/product/…`、`docs/knowledge/…` | 有効（目次：Drive 対応なし） | — |
| 既存監査 PR #3584 | `docs/audit/shrine-nine-star-five-elements-data-architecture-audit.md` | PARTIAL AUDIT（設計判断 BLOCKED） | §10 H-1〜H-5 を再利用 |

---

## 4. 既存エンジン資産の一覧（EFA-01）

区分：ACTIVE／LEGACY／EXPERIMENTAL／UNUSED／PARTIALLY_IMPLEMENTED／UNVERIFIED。「到達性」は API ルートからの静的追跡。パスは `backend/temples/` 起点（Web・Mobile は `apps/` 起点）。

| ID | パス・シンボル | 責務 | 入力 → 出力 | 直接の呼び手 | 下流 | 契約 | テスト | 到達性 | 区分 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A-01 | `domain/kyusei.py` `honmei_star`・`year_star`・`_ki_year`・`_star_num_from_year` | 本命星・年の星（2/4 固定境界） | 生年月日文字列・日付 → `KyuseiResult` | A-02〜A-04 | Compass | compass-product-contract | `test_kyusei_direction.py` | 間接に ACTIVE | ACTIVE |
| A-02 | `kyusei.annual_lucky_directions` | 年盤の吉方位（五黄・本命殺・歳破の除外＋比和・相生） | 生年月日・今日 → dict(`annual_kyusei_v1`) | A-04、`api_views_concierge.py:647`（死んだ経路、F-03） | — | 同上 | 同上 | Compass へは A-04 経由 | ACTIVE |
| A-03 | `kyusei.monthly_lucky_directions`・`_solar_month_index` | 月盤の吉方位（節入りは固定日表） | 生年月日・予定日 → dict(`monthly_kyusei_v1`) | A-04、A-05 | Compass Monthly Fallback | 同上 | 同上 | ACTIVE | ACTIVE |
| A-04 | `kyusei.planned_visit_lucky_directions` | 年盤∩月盤 | 生年月日・予定日 → dict(`annual_monthly_kyusei_v1`) | A-05、`api_views_concierge.py:645`（死んだ経路） | — | 同上 | 同上 | ACTIVE | ACTIVE |
| A-05 | `services/compass_runtime.build_compass_direction_runtime` | 状態判定（COMMON／FALLBACK／NO_COMMON／None） | 生年月日・target_date → dict／`NoCommonDirectionResult`／None | `api_views_compass.py:85`、`concierge_month_direction`、`api_views_compass_weekly` | Compass・今月の方角 | compass-mvp-runtime-contract | `test_compass_runtime.py` | ACTIVE | ACTIVE |
| A-06 | `kyusei.kyusei_signals`・`STAR_FLOW`（年の流れ・テーマ文） | 本命星と年の説明文 | → dict | **静的な呼び手なし** | — | なし（未承認の解釈文） | なし | 到達しない | UNUSED |
| A-07 | `services/direction_reference._bearing`・`_direction_label`・`build_direction_reference`・`attach_direction_references` | 方位角（大圏の初期方位）・8方位・参考方位の付与 | 座標2点 → 度・ラベル | A-08、A-09、`concierge_month_direction`、ranking `_score_direction_signal` | — | direction-response-contract | `test_direction_reference.py`、G6 QA 多数 | `_bearing` は ACTIVE。`attach_direction_references` は Concierge では入力が無く実質無効（F-03） | ACTIVE（一部 LEGACY） |
| A-08 | `services/compass_direction_filter.filter_candidates_by_direction` | 方位セクターで候補を絞る | 候補・出発点・方位 → 候補／None | `compass_recommendation_orchestrator:185` | Compass | compass-product-contract §6 | `test_compass_direction_filter.py` | ACTIVE | ACTIVE |
| A-09 | `services/compass_direction_only_core.get_compass_direction_only_candidates` ほか | 60km 構造母集団・方位のみのコア | 出発点・方位 → 候補 | **テストだけ** | — | `compass-direction-only-*-decision.md` | `test_compass_direction_only_core.py` ほか | 到達しない | EXPERIMENTAL（実装済み・未接続） |
| A-10 | `services/compass_recommendation_orchestrator.get_compass_recommendations` | Compass の候補化と共有ランキング呼び出し（`birthdate` を渡さない） | purpose・origin・direction_context → 結果 | `api_views_compass.py` | Web/Mobile Compass | compass-product-contract | Compass 系テスト | ACTIVE | ACTIVE |
| A-11 | `services/concierge_month_direction.build_concierge_month_direction` | 今月の方角（サーバープロフィールの生年月日のみ） | user・origin・推薦 → `month_direction`・`in_month_direction` | `api_views_concierge.py:965` | Web Concierge | Drive 線引き 11-26 | `test_concierge_month_direction.py` | ACTIVE（ログイン＋生年月日登録＋ja） | ACTIVE |
| A-12 | `domain/astrology.sun_sign_and_element`・`element_priority`・`_COMPAT` | 太陽星座（固定のトロピカル日付表）・四元素・相性 | 生年月日 → 星座・元素／優先度 0〜2 | ranking `_attach_breakdown:1203`、`build_recommendation_reason:2054`、`concierge_chat._resolve_astro_profile` | `score_element`・`astro_bonus`・compat 理由文 | なし（CA 未承認） | `test_astrology_sun_sign.py`、`test_concierge_astrology*.py` | API からは入力が届かない（F-02） | LEGACY（死んだ経路） |
| A-13 | `domain/fortune.fortune_profile`（十二支→五行、1/1 境界） | 利用者の五行（「ざっくり対応」） | 生年月日 → 十二支・五行 | `concierge_plan.py:509`、`concierge_explanation_payload._build_gogyou_context` | `bonus_score`、説明の `gogyou_context` | なし | （直接の単体テストなし。`test_domain_match.py` は `bonus_score`） | **plan API から到達する（F-01）**。chat 経路は入力なし | ACTIVE（plan 経由）／LEGACY（chat 経由） |
| A-14 | `domain/match.bonus_score`・`_WISH_DEITY_WEIGHTS`・`GOGYOU_TOKENS` | 願い・五行・祭神の加点（アプリ定義の対応表） | タグ・願い・五行 → 点 | `concierge_plan.py:514` | plan の並び順 | なし | `test_domain_match.py`、`test_match_unit.py` | plan API から到達 | ACTIVE（plan 経由） |
| A-15 | ranking `_GOGYO_TO_ELEMENTS`・`_score_profile_signal`（`concierge_chat_ranking.py:57・371・1499`） | 五行×四元素の混在照合 +0.02 | `profile_context.derived_profile.gogyo`・`astro_elements` | `_attach_breakdown` | `_score_total` | なし | breakdown 系テスト | API からは届かない | LEGACY（死んだ経路） |
| A-16 | ranking `_score_direction_signal`（+0.02） | 参考方位が一致したら加点 | `profile_context.direction_profile`・出発点 | `_attach_breakdown` | `_score_total` | — | — | API からは届かない（Concierge は除去後に再計算するが生年月日が None、Compass は渡さない） | LEGACY |
| A-17 | `services/concierge_input_contract.strip_concierge_birthdate_inputs` ほか | 入口で生年月日・派生値を外す | 本文・profile_context → 外した profile_context | `api_views_concierge.py:630` | Concierge chat | Drive 線引き、PR #3464 | `test_concierge_ignores_birthdate.py` | ACTIVE（chat のみ。**plan には無い**） | ACTIVE |
| A-18 | Web `lib/profile/derivedProfile.ts` `calculateKyusei`（1/1 境界）・`buildDirectionProfile`（2/4）・`calculateLifePath`・`buildProfileContext` | クライアント側の九星・五行・ライフパス・年の方位 | 生年月日 → 値 | **テストだけ**（`normalizeBirthday` だけが実使用） | — | なし | `derivedProfile.test.ts` | 到達しない | UNUSED（重複実装） |
| A-19 | Mobile `lib/profile.ts`（同等の計算、1/1 境界）・`store/profileStore.ts`・`app/profile/index.tsx` | 端末で計算し、プロフィール画面に表示 | 生年月日 → 九星・五行・ライフパス・年の方位 | profileStore | Mobile 画面 | なし | `profile.test.ts` ほか | Mobile アプリ内で ACTIVE（静的確認のみ） | ACTIVE（Mobile・保留中） |
| A-20 | `Shrine.element`・`Shrine.kyusei`・`Shrine.astro_elements`（`models.py:266・279・295`） | 神社の属性（出典なし） | — | H-4 のとおり | — | なし | backfill テスト | — | §8 H-4 |
| A-21 | `management/commands/backfill_astro_elements.py` | 四元素の自動付与（rotate／popular） | — | 手動実行 | Seed・DB | なし | `test_backfill_astro_elements*.py` | 手動 | LEGACY |
| A-22 | `recommendation/llm_adapter.py`（`kyusei` 絞り込みキー） | LLM 検索アダプタ | — | **静的 import なし** | — | — | — | 動的 import は UNVERIFIED | UNUSED 候補 |
| A-23 | `services/entitlements.py` | （空ファイル、0行） | — | — | — | — | — | — | UNUSED |
| A-24 | `services/shrine_meaning_access.py`・`billing_state.py` | Premium 本文の fail-closed・課金状態 | user・plan → 可否 | Meaning API・concierge | Shrine Detail | premium-experience | 多数 | ACTIVE | ACTIVE（エンジン計算とは非結合） |
| A-25 | `users.UserProfile.birthday`・`birth_time`・`birth_place`（`users/models.py:15-17`） | 生年月日の保存（任意） | `/users/me/` PATCH | `users/api/serializers.py`、A-11 | 今月の方角 | Drive 線引き 11-26 | users テスト | ACTIVE（`birth_time`・`birth_place` は計算に使われない） | ACTIVE／一部 UNUSED |
| A-26 | 距離（haversine）の実装 | 距離計算 | 座標 → m | 各所 | — | — | 各所 | ACTIVE | ACTIVE（**7か所に重複**：`queries.py:142`、`api/views/search.py:34`、`api/serializers/shrine.py:158`、`services/places.py:890`、`route_service.py:65`、`services/place_shrine_collision.py:99`、`services/concierge_chat_candidates.py:131`、ほか `geo.py` の SQL・`compass_direction_only_core` の bbox） |
| A-27 | Meaning Layer `shrine_meaning_composer`（`source.element` 素通し） | 意味 payload | — | Meaning API | Shrine Detail | `docs/core/meaning-layer.md` | — | ACTIVE | ACTIVE（五行は素通しのみ） |
| A-28 | Web `shrines/[id]/page.tsx:428` の compat 代替説明 | 「生年月日との相性」を主理由に合成 | `ctx=concierge` かつ `tid` なし | — | Shrine Detail | （2026-11-25 決定と衝突） | 未確認 | URL 条件次第（UNVERIFIED） | LEGACY（要判断、F-05） |
| A-29 | `api_views_compass_weekly.py`（`/api/compass/weekly/`） | Weekly | 生年月日ほか | URL 登録あり | Web CompassClient | Drive 11-26「停止」 | Weekly テスト | ルートは残存 | LEGACY（停止決定済み・コード残存。Product Philosophy 写しの差分表と同じ。CITED） |

---

## 5. 現在の依存関係図（Architecture dependency map）

```
[Web Compass / Mobile Compass]
   │ POST /api/compass/recommendations/ {purpose, birthdate, target_date, origin}
   ▼
api_views_compass ──▶ compass_runtime ──▶ domain/kyusei（年盤・月盤）            ← ACTIVE
        │
        └─▶ compass_recommendation_orchestrator
               ├─▶ compass_direction_filter ──▶ direction_reference._bearing
               ├─▶ compass_distance_stage
               └─▶ concierge_chat.build_chat_recommendations(birthdate なし, profile_context なし)

[Web Concierge / Mobile Concierge]
   │ POST /api/concierge/chat/
   ▼
api_views_concierge
   ├─ birthdate = None（固定）
   ├─ strip_concierge_birthdate_inputs（profile_context の生年月日・derived・direction を除去）
   ├─ [死んだ経路] annual/planned_visit_lucky_directions(None) → direction_profile 付かない
   ├─▶ build_chat_recommendations(birthdate=None, profile_context=除去後)
   │      └─ score_element / astro_bonus / _score_profile_signal / _score_direction_signal … 入力なし＝0
   └─▶ concierge_month_direction（UserProfile.birthday）──▶ compass_runtime ──▶ kyusei   ← ACTIVE

[直接のAPIクライアント（Web /plan は birthdate を送らない）]
   │ POST /api/concierge/plan/ {…, birthdate?, wish?}（AllowAny）
   ▼
api_views_concierge.ConciergePlanView ──▶ concierge_plan.build_plan_response
   └─ request_data["birthdate"] ──▶ domain/fortune（十二支→五行）──▶ domain/match.bonus_score ──▶ 並べ替え   ← F-01

[管理コマンド] export_recommendation_output_snapshot ──▶ build_chat_recommendations(birthdate=case.birthdate)
                                                         └─▶ domain/astrology（score_element・compat 理由文）

[Mobile 端末内] lib/profile.ts（九星 1/1 境界・五行・ライフパス・年の方位）──▶ プロフィール画面   ← F-04
[Web] lib/profile/derivedProfile.ts（同等。テストからだけ使用）
```

---

## 6. 計算の入出力契約マトリクス

| 計算 | 入力 | 受理する日付形式 | 時刻・場所 | 基準日 | 出力 | 失敗時 | 区分 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 本命星 `honmei_star` | 生年月日 | `YYYY-MM-DD`／`YYYY/MM/DD`／`YYYYMMDD` | 使わない | — | 星番号・名前・気の年 | None | VERIFIED |
| 年盤 `annual_lucky_directions` | 生年月日・today | 同上 | 使わない | `timezone.localdate()`（`TIME_ZONE="Asia/Tokyo"`） | 吉方位・除外方位・`annual_kyusei_v1` | None | VERIFIED |
| 月盤 `monthly_lucky_directions` | 生年月日・予定日 | 同上 | 使わない | 予定日 | 同上＋`solarMonthIndex`・`monthly_kyusei_v1` | None | VERIFIED |
| 年盤∩月盤 | 同上 | 同上 | 使わない | 予定日 | `annual_monthly_kyusei_v1` | None | VERIFIED |
| Compass runtime | 生年月日・target_date（省略時は今日） | 同上 | 使わない | Asia/Tokyo の今日 | dict／`NoCommonDirectionResult`／None | None（Group A） | VERIFIED |
| 太陽星座 `sun_sign_and_element` | 生年月日 | `YYYY-MM-DD`／`YYYYMMDD` のみ（**`/` 区切りは None**） | 使わない | — | 星座・四元素 | None | VERIFIED（`'1990/07/15'` → None をローカルで確認） |
| 十二支の五行 `fortune_profile` | 生年月日 | 同上（`/` は不可） | 使わない | — | 十二支・五行 | 空の値（None を返さない） | VERIFIED |
| Concierge 入口の正規化 `normalize_birthdate` | 任意 | 3形式 | — | — | ISO 文字列 | None | VERIFIED |
| Web/Mobile `normalizeBirthday` | 任意 | `YYYY[-/]M[-/]D`、1900年以降、未来不可 | — | 端末の今日 | ISO 文字列 | undefined | VERIFIED（静的） |
| `UserProfile.birthday` 検証 | DateField | DRF の日付 | — | `date.today()`（サーバーのローカル日付） | 保存 | 400 | VERIFIED |
| 方位角 `_bearing` | 出発点・神社の緯度経度（float） | — | — | — | 0〜360度（大圏の初期方位） | — | VERIFIED |
| 8方位 `_direction_label` | 度 | — | — | — | 北〜北西（45度幅、境界は22.5度刻み） | — | VERIFIED |

**所見 C-1（VERIFIED）：** 生年月日の解析が4系統（`kyusei.parse_birthdate`、`astrology._parse_birthdate`／`fortune._parse_birthdate`、`concierge_input_contract.normalize_birthdate`、Web/Mobile `normalizeBirthday`）あり、受理する形式が違う。同じ入力 `1990/07/15` で九星は計算し、占星術・十二支は None になる。影響：入力の扱いが計算ごとに違う。必要な対応：共通の解析関数を候補にする（REFACTOR_CANDIDATE、母艦承認は不要な純粋リファクタだが、本タスクでは実施しない）。

---

## 7. 計算の境界マトリクス（暦・時刻・境界）

| 境界 | 九星（`kyusei.py`） | 十二支五行（`fortune.py`） | 西洋占星術（`astrology.py`） | Web/Mobile の九星 | 区分 |
| --- | --- | --- | --- | --- | --- |
| 年の切り替え | **2月4日固定**（立春の近似。コメントで明記） | **1月1日** | （年は使わない） | **1月1日**（Mobile はコメントで明記）。年の方位だけ2月4日 | VERIFIED |
| 月の切り替え | 節入りの固定日表（2/4、3/6、4/5、5/6、6/6、7/7、8/8、9/8、10/8、11/7、12/7、1/6） | — | 星座の開始日の固定表（1/20 水瓶座 … 12/22 山羊座） | — | VERIFIED |
| 実際の節気・天体位置 | 計算しない（暦表・天文暦なし） | — | 計算しない（年ごとの変動を表さない） | — | VERIFIED（コード）。実際の天文時刻とのずれの大きさは UNVERIFIED |
| 時刻・タイムゾーン | 日付だけ。今日は Asia/Tokyo | 日付だけ | 日付だけ | 端末のローカル日付 | VERIFIED |
| 歴史的なタイムゾーン・夏時間・海外出生 | 扱わない | 扱わない | 扱わない | 扱わない | VERIFIED（不在をコードで確認） |
| 出生時刻・出生地 | 使わない | 使わない | 使わない | 保存・表示のみ（Mobile） | VERIFIED |
| うるう年 | Python `date` に依存（2/29 を受理） | 同 | 同 | JS `Date.UTC` で検証 | VERIFIED |
| 日盤・時盤 | 未実装・追加禁止（direction-fail-safe） | — | — | — | CITED |
| 決定性 | 同じ入力→同じ出力（今日を渡す場合）。今日を省くと日付に依存 | 決定的 | 決定的 | 端末の日付に依存 | VERIFIED |
| 数値精度 | 整数の剰余のみ | 同 | 同 | 同 | VERIFIED |

**ローカル実行で確かめた食い違い（VERIFIED、`.venv`、2026-12-08）：**

| 生年月日 | 九星（本命星・五行・気の年） | 十二支・五行 | 太陽星座・四元素 |
| --- | --- | --- | --- |
| 1990-07-15 | 一白水星・水・1990 | 午・火 | 蟹座・水 |
| 1990-01-20 | 二黒土星・土・1989 | 午・火 | 水瓶座・風 |
| 1990-02-03 | 二黒土星・土・1989 | 午・火 | 水瓶座・風 |
| 1990-02-04 | 一白水星・水・1990 | 午・火 | 水瓶座・風 |
| 1985-01-19 | 七赤金星・金・1984 | 丑・土 | 山羊座・土 |
| 2000-12-31 | 九紫火星・火・2000 | 辰・土 | 山羊座・土 |

**判定（EFA-02 §5.4）：** 九星の五行と十二支の五行が違うのは、**別の体系の値**だからであり、それ自体は実装の誤りとは言えない（VERIFIED：入力・境界・対応表が別）。ただし、両方とも「五行（gogyo／gogyou）」という同じ名前で下流に流れ、どちらの体系かを示していない点は**契約の不整合**である。一方、Web・Mobile の `calculateKyusei` が1月1日で切り替えるのは、Backend の九星（2月4日）と同じ体系を名乗りながら境界が違うため、**同じ体系内の不整合**（実装の食い違い）である。どちらの境界が教義上正しいかは本書では判断しない（Task 06）。

### 共有できる計算基盤（5.1）

| 部品 | 再利用の可否 | 条件 |
| --- | --- | --- |
| 方位角・8方位（`direction_reference._bearing`・`_direction_label`） | REUSE_AS_IS | 非公開名（先頭 `_`）のまま4モジュールから使われている。公開名にするのは任意の整理 |
| 距離（haversine） | REFACTOR_CANDIDATE | 7か所の重複を1つにできる。教義と無関係 |
| 生年月日の解析・正規化 | REFACTOR_CANDIDATE | 4系統を1つに。体系ごとの「年・月の切り替え規則」は**共有しない**（教義依存） |
| 今日の取得（Asia/Tokyo） | REUSE_AS_IS | `timezone.localdate()`。`users` の `date.today()` は揃える候補 |
| 節気・立春の境界 | BLOCKED | 固定日の近似を何に置き換えるか（天文暦／暦表）は教義・出典・ライセンスの判断（Task 05・06・08） |

---

## 8. PR #3584 所見の照合（EFA-03）

### H-1 Astro Elements の由来

| 確認 | 結果 | 区分 |
| --- | --- | --- |
| Seed の件数 | `shrines_seed_clean.json` 133行中 82、`shrines_initial.json` 100行中 82（火22・土19・風16・水25）。`kyusei`・`element` は0。PR #3584 と同じ | VERIFIED |
| PR #3584 以降の変更 | Seed 2ファイルと `backfill_astro_elements.py` の最終コミットは `4219c2f55`（#3273）。以降の変更なし | VERIFIED |
| 作成・更新の経路（PR #3584 に**加えて**見つかったもの） | `migrations/0061_normalize_astro_elements_to_ja.py`（全神社の値を英語→日本語に正規化して保存するデータ移行）、`migrations/0105_w0b02t02_remove_qa_artifact_id102.py`（QA 用神社の削除で値 `[]` の控え）。`sync_visit_style_tags_from_seed.py` は説明文で触れるだけで値を書かない | VERIFIED |
| 82件すべてが backfill 由来か | 言えない（PR #3584 と同じ。39件だけ rotate の並びと一致） | UNVERIFIED |
| 現在の読み手 | ranking（`score_element`・`_score_profile_signal`）、候補の組み立て（`concierge_chat_candidates.py:406`、`concierge_candidate_utils.py:165`）、`build_recommendation_reason` の compat 文、`export_recommendation_output_snapshot`。**ranking の読み手は API 経路では入力が無いため点数に影響しない**（F-02） | VERIFIED（コード）／本番 UNVERIFIED |
| 値の再生成・削除・変更 | していない | — |

### H-2 混在照合 `_GOGYO_TO_ELEMENTS`

| 観点 | 結果 | 区分 |
| --- | --- | --- |
| 入力の体系 | 利用者の五行（`profile_context.derived_profile.gogyo`）。送り手は Web `buildProfileContext`（テストだけで使用）と Mobile の計算（九星由来、1/1 境界） | VERIFIED |
| 出力の体系 | 神社の西洋四元素（`astro_elements`、火土風水） | VERIFIED |
| 照合の意味 | 文字の一致。表は五行・英語・惑星名を混ぜる。木・金は神社側に存在しないので一致しない | VERIFIED |
| 呼び手 | `_score_profile_signal` だけ | VERIFIED |
| 到達性 | API 経路では到達しない（F-02） | VERIFIED（コード） |
| 承認された契約上の根拠 | 見つからない（証拠なし） | — |
| 下流の影響 | 現在は0（入力が届かない）。将来、どこかが `profile_context` を渡すと、別体系の照合が再び点数に入る | HYPOTHESIS |

### H-3 Profile Signal `_score_profile_signal()`

| 観点 | 結果 | 区分 |
| --- | --- | --- |
| +0.02 | `PROFILE_SIGNAL_MAX = 0.02`（`concierge_chat_ranking.py:51`）。`_score_total` に加算（`:1499`〜） | VERIFIED |
| 必要な条件 | `profile_context` が dict、`derived_profile.gogyo` が空でない、神社の `astro_elements` に表の値がある | VERIFIED |
| 呼び出し経路 | `build_chat_recommendations` の呼び手は、API では Concierge chat（`profile_context` は除去済み）と Compass orchestrator（`profile_context` を渡さない）だけ。管理コマンド2つも `profile_context` を渡さない | VERIFIED |
| Concierge の契約が入力を防ぐか | 防ぐ（`strip_concierge_profile_context_birthdate` が `derived_profile` を丸ごと除去） | VERIFIED（コード・テスト。ただし `test_concierge_ignores_birthdate.py` はローカル環境要因で実行できず、§13） |
| ほかの呼び手から届くか | 届かない（静的追跡）。直接呼ぶのはテストだけ | VERIFIED（動的呼び出しは UNVERIFIED） |
| 既存テスト | shadow の `score_v3`（`_SCORE_V3_WEIGHTS["profile"]=0.05`、順位に不使用）を含む breakdown 系 | VERIFIED |
| 説明・順位への影響 | 現在0。breakdown に `"profile_context補助"` の理由欄が残る | VERIFIED |
| Ranking・Scoring の変更 | していない | — |

**同じ扱いの経路（新規）：** `_score_direction_signal`（+0.02）、`score_element`（need モードでも重み `element=0.6` が設定されているが `score_element=0` のため寄与0）、`astro_bonus`（compat のみ）、compat の理由文（`build_recommendation_reason`）、`_build_gogyou_context`。いずれも API の chat／Compass 経路では入力が無い（VERIFIED）。

### H-4 既存の読み手（変更点だけ）

| 項目 | PR #3584 からの変化 | 区分 |
| --- | --- | --- |
| `element`・`kyusei`・`astro_elements` の定義・Serializer・Admin・Seed | 変化なし（`api/serializers/shrine.py:214・345・421-422`） | VERIFIED |
| `recommendation/llm_adapter.py`（`kyusei` キー） | **静的 import が見つからない**。PR #3584 は読み手として挙げたが、実行経路は確認できない | VERIFIED（静的）／動的 import は UNVERIFIED |
| `astro_elements` の書き手 | 追加：データ移行 0061・0105（上の H-1） | VERIFIED |
| Web `shrines/[id]/page.tsx:434` の reason type `element` | 経路の中身を特定：`ctx=concierge` で `tid` なしのとき、`conciergeMode="compat"` と「生年月日との相性」を主理由に合成（F-05） | VERIFIED（コード） |
| 未解決の読み手 | `Shrine.kyusei` の意味（場所に付ける九星の定義）は依然として無い | CITED（PR #3584 §2.2） |

### H-5 責務の分離

| 比較 | 用語 | 所有者（現状） | 衝突 | 区分 |
| --- | --- | --- | --- | --- |
| 九星（`kyusei.py`） | 本命星・年盤・月盤・`STAR_ELEMENTS`（九星の五行） | Compass Runtime Authority（契約で承認） | Web・Mobile に重複実装（境界が違う） | VERIFIED |
| 十二支の五行（`fortune.py`） | `gogyou` | 所有者なし（plan・説明の生成） | 九星の五行と同名 `gogyo`／`gogyou`、体系の表示なし | VERIFIED |
| 西洋占星術（`astrology.py`） | 太陽星座・四元素 `element` | 所有者なし（Concierge 共有ランキングの中） | 神社 `Shrine.element`（五行）と同名 `element`。理由 type `element` も同名 | VERIFIED |
| 神社側の解釈データ | `Shrine.element`・`kyusei`・`astro_elements` | 未定義（出典なし） | 利用者側の値と照合する関数（H-2、`element_priority`）がある | VERIFIED |
| Mobile のライフパス数 | `lifePath` | Mobile 端末 | 第4の体系（数秘術）。正本・契約は見つからない | VERIFIED（静的） |

**体系をまたぐ変換は提案しない**（指示どおり）。

---

## 9. Backend の判断権限の評価（EFA-04）

情報の種類（1〜7）と、現在の持ち主：

| 種類 | 例 | 現在の持ち主 | 重複・結合 | 評価 |
| --- | --- | --- | --- | --- |
| 1 歴史・文化の事実 | 祭神・由緒 | `ShrineDeity`・`ShrineHistory`（Backend、出典付き） | `Shrine.sajin`・`Deity` と三重（CITED） | 適切 |
| 2 出典のある解釈 | — | 置き場所なし | — | 未整備（BLOCKED：MD-N01・N06） |
| 3 アプリが定めた対応 | `STAR_ELEMENTS`・`GENERATES`・`ETO_TO_GOGYOU`・`_COMPAT`・`_GOGYO_TO_ELEMENTS`・`_WISH_DEITY_WEIGHTS`・`STAR_FLOW` | Backend の domain（一部は Web・Mobile にも複製） | **Web・Mobile に `STAR_ELEMENT`・`GENERATES`・九星の式が複製** | 重複あり |
| 4 決まった手順の計算 | 本命星・年盤・月盤・太陽星座・方位角 | Backend（Compass は Backend が唯一の源） | **Mobile が端末で九星・方位を計算して表示** | Backend 権限の原則と食い違う（F-04） |
| 5 利用者固有の文脈 | 生年月日・出発地・予定日 | `UserProfile`（Backend）、リクエスト本文、Mobile 端末 | Compass は本文の生年月日、今月の方角はサーバー保存の生年月日。**2本の入手経路** | CITED（concierge-input-architecture の Current Gap） |
| 6 推薦の判断 | 順位・点数 | Backend 共有ランキング | plan 経路だけ独自の並べ替え（F-01） | 一部要判断 |
| 7 利用者向けの説明 | 理由文・今月の方角 | Backend（payload）＋ Web（ViewModel） | **Web が「生年月日との相性」を合成**（F-05） | Backend 権限の原則と食い違う |

**提案する境界（PROPOSED。実装承認ではない）：**

- P-B1：利用者の計算（種類4・5）は Backend の Compass Runtime だけが持つ。Web・Mobile は結果を表示するだけ。→ Mobile は再開が承認されていないため、静的な所見として残す（Mobile 再開は NOT_GRANTED）。
- P-B2：体系ごとに名前空間を分ける（`kyusei.*`、`wuxing.branch_year.*`、`western.sun_sign.*`）。`element`・`gogyo` を体系の表示なしに流さない。変換表は作らない。
- P-B3：Concierge は「相談×歴史・ご縁」だけ。生年月日に由来する値は、Compass Runtime の結果を**順位確定後に添える**（今の `concierge_month_direction` の形）以外に接続しない。
- P-B4：説明（種類7）は Backend の payload が持ち、Web が理由を合成しない。

---

## 10. プロダクト接続境界マトリクス（EFA-05）

| 接続 | 内容 | 区分 | 根拠 |
| --- | --- | --- | --- |
| Concierge：相談・目的の信号、推薦の適格性、文化・歴史の説明 | 既存の need・history_theme・Evidence Gate | EXISTING_APPROVED | Product Philosophy v2 §5.1、Eligibility Contract |
| Concierge：生年月日の除去（chat） | `strip_concierge_birthdate_inputs` | EXISTING_APPROVED | Drive 線引き、PR #3464 |
| Concierge：今月の方角（順位後に添える） | `concierge_month_direction` | EXISTING_APPROVED | Drive 線引き 11-26 |
| Concierge：plan API の生年月日→五行加点 | F-01 | **EXISTING_UNVERIFIED**（契約と衝突し得る。plan が線引きの対象か未確認） | — |
| Concierge：共有ランキング内の相性経路（`score_element` ほか） | 入力が届かない死んだ経路 | EXISTING_UNVERIFIED（LEGACY） | F-02 |
| Compass：利用者の方位計算（年盤・月盤） | `kyusei.py`・`compass_runtime` | EXISTING_APPROVED | compass-product-contract |
| Compass：地理的な方位（方位角・8方位）・候補の選び方 | `direction_reference`・`compass_direction_filter`・`compass_distance_stage` | EXISTING_APPROVED | 同上 |
| Compass：方位のみのコア（60km 構造母集団） | `compass_direction_only_core` | EXISTING_UNVERIFIED（実装済み・未接続） | `compass-direction-only-*-decision.md`（承認状態は本書で未確認） |
| Compass：説明の境界（九星気学は任意の補足、凶方位の語を使わない） | — | EXISTING_APPROVED | compass-product-contract、Drive 線引き |
| Compass：日盤・時盤、節気の天文計算 | — | BLOCKED（追加禁止の既存契約＋教義・ライセンス未決） | direction-fail-safe |
| Shrine Detail：確認済みの事実・出典表示 | Knowledge・Trust Layer | EXISTING_APPROVED | Product Philosophy v2 §5.4・§8 |
| Shrine Detail：五行・九星などの文化的解釈の表示 | — | BLOCKED（MD-N01・N04・N06） | PR #3584 §7 |
| Shrine Detail：compat の代替説明（Web） | F-05 | EXISTING_UNVERIFIED（衝突の疑い） | — |
| Cultural Exploration：文化テーマ・神社間の関係・歴史文脈 | — | BLOCKED（MD-02・03・09・13・14 PENDING） | 判断台帳 |
| Cultural Exploration：解釈にもとづく探索（例：五行で見る神社） | — | PROPOSED（PR #3584 §7）→ 母艦判断が先 | — |
| Personal Records：参拝・振り返り（事実・計算結果と分ける） | 既存の記録機能 | EXISTING_APPROVED（Mobile の参拝回数の誤りは MD-07 PENDING） | Product Philosophy v2 §5.5 |
| Personal Records：計算結果（九星・方位）の保存 | 保存していない（Mobile は端末内で毎回計算） | OUT_OF_SCOPE（新機能は承認しない） | — |
| Western Astrology のいずれかの画面への接続 | — | BLOCKED（CA 未承認、Matrix 採用 0/28） | Drive handoff |

---

## 11. 依存関係・ライセンスの評価（EFA-06）

### 導入済み（計算に関係するもの）

| パッケージ | 版・根拠 | 使い方 | ライセンス | 商用・再配布 | 外部データ | 区分 |
| --- | --- | --- | --- | --- | --- | --- |
| Python 標準 `datetime`・`math` | 標準ライブラリ | 九星・占星術・十二支・方位角・距離のすべて | PSF | 問題なし | 不要 | VERIFIED |
| Django `django.utils.timezone` | `Django==5.2.17`（`backend/requirements.txt`） | `localdate()`（`TIME_ZONE="Asia/Tokyo"`、`USE_TZ=True`、`settings.py:485-487`） | BSD-3 | 問題なし | 不要 | VERIFIED |
| `tzdata` | 2025.2（`backend/.venv` に導入済み。requirements には無い＝推移的依存） | 直接の利用は見つからない | Apache-2.0 | 問題なし | IANA tz データ（更新が必要） | VERIFIED（導入）／利用は UNVERIFIED |
| `python-dateutil` | 2.9.0.post0（`.venv`。推移的依存） | エンジン計算では未使用 | Apache-2.0／BSD | 問題なし | 不要 | VERIFIED |
| PostGIS／SpatiaLite（任意） | `settings.py:162-177`（`USE_GIS` で切替） | 近傍検索（`geo.py` の haversine SQL） | GPL-2（PostGIS、DB 側） | アプリ配布に影響しない構成（サーバー側） | 不要 | VERIFIED（構成）／本番の構成は UNVERIFIED |

**天文暦・暦のライブラリ（Swiss Ephemeris、Skyfield、Astropy、pyswisseph 等）は導入されていない**（requirements・`.venv` を確認。VERIFIED）。Web・Mobile にも日付・天文ライブラリでの計算は無い（静的確認）。

### 提案段階（未導入）

| 資料 | 場所 | 状態 |
| --- | --- | --- |
| Swiss Ephemeris（技術解説書・`swephprg.pdf`・`Swiss_Ephemeris_LICENSE.txt`） | Drive「九星気学／参考文献」直下の資料（親 `1sZiQu2x…`） | 資料のみ。採用されていない。ライセンス（AGPL／商用ライセンスの二重）の判断は Task 05・08 |
| NASA JPL DE440/441、Horizons、NAIF SPICE | 同上 | 資料のみ |
| Astropy | 同上 | 資料のみ |

### 運用コスト

| 観点 | 結果 | 区分 |
| --- | --- | --- |
| 外部 API | エンジン計算は外部 API を使わない（plan 経路の Google ジオコーディングは別件） | VERIFIED |
| オフライン計算 | すべてオフライン・定数時間 | VERIFIED |
| 繰り返し計算・キャッシュ | リクエストごとに再計算。キャッシュなし。計算量は小さい | VERIFIED（コード）／実測は UNVERIFIED |
| データの鮮度 | 固定表のため更新不要。tz データは推移的依存 | VERIFIED |
| 保存 | 計算結果は保存しない（Compass・今月の方角） | VERIFIED |
| 性能・費用 | 測っていない | UNVERIFIED |

---

## 12. 個人データの扱い（EFA-07）

ソースコードと既存契約だけで確認した。実際の利用者データには触れていない。

| データ | 収集 | 検証 | 保存 | API 送信 | ログ | 分析 | 第三者 | 保持・削除 | アクセス | 区分 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 生年月日（Compass） | 本文 `birthdate` | `parse_birthdate`（不正は None） | 保存しない | 応答に生年月日は含めない（方位の結果のみ） | `log.exception` のスタックのみ。値の明示的な出力は見つからない | Weekly は「PII を出さない」コメントあり | 無し | 保存しない | AllowAny | VERIFIED |
| 生年月日（サーバープロフィール） | `/users/me/` PATCH（Mobile `birthdaySync.ts` はログイン中だけ送る） | 未来日を拒否 | `UserProfile.birthday` | `/users/me/` で本人に返す | Mobile は値をログに出さない方針 | — | 無し | 退会でプロフィールごと削除（`account_deletion.py`、CITED） | 本人のみ（認証） | VERIFIED |
| 出生時刻・出生地 | `UserProfile.birth_time`・`birth_place`、Mobile 端末 | 形式のみ | サーバー・端末 | `/users/me/` | — | — | 無し | 同上 | 本人 | VERIFIED。**どの計算にも使われていない（不要な収集の候補）** |
| 生年月日（Concierge chat） | 本文・filters・profile_context で送られ得る | — | 外して使わない | — | 件数だけログ（値は出さない） | — | — | — | — | VERIFIED |
| **生年月日（Concierge plan）** | 本文 `birthdate`（Serializer に無い項目を `request.data` から直接読む） | 形式の検証なし（解析失敗は空の値） | 保存しない | 応答に十二支・五行は含めない（並び順に影響） | 見つからない | — | 無し | — | **AllowAny** | VERIFIED（F-01） |
| 現在地・出発地 | 本文 `lat/lng`・`origin` | 数値の検証 | 保存しない（Concierge thread の保存内容は本書で未確認） | 方位・距離の計算に使用 | 方位の失敗ログは値を出さない | — | Google（plan のジオコーディング、別件） | — | — | VERIFIED／thread 保存は UNVERIFIED |
| 派生の九星・五行・ライフパス | Mobile 端末で計算 | — | 端末（`profileStore`） | Mobile concierge は `profile_context` に「条件だけ」を載せる（`conditionPayload.ts:71`）。Backend が除去 | — | — | 無し | 端末 | 端末 | VERIFIED（静的） |
| 計算結果の保存 | — | — | 無し | — | — | — | — | — | — | VERIFIED |

**所見：**

- **P-1（VERIFIED）：** plan API は契約上の除去の外にある（F-01）。
- **P-2（VERIFIED）：** `birth_time`・`birth_place` は計算に使われない。収集の必要性は母艦判断（変更はしない）。
- **P-3（VERIFIED）：** 生年月日の入手経路が2本（本文／サーバー保存）。Compass は本文、今月の方角は保存値。重複保存はないが、同じ人に別の生年月日で計算され得る（concierge-input-architecture の Current Gap と同じ。CITED）。
- **P-4（VERIFIED）：** 機能をまたぐ不正なアクセスは見つからなかった（今月の方角は本人の保存値だけを読む）。

---

## 13. テストの網羅と参照ケース（EFA-08）

### 実行結果（2026-12-08、ローカル、`backend/.venv`、テスト DB は `127.0.0.1`）

コマンド（1行）：`.venv/bin/python -m pytest -p no:cacheprovider -q --maxfail=1000 -o addopts="" -p pytest_django -p pytest_env <下の10ファイル>`

| ファイル | 結果 |
| --- | --- |
| `temples/tests/services/test_kyusei_direction.py` | PASS |
| `temples/tests/test_astrology_sun_sign.py` | PASS |
| `temples/tests/test_domain_match.py`、`test_match_unit.py` | PASS |
| `temples/tests/services/test_compass_runtime.py`、`test_direction_reference.py`、`test_compass_direction_filter.py` | PASS |
| `temples/tests/test_concierge_astrology.py` | PASS |
| `temples/tests/api/test_concierge_month_direction.py` | 一部 FAIL（2件） |
| `temples/tests/api/test_concierge_ignores_birthdate.py` | FAIL（10件） |

合計：**97 passed、12 failed**。失敗12件の原因は、すべて `ModuleNotFoundError: No module named 'appstoreserverlibrary'`（`users/services/apple_storekit.py:9`）。`backend/requirements.txt` には `app-store-server-library==3.1.2` があるが、ローカル `.venv` に入っていない。**環境の問題で、テストの中身の失敗ではない**。パッケージのインストールは禁止のため、この12件は**未検証（UNVERIFIED）**として残す。CI での結果は本書では確認していない。

### 分類

| 対象 | 既存テスト | 分類 | 備考 |
| --- | --- | --- | --- |
| 九星の年盤・月盤 | `test_kyusei_direction.py`（1984-05-15、1975-06-15 等。2/3→2/4、8/7→8/8 の境界） | IMPLEMENTATION_REGRESSION | テスト名が「matches mobile and web contract」。**独立した参照値ではない** |
| Compass runtime の状態 | `test_compass_runtime.py` | CONTRACT_BASED | Runtime Contract の Group A/B |
| 方位角・8方位 | `test_direction_reference.py`、G6 QA（新潟の実神社の座標） | CONTRACT_BASED／SYNTHETIC | 実座標を使うが、期待値は実装から |
| 太陽星座 | `test_astrology_sun_sign.py` | IMPLEMENTATION_REGRESSION | 年ごとの境界の変動は対象外 |
| 十二支の五行 | 直接の単体テストなし | — | **欠落** |
| 五行の照合 `bonus_score` | `test_domain_match.py`、`test_match_unit.py` | SYNTHETIC | — |
| 相性経路（`score_element`） | `test_concierge_astrology*.py` 等（astrology を monkeypatch） | SYNTHETIC | 死んだ経路をテストし続けている |
| 推薦への接続（生年月日を使わない） | `test_concierge_ignores_birthdate.py` | CONTRACT_BASED | ローカルでは実行不可（上記） |
| 今月の方角 | `test_concierge_month_direction.py` | CONTRACT_BASED | 一部ローカル実行不可 |
| plan API の生年月日 | **テストなし** | — | **欠落（F-01）** |
| Meaning Layer の `element` | 素通しのみ | — | — |
| 入力検証・生年月日なし | runtime・方位のテストで None を確認 | CONTRACT_BASED | — |
| タイムゾーン・日付の境界（Asia/Tokyo の日付変わり、UTC との差） | 見つからない | — | **欠落** |
| Web `derivedProfile.test.ts` | Web の九星・方位 | IMPLEMENTATION_REGRESSION | 使われていないコードのテスト |
| Mobile `profile.test.ts` 等 | Mobile の九星（1/1 境界） | IMPLEMENTATION_REGRESSION | 静的確認のみ（実行していない） |

**SOURCE_BACKED_REFERENCE（出典に裏付けられた参照値）は1件も無い**（VERIFIED：テスト内に出典の記載が見つからない）。テストが通っても、教義上・天文上の正しさは示さない。**食い違う期待値：** Web/Mobile の九星テスト（1/1 境界）と Backend の九星テスト（2/4 境界）は、1月1日〜2月3日生まれで別の星を期待し得る（HYPOTHESIS：該当日付のケースが各テストにあるかは未確認）。

---

## 14. 再利用と不足の分類（EFA-09）

| 能力 | 既存資産 | 分類 | 確認済みの不足 | 依存 | 影響範囲 | リスク | 母艦判断 | 必要な検証 | 実装担当（案） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 九星の年盤・月盤（Compass） | A-01〜A-05 | REUSE_WITH_CONDITIONS | 節入り・立春が固定日。出典の照合なし | Task 06 | Compass・今月の方角 | 境界付近の結果が教義と違う可能性（HYPOTHESIS） | 出典ルール（MD-N01）、境界の規則 | 出典にもとづく参照ケース | Backend（Claude Code／Codex） |
| 方位角・8方位・方位フィルタ | A-07、A-08 | REUSE_AS_IS | — | — | Compass | 低 | 不要 | — | — |
| 距離（haversine） | A-26 | REFACTOR_CANDIDATE | 7か所の重複 | — | 検索・推薦 | 低（式の微差で結果が変わる可能性：UNVERIFIED） | 不要（純粋な整理）。ただし本タスク外 | 既存テストの差分なし | Backend |
| 生年月日の解析 | 4系統 | REFACTOR_CANDIDATE | 受理形式が違う | — | 全計算 | 低 | 不要 | 形式ごとのテスト | Backend |
| 方位のみコア | A-09 | BLOCKED／UNVERIFIED | 未接続 | Compass の決定記録の承認状態 | Compass | 中 | 接続するか | 本番相当の QA | Backend |
| 西洋占星術（太陽星座） | A-12 | BLOCKED | 天体位置・ハウス・アスペクト・出生時刻・場所なし。固定日付表 | Task 05（CA-W08〜W10）、Matrix 採用 | 現在はどの画面にも出ない | 中 | 採用するか | 独立文献レビュー | — |
| 相性経路（`score_element`・`astro_bonus`・`_score_profile_signal`・`_score_direction_signal`・compat 理由文・`_GOGYO_TO_ELEMENTS`） | A-12、A-15、A-16 | LEGACY_RETIREMENT_CANDIDATE | API では到達しない。体系の混在 | MD-N07 | Ranking（コードだけ） | 将来誤って入力が届くと別体系の照合が復活（HYPOTHESIS） | **MD-N07（Scoring の変更は別承認）** | 本番ログで compat・profile_signal の発生が0か（読み取り専用の承認が必要） | Backend |
| 十二支の五行 | A-13 | REUSE_WITH_CONDITIONS（体系名を付ける）／LEGACY（chat 経由） | 体系の表示なし、1/1 境界 | MD-N11 | plan・説明 | 中 | MD-N11 | — | Backend |
| plan API の生年月日加点 | A-13、A-14 | **要判断（安全性1位）** | 入口の除去が無い | F-01 の判断 | plan の並び順 | **契約違反の可能性**（plan が Concierge に含まれるなら） | **MD-E01（新規）** | plan の利用実態（読み取り専用の計測、承認が必要） | Backend |
| Web の compat 代替説明 | A-28 | LEGACY_RETIREMENT_CANDIDATE（要判断） | 生年月日を使わない決定と合わない文言 | MD-E03 | Shrine Detail | 中（誤説明） | MD-E03 | 表示条件の再現 | Web |
| Web の九星重複 | A-18 | LEGACY_RETIREMENT_CANDIDATE | 未使用 | — | 無し | 低 | 不要に近い（削除は別承認） | — | Web |
| Mobile の九星・ライフパス | A-19 | BLOCKED（Mobile 保留） | 1/1 境界、端末計算、数秘術 | MD-05（Mobile） | Mobile 画面 | 中（Backend と違う星を表示） | MD-05、MD-E02 | — | （Mobile 再開まで無し） |
| `STAR_FLOW` の説明文 | A-06 | LEGACY_RETIREMENT_CANDIDATE | 未使用・未承認の解釈文 | — | 無し | 低 | 不要に近い | — | Backend |
| `llm_adapter`（`kyusei` キー） | A-22 | UNVERIFIED | 静的 import なし | — | — | 低 | — | 動的 import の確認 | Backend |
| `services/entitlements.py` | A-23 | LEGACY_RETIREMENT_CANDIDATE | 空ファイル | — | 無し | 低 | 不要 | — | Backend |
| 神社の `element`・`kyusei`・`astro_elements` | A-20、A-21 | BLOCKED | 出典なし | MD-N01〜N07 | API・Seed | — | PR #3584 §8 のとおり | — | — |
| 出典のある解釈の層 | 無し | NEW_IMPLEMENTATION_REQUIRED（将来） | 置き場所なし | MD-N06 | Knowledge | — | MD-N06 | — | — |
| 節気・天体の正確な計算 | 無し | NEW_IMPLEMENTATION_REQUIRED／BLOCKED | 天文暦なし | Task 05・06・08、ライセンス | Compass・占星術 | ライセンス（AGPL 等）・運用費 | 必要 | — | — |
| `birth_time`・`birth_place` | A-25 | UNVERIFIED | 計算に未使用 | — | 個人データ | 不要な収集 | MD-E05 | — | — |

---

## 15. 実装リスク台帳

優先順：1 安全、2 一貫性、3 保守性、4 再利用、5 実装速度。

| # | リスク | 優先 | 根拠 | 区分 | 対応（案） | 承認 |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | plan API で生年月日が推薦の並び順に使われる | 安全 | F-01、`concierge_plan.py:506-516` | VERIFIED（コード）／利用実態 UNVERIFIED | plan が線引きの対象か決める。対象なら除去 | MD-E01 |
| R-02 | Web が「生年月日との相性」を説明として表示し得る | 安全（誤説明） | F-05 | VERIFIED（コード）／表示 UNVERIFIED | 表示条件の確認、文言の扱い | MD-E03 |
| R-03 | 同じ利用者に Backend と Mobile で違う本命星を見せる | 一貫性 | F-04 | VERIFIED（静的） | Mobile 再開時に Backend の結果表示へ | MD-05・MD-E02 |
| R-04 | 「五行」が2体系で同名のまま流れる | 一貫性 | §7 | VERIFIED | 体系名を付ける | MD-N11 |
| R-05 | 死んだ相性経路に、将来の変更で入力が届く | 一貫性・安全 | F-02 | HYPOTHESIS | 退役か、届かないことを守るテスト | MD-N07 |
| R-06 | 文書（Drive 線引き・input_contract のコメント）がコードと違う | 保守性 | F-02 | VERIFIED | Drive を先に直す（CLAUDE.md の手順） | 母艦 |
| R-07 | 固定日の節入りで境界付近の結果がずれる | 一貫性 | §7 | HYPOTHESIS | Task 06 で参照ケース | MD-N01 |
| R-08 | 距離・生年月日解析の重複 | 保守性 | §4 A-26、§6 C-1 | VERIFIED | 共通化 | 不要（別タスク） |
| R-09 | 不要な個人データ（出生時刻・出生地）の保持 | 安全（プライバシー） | §12 P-2 | VERIFIED | 収集の要否 | MD-E05 |
| R-10 | ローカルでの API テストが実行できない | 保守性 | §13 | VERIFIED | `.venv` を requirements に合わせる（本タスクでは行わない） | 不要 |

---

## 16. 実装の順番（案・PROPOSED）

実装は承認されていない。母艦判断のあとの順番の案である。

1. **安全（判断だけで進む）：** MD-E01（plan API）・MD-E03（Web の compat 説明）を判断。読み取り専用の利用実態の確認が必要なら、方法と範囲の承認を先に取る。
2. **文書の整合：** Drive「役割の線引き」の「相性の処理はコンパスが使う」の記述と、`concierge_input_contract.py` のコメントを、現在のコードに合わせるか母艦が決める（Drive が先）。
3. **一貫性：** MD-N11（利用者の五行をどの体系で出すか）と、体系名の付与。MD-N07（死んだ相性経路の扱い。Scoring の変更は別承認）。
4. **純粋な整理（教義に無関係）：** 生年月日の解析・距離計算の共通化。テストの差分ゼロを条件にする。
5. **出典に依存する作業：** Task 06（九星の一次資料）→ 境界規則と参照ケース → 必要なら Task 08 で計算の精度向上（天文暦・ライセンス）。
6. **西洋占星術：** Task 05 の結果と Matrix の採用判断のあと。それまでどの画面にも出さない。
7. **Mobile：** MD-05 の決定まで触らない。

---

## 17. 母艦判断の候補

ID は仮（`MD-E01` 等）。台帳への採番は母艦が行う。**MD-E01・MD-E03 は 2026-12-08 に APPROVED（方針のみ、§0）。F-05 は案 A、F-01 の追加ログは実装しない、C-2 は HOLD（いずれも §0）。それ以外は PENDING**。本書は判断しない。下の表の「選択肢」は提出時（v1.0）の記録で、MD-E01・E03 の決定値は §0 を正とする。

| 仮ID | 判断すること | 選択肢（例） | ブロックしているもの |
| --- | --- | --- | --- |
| MD-E01（**APPROVED：INCLUDE_PLAN_API**） | `/api/concierge/plan/` は「コンシェルジュとコンパスの線引き」（生年月日を推薦に使わない）の対象か。対象なら生年月日・五行の加点をどう扱うか | 対象（除去する）／対象外（plan は別機能）／plan 自体を退役候補にする | R-01 |
| MD-E02 | 利用者の計算（九星・方位）を Backend だけが持つ原則を、Web・Mobile の重複実装にどう適用するか | Backend の結果を表示する形へ（Mobile は再開時）／現状維持 | R-03 |
| MD-E03（**APPROVED：NO_UNSUPPORTED_COMPATIBILITY_EXPLANATION**） | Web の神社詳細の compat 代替説明（「生年月日との相性」）の扱い | 退役／文言変更／現状維持 | R-02 |
| MD-E04 | 死んだ相性経路（`score_element`・`astro_bonus`・`_score_profile_signal`・`_score_direction_signal`・compat 理由文・`_build_gogyou_context`）の扱い（PR #3584 MD-N07 の具体化） | 退役／届かないことをテストで固定して残す／現状維持 | R-05 |
| MD-E05 | `birth_time`・`birth_place` の収集を続けるか | 続ける（将来の用途）／停止 | R-09 |
| MD-E06 | `compass_direction_only_core`（実装済み・未接続）の位置づけ | 接続の検討／保留／退役 | — |
| MD-E07 | Drive「役割の線引き」の「相性の処理はコンパスが使うためのもの」の記述を直すか | 直す／そのまま | R-06 |
| （既存）MD-N01 | 九星・五行・西洋占星術の出典ルール | — | Task 06・07 |
| （既存）MD-N07 | 根拠の無い値・経路の扱い | — | — |
| （既存）MD-N11 | 利用者の五行をどちらの計算で出すか | — | R-04 |
| （既存）MD-05 | Mobile の扱い | — | R-03 |

---

## 18. Task 05〜09 への引き継ぎ（参照だけ。実行しない）

| Task | 渡すもの | 前提・未解決 |
| --- | --- | --- |
| **Task 05 — CA-W08〜W10 独立監査** | 既存の占星術資産は `domain/astrology.py` の太陽星座（固定のトロピカル日付表）・四元素・`_COMPAT` だけ。天体位置・天文暦・ハウス・アスペクト・出生時刻・出生地は**無い**（VERIFIED）。外部ライブラリなし。API では入力が届かない死んだ経路。Drive の Matrix v1（FROZEN、0/28）と handoff（独立レビュー PENDING） | CA-W08〜W10 の正本が**見つからない**（Drive・リポジトリ）。Task 05 の開始前に場所の確認が必要 |
| **Task 06 — 九星の一次資料監査** | `kyusei.py` の式（`11 - y%9`）、2/4 固定の年境界、固定日の節入り表、五黄・本命殺・歳破の除外、比和・相生の判定、`STAR_ELEMENTS`、`DIRECTION_PALACES`、月盤の起点（寅月の起星 8/5/2）。Web/Mobile は 1/1 境界。参照ケースが必要な境界：1/1〜2/3 生まれ、各節入り日の前後、立春の年ごとの差 | 出典ルール MD-N01 PENDING。「九星気学／参考文献」フォルダの中身がコネクタから見えない |
| **Task 07 — 神社×九星×五行** | 神社側の項目は `element`・`kyusei`・`astro_elements`（出典なし）。読み手は H-4（`llm_adapter` は静的 import なし、0061・0105 の書き手を追加）。PR #3584 §3〜§8 | **TASK_07_ARCHITECTURE_DECISION = BLOCKED**（MD-N01・Task 06） |
| **Task 08 — CA-W12 実装準備** | 実装の前に必要なもの：承認済みの計算契約（境界規則）、出典にもとづく参照ケース、天文暦を使う場合のライセンス（Swiss Ephemeris の資料は Drive にあるが未採用）、ローカルテスト環境の不足（`appstoreserverlibrary`）、母艦判断 MD-E01〜E07・MD-N01・N07・N11 | CA-W12 の正本が見つからない |
| **Task 09 — UI 改修 v2** | 現在の消費者：Web Compass（`features/compass/CompassClient.tsx`）、Web Concierge の今月の方角、Web 神社詳細の compat 代替説明（F-05）、Mobile プロフィール・Compass。API の制約：Compass は `annual_monthly_kyusei_v1` のみ、日盤なし、九星気学の語は任意の補足、凶方位の語を使わない。**UI に出してはいけないもの：** 西洋占星術の結果、利用者の五行と神社の照合、生年月日とコンシェルジュ推薦の相性、神社の五行・九星（出典なし）、ライフパス数（正本なし） | Mobile は再開されていない |

---

## 19. 残っているブロッカー

| ブロッカー | 影響 | 区分 |
| --- | --- | --- |
| 九星気学の出典ルール（MD-N01）が未承認 | 教義・境界の正しさ、Task 06・07 | BLOCKED |
| CA-series（CA-W08〜W12）の正本が見つからない | Task 05・08 の範囲 | BLOCKED |
| 占星術 Matrix v1 が未採用（0/28）・独立レビュー PENDING | 西洋占星術のどの接続も | BLOCKED |
| Project Instructions v2.1・Common Execution Protocol の正本の場所 | 手順の正本確認 | UNVERIFIED |
| 本番の挙動（plan API の利用、compat・profile_signal の発生、表示条件） | F-01・F-02・F-05 の影響の大きさ | UNVERIFIED（読み取り専用の確認には別承認が必要） |
| ローカルの API テスト12件 | 契約テストの再確認 | UNVERIFIED（環境） |
| Mobile の実行時挙動 | F-04 | 静的確認のみ（再開は NOT_GRANTED） |

---

## 20. 検証結果と STOP

### 実施した検証

- `git fetch`・HEAD・作業ツリー・stash（29件）・open PR を確認（§2）。
- Drive：ルール目次・判断台帳・「役割の線引き」・占星術 handoff を読んだ。九星・CA・エンジン・Project Instructions を検索した（§3）。
- コード：domain・services・API ビュー・URL・管理コマンド・Web・Mobile の import と呼び出しを静的に追跡した（§4・§5）。
- ローカル実行：体系ごとの出力差（§7）、Seed の件数（§8 H-1）、既存テスト10ファイル（97 passed／12 failed は環境要因、§13）。
- 監査工程で変更したもの：無し（当時は scratchpad と共有ノートフォルダにレポートを置いただけ）。リポジトリへの変更は、この文書を追加する docs-only PR だけである。

### フェーズの状態

| フェーズ | 状態 |
| --- | --- |
| Preflight | COMPLETE |
| EFA-01 資産一覧 | COMPLETE |
| EFA-02 計算基盤 | COMPLETE（教義の当否は対象外、Task 06） |
| EFA-03 PR #3584 照合 | COMPLETE（本番挙動は UNVERIFIED） |
| EFA-04 アーキテクチャ・所有 | COMPLETE（境界は PROPOSED） |
| EFA-05 接続境界 | COMPLETE |
| EFA-06 依存・ライセンス | COMPLETE（性能・費用は UNVERIFIED） |
| EFA-07 個人データ | COMPLETE（ソースのみ） |
| EFA-08 テスト | PARTIAL（12件は環境要因で未実行） |
| EFA-09 再利用・不足 | COMPLETE |
| EFA-10 引き継ぎ | COMPLETE（参照のみ） |

**テスト結果の区別（再掲）：** 97件 PASS。12件 FAIL はすべて環境要因（ローカル `.venv` に `appstoreserverlibrary` が無い）で、テストの中身の失敗ではない。12件の契約は UNVERIFIED。**原典にもとづく参照テスト（SOURCE_BACKED_REFERENCE）は未整備**。

```
ENGINE_FOUNDATION_AUDIT = DOCS_PR_SUBMITTED
EFA-08 = PARTIAL
ENGINE_IMPLEMENTATION_APPROVAL = NOT_GRANTED
P0_FIX_IMPLEMENTATION = NOT_GRANTED
DOCS_PR_APPROVAL = GRANTED
TASK_05_EXECUTION = NOT_STARTED
TASK_06_EXECUTION = NOT_STARTED_BY_THIS_TASK
TASK_07_ARCHITECTURE_DECISION = BLOCKED
MOBILE_REACTIVATION = NOT_GRANTED
FINAL_ACTION = STOP
```

本書は docs-only PR（ブランチ `docs/engine-foundation-audit`）で保存する。P0 修正（F-01・F-05）の実装、エンジンの実装、下流タスクの実行は、それぞれ別の承認を待つ。

---

## 21. 追加の確認（2026-12-08、P0 引き継ぎ準備で確かめた事実）

監査の全面的なやり直しではなく、F-01・F-05 の範囲だけを追加で読んだ。基準は同じ `909bb988b`。

| # | 事実 | 区分 | 根拠 |
| --- | --- | --- | --- |
| S-1 | plan の生年月日は、並べ替え（`concierge_plan.py:506-516`）に加えて、説明 `attach_explanations_for_plan(birthdate=request_data.get("birthdate"))`（`:587-594`、生年月日は `:592`）にも渡る。説明側では `evidence.birthdate` に真偽値として載るだけで、五行の文（`GOGYOU_CONTEXT`）は、plan の推薦に `_explanation_payload` が通常無いため作られない（リクエストの `candidates` に利用者が含めた場合は別。生年月日とは無関係） | VERIFIED（コード） | `services/concierge_explanations.py:248-366・475-530` |
| S-2 | plan で生年月日を読む箇所は `request_data.get("birthdate")` の2か所だけ。`ConciergePlanRequestSerializer` は `birthdate` を宣言していない（生の `request.data` から読む） | VERIFIED | `concierge_plan.py:506・592`、`serializers/concierge.py:31` |
| S-3 | `wish`（願い）による加点は生年月日と別の入力で、MD-E01 の対象外 | VERIFIED（コード） | `concierge_plan.py:507`、`domain/match.py` |
| S-4 | Web の `/plan` は `{query}` だけを送るため、静的に読む限り 400 になる見込み（既存監査） | CITED | `shrine-recommendation-evidence-eligibility-audit-2026-11-01.md` §10.4 |
| S-5 | F-05 の合成ブロックは `page.tsx:428-451`。2026-03-23 の `7d9cdf839`（#993）から残っている | VERIFIED | `git log -L` |
| S-6 | `tid` なしで `ctx=concierge` の神社詳細を開くリンクを作るコードがある：`viewmodels/conciergeToShrineList.ts:198-206`（`threadId` が無いとき）、`components/shrine/ConciergeShrineCard.tsx:22`、`lib/nav/buildConciergeDetailHref.ts`（`tid` は任意）。→ F-05 は画面から到達し得る。実際にどの利用者で `threadId` が無くなるかは UNVERIFIED | VERIFIED（コード）／頻度 UNVERIFIED | 同左 |
| S-7 | `mode="compat"` が渡ると、ViewModel が「生年月日との重なりが強い」などの compat 文言を出す（`buildRecommendationReasonViewModel.ts:226-231・341-350`） | VERIFIED（コード） | 同左 |
| S-8 | `tid` ありの経路でも、保存済みの thread の `mode` が `compat` なら compat 文言になる（`pickModeFromThread`）。PR #3464（2026-11-12）より前に保存された thread にあり得る | HYPOTHESIS（保存データは見ていない） | `page.tsx:381` |
