# Drive・Repository・本番DBの正本管理とデータ構築責務の監査

> **Status: Audit / Historical**
>
> 2026-12-03 時点の読み取り専用監査の記録である。現在有効な仕様の正本ではない（`docs/core/fixed-rules.md:338` FR-HIST-02）。
>
> 本書は管理契約を作るための事実を集めるだけで、正本の変更・ファイルの移動・名称変更・削除・データ投入をしない。「将来の管理場所」「ディレクトリ構成」「AI共通ルール」「移行計画」はすべて候補であり、採否と時期は母艦が決める。MD-16〜MD-19 は PENDING のまま扱い、推測で決めない。

## 1. 結論

1. **正本の決まりはすでにある。ただし、ドライブ側の目次にしか書かれていない。**
   - `CLAUDE.md` とドライブ「ルールの目次」の「使い方」タブには、次の3つが書かれている。
     - 2026年11月以降にドライブで作った文書が最新である。
     - ドライブに対応文書が無いルールは、リポジトリのものが有効である。
     - 7月以前のドライブ文書は、当時の `docs/` の写しである。
   - リポジトリの横断ルール（`docs/core/fixed-rules.md`）には、ドライブへの言及が無い。
   - `docs/` のうち監査記録以外でドライブに触れているのは4文書だけである。
2. **ドライブの資産は65件（KAMIMUSUBI フォルダ60件＋マイドライブ直下5件）。目次に登録されているのは約20件。**
   - 神社データの中心である「神社のDB」（1,362社）は、目次に行が無い。
   - 「Position Evidence Pilot」「歴史fact53候補」は KAMIMUSUBI フォルダの外にある。
3. **データ構築の正本は、工程ごとに置き場所が分かれている。**
   - 収集と調査：ドライブ（神社のDB、東京10地域の選定）
   - 同定・取り込み形式・本番投入：リポジトリ（Candidate Master、Seed、取り込みコマンド、ゲート契約）
   - 登録済みデータ：本番DB
   - 1,500社という目標値と進捗は、ドライブの集計タブにしか無い。リポジトリのロードマップ（`docs/core/roadmap.md`）には、データ構築の軸が無い。
4. **AI向けの指示ファイルは `CLAUDE.md` だけ。** `AGENTS.md`・Cursor Rules・`.cursorrules`・Copilot 指示は存在しない。
   - Codex は監査記録の中で実行役として何度も登場するが、Codex 用のルールファイルは無い。
   - ドライブには Claude Code 向けの指示書が2組あり、それぞれ Google ドキュメント版と `.md` 版が並んでいる。
5. **重複・食い違いは24件。** 目次自身の「重なり・食い違い」タブの7件に、本監査で見つけた17件を加えた（Table D）。
   - 大きいものは次の4つ。
     - ドライブの神社 `id` と本番 `Shrine.id` のずれ
     - 確認状態の語彙の違い
     - `docs/audit/README.md` の索引が91文書分しかない（実際は717文書）
     - 7月以前の写しがドライブに残っている

---

## 2. Phase 0 — 基準

| 項目 | 内容 | 根拠・取得日時 |
| --- | --- | --- |
| 基準コミット | `39e83b4548ece0385f588c2d37bb30262819b419`（origin/develop、2026-12-03 09:38 JST） | `git fetch origin develop` |
| PR #3568 | マージ済み（2026-12-03 00:36:56 UTC） | GitHub API |
| PR #3569 | マージ済み（2026-12-03 00:37:14 UTC） | GitHub API |
| 作業ツリー・stash | 未コミットのファイルなし、stash なし。他ブランチには触れていない | `git status`・`git stash list` |
| 作業ブランチ | `audit/data-governance-source-of-truth`（新規） | — |
| CLAUDE.md | 34行。最終更新 2026-11-14 | `git log -- CLAUDE.md` |
| ルールの目次 | 「目次」「重なり・食い違い」「使い方」の3タブ。最終更新 2026-12-02 11:19 UTC | ドライブ `1Om1otUh…` |
| Product Philosophy v2 | ドライブ正本 2026-12-02、写し `docs/core/product-philosophy.md`（同期日 2026-12-02） | 写しの「同期情報」 |
| 承認済み事項 | MD-06 = SCOPED、MD-11 = HISTORICAL_ONLY、MD-12 = DUAL_MOTIVATION を維持 | — |
| ドライブの読み取り | 2026-12-03 09:45 JST に一覧を取得。中身は目次・7月の写しの精査・神社のDB・東京10地域・Position Pilot だけを開いた（他はタイトルと更新日時のみ） | Drive API |
| 本番DB | 本書では新たに読んでいない。件数は PR #3569（`docs/audit/database-population-readiness.md`）の集計を再利用 | — |

---

## 3. Phase 1 — Google Drive Inventory

### Table A — Google Drive Inventory

URL はすべて `https://docs.google.com/…/d/<ID>`（PDF・JSON・フォルダは `https://drive.google.com/…/<ID>`）。ID の先頭8文字で示す。フォルダの「K」は KAMIMUSUBI フォルダ（`1dCqXrbS…`）、「R」はマイドライブ直下。

分類の付け方：

- 目次の「状態」列に書かれているものはそれに従った（正本／旧版／草案）。
- 7月以前の文書は、目次の「使い方」タブと「7月の写しの精査」に従って「写し」にした。
- それ以外はタイトルから判断した「推定」であり、中身は確認していない。

#### A-1 方針・ルール

| ファイル名 | ID | フォルダ | 更新（UTC） | 内容・責務 | 分類 | 承認状態 | 目次 | 対応するリポジトリ文書 | 重複・矛盾 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| KAMI MUSUBI ルールの目次 | `1Om1otUh` | K | 12-02 | ルールの置き場所と新旧の一覧 | 正本（索引） | — | 自身 | `CLAUDE.md` が参照 | D-06・D-07 |
| KAMI MUSUBI — Product Philosophy v2 | `1rXkJmnU` | K | 12-02 | プロダクト思想 | 正本 | 母艦承認 2026-12-02 | あり | `docs/core/product-philosophy.md`（写し） | D-15 |
| インバウンド向け神社選定・情報設計ルール v1.1 | `1Yqu91rq` | K | 12-02 | 海外向けの推薦方針 | 正本 | 最新 | あり | なし（D-06） | D-02・D-05・D-07 |
| 海外市場向け推薦機能拡張 指示書 v1.1 | `1w9yV32M` | K | 11-29 | travel モード・興味6分類 | 正本 | 最新 | あり | `domain/travel_inputs.py`（写し） | D-01・D-02 |
| 英語版の特徴語と10社の当てはめ表 | `1z704jFs` | K | 11-29 | 英語の特徴語の語彙と当てはめ | 正本 | 最新 | あり | `domain/feature_words_en.py`、特徴語シード（写し） | D-03・D-05 |
| インバウンド向け・旅行パスの方針 | `1-WzHXud` | K | 11-30 | 課金の売り分け | 正本 | 最新 | あり | 課金コード | D-01・D-16 |
| 神社に付けている語の一覧（2026-11-14 本番） | `1QeEPGV6` | K | 11-18 | 英語表示の訳語、ご利益タグの出典の決まり | 正本 | 最新 | あり | コードへの反映はまだ（目次） | — |
| 相談の種類を取る辞書の決まり | `1ZTVU2Gc` | K | 11-22 | need_tag の辞書の決まり | 正本 | 記載なし | あり | `domain/need_tags.py`（写し） | — |
| DB登録候補判定ルール v1.3（正式） | `1i0YD1fI` | K | 11-24 | 見どころ・周辺スポット等の登録候補の判定 | 正本 | 最新（母艦承認 11-24） | あり | `docs/product/shrine-nearby-spot-spec.md` | — |
| 文章と見どころの選定・表現ルール v1.0（案） | `1yE1ly-6` | K | 11-27 | 文章・見どころの書き方 | 草案 | 案（作成中） | あり | `ShrineHighlightSection.tsx` ほか | — |
| コンシェルジュとコンパスの役割の線引き | `1YNFhYzZ` | K | 11-25 | 機能の責務境界 | 正本 | 最新 | あり | `docs/core/concierge-spec.md` ほか | — |

#### A-2 データ・判定・作業記録

| ファイル名 | ID | フォルダ | 更新（UTC） | 内容・責務 | 分類 | 承認状態 | 目次 | 対応するリポジトリ資産 | 重複・矛盾 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 神社のDB | `1v6bLXuM` | K | 12-01 | 神社1,362社・祭神と由緒1,344件・方位監査・新潟パイロット・都道府県の目標など24タブ | 未分類（実質は調査データの正本。正本と定めた記録は無い） | UNVERIFIED | **なし** | Base Seed（133社）、Candidate Master | D-08・D-09・D-10・D-11 |
| 東京10地域の神社の選定（2026-11-26） | `10Vq_86c` | K | 12-01 | 東京の地域別の選定と Gate の到達状況（21タブ） | 監査記録・作業記録（推定） | UNVERIFIED | メモ欄で参照 | `docs/knowledge/shrine-expansion-priority-policy.md` §7A | D-09 |
| 東京10地域 Position Evidence Pilot（2026-11-30） | `1TFEMTQJ` | **R** | 11-30 | 7社の座標の根拠 | 監査記録（推定） | 全社 HOLD（母艦レビュー待ち） | なし | `docs/knowledge/shrine-position-contract.md` | D-12 |
| 歴史fact53候補 人間承認チェック | `1qqkExVR` | **R** | 11-23 | 歴史の事実の候補の承認 | 作業記録（推定） | UNVERIFIED | なし | — | D-12 |
| 明治神宮 見どころ下書きと判定（2026-11-26） | `14SmhYbQ` | K | 11-27 | 見どころの判定 | 作業記録 | — | メモ欄で参照 | 本番の見どころ | — |
| 乃木神社 DB登録候補の判定（2026-11-23） | `1dPnW6VQ` | K | 11-25 | 見どころの判定 | 作業記録（推定） | UNVERIFIED | なし | 本番の見どころ | — |
| 乃木神社 判定シート v1.3 更新報告（2026-11-25） | `1Xy9_dmE` | K | 11-25 | 判定シートの更新報告 | 監査記録（推定） | UNVERIFIED | なし | — | — |
| 見どころ下書き（乃木神社）／（花園神社） | `13hSZ9n2`・`1-wHVS5A` | K | 11-25・11-23 | 見どころの下書き | 草案（推定） | UNVERIFIED | なし | — | — |
| 乃木神社 見どころ取り込み経路 監査レポート | `1c5e20KT` | **R** | 11-23 | 見どころの取り込み経路の監査 | 監査記録（推定） | UNVERIFIED | なし | 見どころの取り込みコマンドは無い（PR #3569） | D-12 |
| 周辺歴史スポット PR-0 報告（2026-11-24） | `18FPGA1P` | K | 11-24 | 周辺スポットの事前報告 | 監査記録（推定） | UNVERIFIED | なし | `shrine-nearby-spot-spec.md` | — |
| 場所ごとの物差しの試算（2026-11-23） | `1J3bFinI` | K | 11-23 | 推薦の候補範囲の試算 | 監査記録 | — | メモ欄で参照 | `concierge_adaptive_radius.py` | — |
| 烏森神社 出典検証・由緒差分記録（2026-11-08） | `1g7ynVid` | K | 11-08 | 1社の出典検証 | 監査記録（推定） | UNVERIFIED | なし | 本番の由緒 | — |
| 7月の写しの精査（2026-11-14） | `1Y8Tx-iF` | K | 11-14 | ドライブの7月以前の文書と今のリポジトリの比較 | 監査記録 | — | なし（「使い方」の根拠） | — | D-13 |
| 参拝記録（新宿エリア） | `1i7h5_FB` | K | 11-23 | 現地調査の記録 | 作業記録（推定） | — | なし | — | — |
| 削除前の控え_長太稲荷神社・給田六所神社 | `1T6RZryU` | K | 11-12 | 削除した2社の控え（JSON） | 監査記録 | — | メモ欄で参照 | `domain/removed_shrines.py` | — |
| claude_code_instructions_display_terms_en.md／指示書（Claude Code 用）：英語の表示用の訳語 | `1Um2Q9bj`・`1P2x_nT3` | K | 11-17・11-18 | Claude Code への作業指示 | 作業記録 | — | なし | 該当PR | D-18 |
| claude_code_instructions_overseas_order.md／指示書（Claude Code 用）：海外版の前に出す順番 | `1moMJZ0x`・`1LUXhbZf` | K | 11-14・11-14 | 同上 | 作業記録 | — | なし | 該当PR | D-18 |

#### A-3 7月以前の写し

| ファイル名 | ID | 更新（UTC） | 元になったリポジトリ文書（「7月の写しの精査」より） | 分類 | 精査の結論 |
| --- | --- | --- | --- | --- | --- |
| CORE | `1OTVLVpu` | 11-14（中身は 07-18 時点） | `docs/core/README.md`、`recommendation-readiness.md` | 写し | 今の決まりと矛盾あり。差し替え対象 |
| 知識/knowledge | `1SFDJdr6` | 11-14 | `docs/knowledge/` の7文書 | 写し | 3文書は 11-14 に差し替え済み（目次） |
| product/製品 | `1JNt9vU0` | 11-14 | `docs/product/` の3文書 | 写し | README の差し替え対象 |
| 分析/analytics | `1spU8Snr` | 11-14 | `docs/analytics/` の2文書（元が Archive） | 写し | 決まりとしては読まない |
| KAMI MUSUBIの中核設計 | `1IvG6_nb` | 11-14 | 当時の README と知識の下書き | 写し（下書き） | 使わない |
| 「意味レイヤ設計」 | `1Bx_w73l` | 11-14 | `docs/product/` の9文書 | 写し | 使わない |
| README/AI参拝ナビ（MVP）統合ドキュメント | `1cXGGCnJ` | 11-14 | ルート `README.md` | 写し | 差し替え対象 |
| audit/監査 | `1IP5JrBN` | 11-14 | `docs/audit/` 約30本 | 写し（監査記録） | 決まりとしては読まない |
| 監査 | `1nlRhd1S` | 11-14 | Concierge Input Unification Audit（リポジトリの履歴に無い） | 監査記録 | audit/監査と同じ扱い |
| Root Documents Classification Audit | `1ow7b5Wa` | 11-14 | `docs/audit/root-docs-classification-audit.md` | 写し（監査記録） | audit/監査と同じ扱い |

7月以前の写しは11月14日に一斉に更新日時が変わっている。差し替え済みかどうかは「知識/knowledge」の3文書（目次の記載）以外、本監査では確認していない。

#### A-4 事業・運営・開発の個別記録（神社データ・ルールの対象外）

| まとめ | ファイル | 分類 | 目次 |
| --- | --- | --- | --- |
| 事業・融資 | 事業計画書（投資家向け）`1oDFDKsC`・（銀行融資向け）`1oEnS3Vl`、投資家向け成長説明資料.pdf `10ziXtVo`、事業計画補足資料.pdf `1txRFKyh`、運営費・利用者別コスト試算 `142zSTAu`、月額契約_必要資金試算 `1eTjbbLh`、創業計画書_記入案（R）`1-rMVv4i`・`1f1fpoNl` | 未分類（事業資料） | なし |
| 開発の確認記録 | PR3459_状態と確認 `1Oa1jwaj`、PR3442_表示確認 `1vz3Y34n`、node22_方針比較 `1ZLVcCQY`、mobile_SDK58更新_報告 `1gZOcCe2`、mobile_動作確認_SDK58計画 `14V69uMJ`、posthog_退会確認_結果 `1Rg3PCCH`、posthog_退会対応_確認タスク `1DK92OJD`、posthog_退会時reset_実装報告 `1EcB7iYv`・`149dbMwl` | 監査記録（推定） | なし |
| 運用・セキュリティ | Google費用の守り_設定まとめ `1NO429XI`、SPH-21-C Supabase Data API変更前設定記録 `1dBLvGOM`、SPH-21-D Q5 非公開監査報告への訂正追補 `1WQ3Ij2m`、フォルダ「security（非公開）」`1xGWDOtX`（中身は開いていない） | 監査記録（推定） | なし |
| テスト利用者 | KAMI MUSUBI Test User Registry `1nOWHTUq` | 未分類。認証情報を含む可能性があるため中身は開いていない | なし |
| SNS・広報 | 文章投稿確認シート `1tld248b`、SNS紹介画像プロンプト `1PRfoTyb`、海外向けQ&A投稿タイトル・スケジュール（R）`13qdSnim` | 未分類 | なし |

---

## 4. Phase 2 — Repository Inventory

### Table B — Repository Inventory

| 対象 | 実在 | 責務 | 正本か | 参照元 | 更新条件 | ドライブとの対応 | 根拠 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `CLAUDE.md` | あり（34行） | 応答ルール、ルールの正本はドライブの目次、新旧の決まり、作業の決まり | AI作業ルールの正本（リポジトリ内で唯一） | Claude Code が自動で読む | 記載なし | 目次を入口に指定 | `CLAUDE.md:1-34` |
| `AGENTS.md` | **なし** | — | — | — | — | — | `git ls-files` |
| Cursor Rules（`.cursor/`・`.cursorrules`・`*.mdc`） | **なし** | — | — | — | — | — | 同上 |
| その他のAI指示（Copilot・Gemini 等） | **なし** | — | — | — | — | — | 同上 |
| `README.md` | あり（539行） | 概要・起動手順・機能一覧 | Reference（入口） | `readme-guard.yml` で保護 | — | 7月の写し（A-3） | 26行目に占星術等の補助シグナル記述（D-17） |
| `docs/README.md` | あり | docs 全体の入口 | 索引 | — | — | — | — |
| `docs/core/`（19文書） | あり | システム構造・横断ルール・推薦の原則 | Active 17・Reference 2・Status なし 1 | `docs/core/README.md` が索引 | `FR-GOV-04`（索引を同じPRで同期） | 7月の写し「CORE」、Product Philosophy v2 の写し | `docs/core/fixed-rules.md:112` |
| `docs/core/fixed-rules.md` | あり | 横断の固定ルール。正本の優先順位（`FR-GOV-02`） | 正本 | 各文書 | ルール変更手順あり | **ドライブへの言及なし**（D-14） | `:50-120` |
| `docs/core/roadmap.md` | あり（487行） | 開発フェーズ（Visit Flow・Reflection・Premium ほか） | 正本 | — | 2026-11-25 最終更新 | データ構築の軸・1,500社の記述なし（D-20） | `grep` |
| `docs/core/architecture.md` | あり（447行） | 全体構造 | 正本 | — | — | Product Philosophy v2 を参照 | — |
| `docs/core/README.md` | あり | Core の読む順番・分類 | 索引 | — | — | `product-philosophy.md` の記載なし（D-15） | — |
| `docs/knowledge/`（21文書） | あり | 神社の知識・推薦の候補条件・ゲート契約・位置の契約 | Active 3・Reference 1・Status 表記なし 11（独自の書式を含む） | `docs/knowledge/README.md` | — | 7月の写し「知識/knowledge」 | `grep "Status:"` |
| `docs/product/`（52文書） | あり | 製品仕様 | Active 30・Reference 12・なし 3 | `docs/product/README.md` | — | 7月の写し「product/製品」 | 同上 |
| `docs/audit/`（.md 717、サブディレクトリ含め776ファイル） | あり | 時点つきの監査記録 | 正本ではない（`FR-HIST-02`） | `docs/audit/README.md`（**91文書分のみ索引**、D-21） | — | 7月の写し「audit/監査」 | `docs/audit/README.md:5` |
| `docs/openapi.yaml`・`docs/core/openapi-contract-governance.md` | あり | API 契約 | 正本（Active） | — | 契約文書の手順 | なし | — |
| `backend/temples/data/` | あり | Base Seed（133社）、Knowledge Seed（27ファイル）、特徴語シード、Candidate Master、同定マニフェスト、places seed、`wish_map.yaml`、ops／runtime_rollout の控え | 取り込みの入力 | 取り込みコマンド | Seed の契約ごと | 特徴語シードはドライブ当てはめ表の写し。Base Seed・Knowledge Seed と神社のDBの関係は定義なし（D-08） | PR #3569 Table C |
| 取り込みコード | あり（管理コマンド42、うち取り込み系 `import_shrines_seed`・`import_shrine_knowledge`・`import_feature_words_en`・`bootstrap_production_data` ほか） | Seed → 本番 | 正本（コード） | 目次（`import_shrines_seed.py` を正本として登録） | PR | — | PR #3569 Table E |
| Seed Schema | あり | Knowledge Seed 1.1〜1.3（`services/knowledge_seed.py`）、特徴語シードの版、Base Seed は配列 | 正本（コード） | — | — | なし | 同上 |
| Model・Migration | あり（temples の Migration 126） | DB 構造 | 正本（コード） | — | PR＋Migration | なし | `ls backend/temples/migrations` |

---

## 5. Phase 3 — Source of Truth Matrix

### Table C — Source of Truth Matrix

「現在の正本」は既存の記録（目次・CLAUDE.md・各文書の Status）から読めるものだけを書いた。「将来の管理場所の候補」は選択肢であり、決定ではない。

| 情報種別 | 現在の正本 | 写し・関連 | 管理状態 | 将来の管理場所の候補 | 根拠 |
| --- | --- | --- | --- | --- | --- |
| プロダクト方針 | ドライブ Product Philosophy v2 | `docs/core/product-philosophy.md`（同期ヘッダつき） | 同期済み（12-02） | 現状維持 | 目次47行目、写しの同期情報 |
| 神社の選定基準 | リポジトリ `shrine-expansion-gate-contract.md`・`shrine-expansion-priority-policy.md`（目次で「有効」）、海外向けはドライブ インバウンド v1.1 | — | 2系統。関係は未記載（目次の食い違い7） | 未決 | 目次 |
| 神社調査データ | **定めた記録なし**。実態はドライブ「神社のDB」 | Base Seed、Candidate Master | 目次に未登録 | ドライブ（調査）＋リポジトリ（取り込み入力）の分担を定める案など | Table A |
| 祭神・歴史・由緒 | 登録済みは本番DB（取り込み元は Knowledge Seed）。調査段階はドライブ「神社詳細」 | — | 語彙・出典の形式・ID が不一致（PR #3569） | 未決（MD-18） | PR #3569 §6.1 |
| 出典 | 本番 `ShrineKnowledgeSource`（Seed 経由）。調査段階はドライブのメモ欄と「Knowledge出典」タブ | — | 構造化は40事実分のみ | 未決 | 同上 |
| 特徴語 | ドライブ当てはめ表 | `feature_words_en.py`、特徴語シード | ドライブ先・コードは手で反映 | 現状維持 | 目次 |
| 見どころ | 判定ルールはドライブ v1.3、公開判定はコード `highlight_publication.py`、データは本番DB | ドライブの下書き・判定シート | 取り込みコマンドなし（管理画面と推定） | 未決 | 目次、PR #3569 |
| 周辺歴史スポット | ドライブ v1.3 第9章＋`docs/product/shrine-nearby-spot-spec.md` | — | モデル未実装 | 現状維持 | 目次 |
| 神社同定 | リポジトリのゲート契約 G1、`resolve_shrine`、Candidate Master | ドライブの神社 `id`、同定マニフェスト | 正本が一つに決まっていない（MD-16） | 未決（MD-16） | PR #3569 |
| Position Gate | `docs/knowledge/shrine-position-contract.md`、`canonical-anchor-adjudication-procedure.md` | ドライブ Position Pilot（R直下） | 本番の代表位置テーブルは0行 | 未決 | PR #3569 A-3b |
| Evidence Gate | コード `services/evidence_gate.py`、`docs/knowledge/shrine-knowledge-contract.md` | — | 稼働中 | 現状維持 | 目次 |
| Publication Gate | コード `services/highlight_publication.py`、`docs/audit/highlights-publication-gate.md` | — | 稼働中 | 説明文書が audit 配下にある点は検討余地 | 目次 |
| データ投入契約 | 取り込みコマンドのコード、`docs/audit/knowledge-production-import-*.md` | — | 契約が audit 配下に散らばる | `docs/knowledge/` などへの集約案 | PR #3569 Table E |
| Seed | `backend/temples/data/` | ドライブ（特徴語の当てはめ表など） | 特徴語以外はドライブとの対応なし | 未決 | Table B |
| Model・Migration | コード | — | — | 現状維持 | — |
| API契約 | `docs/openapi.yaml`、`openapi-contract-governance.md` | — | — | 現状維持 | — |
| 母艦判断 | 決定済みはドライブの目次の行と各文書、PENDING の一覧は監査報告書の MD 表 | — | 一つの台帳が無い | 台帳の置き場所を定める案（MD-22） | Table H |
| 監査報告 | `docs/audit/`（正本ではない記録） | ドライブの監査系シート | README の索引が91文書分のみ | 現状維持＋索引の更新 | `docs/audit/README.md` |
| データ構築進捗 | **定めた記録なし**。実態はドライブ「神社のDB」の集計タブ | PR #3569 の集計 | 集計タブとシート1が不一致（1,335／1,362） | 未決（MD-17・MD-21） | PR #3569 |
| AI作業ルール | `CLAUDE.md` | ドライブの Claude Code 向け指示書（作業単位） | Claude 以外の指示ファイルなし | 共通ルール＋各AIの薄い入口（候補、§8） | Table B |

---

## 6. Phase 4 — Data Growth Responsibility

### Table E — Data Growth Responsibility Matrix

件数は PR #3569 の集計（本番 2026-12-02 13:31 UTC ほか）を再利用した。「担当候補」は既存の記録から読める役割で、決定ではない。

| 工程 | 入力元 | 出力先 | 既存契約 | 担当候補 | 承認条件（既存の記録） | 未決事項 | 重複管理のリスク |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. データ収集 | 公式サイト、神社庁、公的調査 | ドライブ 神社のDB（1,362社） | ゲート契約 §3 G0、優先順位の方針 §7A | えつこさん（調査）、AI（下書き） | 地域の絞り込みは目次で決定済み（2026-11-26） | 神社のDBを正本とするか | 神社のDB と Candidate Master の両方に候補が載る |
| 2. 神社同定 | 神社のDB、神社庁の掲載 | Candidate Master、同定マニフェスト | ゲート契約 §4 G1、`resolve_shrine` | AI（照合）、母艦（例外の判断） | 東京は神社庁の掲載を IDENTITY_SOURCE=STRONG とみなす（目次） | 同定の正本（MD-16） | ドライブの `id` と本番 `Shrine.id` が別 |
| 3. 知識の構造化 | 神社のDB「神社詳細」 | Knowledge Seed、特徴語シード | Knowledge Seed 1.1〜1.3、`shrine-knowledge-contract.md` | AI（変換）、えつこさん（確認） | — | 確認状態の対応（MD-18）、出典の構造化の規則 | 同じ事実がドライブと Seed に別の形で残る |
| 4. 検証 | Seed、出典 | 判定シート、乾燥実行の結果 | G2・G3・G4、`--validate-only`・`--dry-run`、DB登録候補判定ルール v1.3 | AI（検証）、母艦（判定） | 「登録候補は本番DB投入・公開許可ではない」（v1.3） | 量に対して手順が足りるか | 判定がドライブのシートとリポジトリの監査記録に分かれる |
| 5. 本番登録 | 検証済み Seed | 本番DB（131社） | 取り込みコマンド、`ProductionDataBootstrapRun` | 母艦の承認のもと実行 | 本番投入は別承認（v1.3、実行記録） | 自動化（MD-19）、取り消し手順 | 管理画面での直接編集と Seed がずれる |
| 6. 公開 | 本番DB | Web・Mobile の画面 | Evidence Gate、見どころの公開5条件、推薦の候補条件 | Backend の判定（自動） | 各公開判定 | 1,500社の数え方（MD-17）、知識の無い神社の扱い（MD-14） | 文書とコードで公開条件の記述が二重 |
| 7. 更新・保守 | 公式サイトの変化、利用者の申請 | 本番DB、Seed、ドライブ | ご利益タグの出典の決まり（ドライブ）、削除の決まり（`removed_shrines.py`） | 未決 | 削除前の控えをドライブに置く（目次） | 再確認の周期、修正の起点（ドライブか本番か） | Base Seed の取り込みが本番の値を上書きする（PR #3569 R-05） |

---

## 7. Phase 5 — AI Governance

### Table F — AI Governance Matrix

| AI | 既存のルールファイル | ドライブ正本への参照方法 | 正本と写しの区別 | 正本にアクセスできない場合 | ルール更新時の同期 | 根拠 |
| --- | --- | --- | --- | --- | --- | --- |
| Claude（Claude Code） | `CLAUDE.md` | 目次を読む（Drive コネクタ） | `CLAUDE.md` に新旧の決まりあり | 「作業を始める前にその旨を伝え、必要な内容をもらう」 | 「ドライブを先に直し、コードは手で反映」「目次に1行足す」 | `CLAUDE.md:14-34` |
| Codex | **なし**（`AGENTS.md` なし） | 記載なし | 記載なし | 記載なし | 記載なし | 監査記録に実行役として登場（例：`docs/audit/beta-core-flow-e2e-audit.md`） |
| Cursor | **なし**（Rules なし。`.vscode/` のみ） | 記載なし | 記載なし | 記載なし | 記載なし | `git ls-files` |
| ChatGPT | リポジトリ内になし | UNVERIFIED（リポジトリ外の設定は確認できない） | UNVERIFIED | UNVERIFIED | UNVERIFIED | 監査記録に名前が出る（例：`docs/audit/knowledge-base-refactoring.md`） |

| 観点 | 現状 | 根拠 |
| --- | --- | --- |
| 指示内容の重複 | `CLAUDE.md` の新旧の決まりと、目次の「使い方」タブがほぼ同じ内容を2か所に持つ | `CLAUDE.md:19-27`、目次「使い方」 |
| 作業単位の指示 | ドライブの Claude Code 向け指示書が、同じ内容の Google ドキュメント版と `.md` 版で2組ある | Table A（D-18） |
| リポジトリ内の横断ルール | `fixed-rules.md` は AI 向けではなく文書・実装の横断ルール。ドライブへの言及が無い | D-14 |
| AI間の責務 | 記録された責務分担は無い。監査記録からは、Codex が実装・検証、Claude が監査・文書という使われ方が読めるが、決まりではない | 監査記録 |

### 7.1 AI共通ルールの設計候補（作成はしない）

| 候補 | 内容 | 利点 | 欠点 |
| --- | --- | --- | --- |
| F-1 共通ルール1枚＋各AIの薄い入口 | 共通ルールを1か所（例：リポジトリの `docs/core/` かドライブ）に置き、`CLAUDE.md`・`AGENTS.md`・Cursor Rules は「共通ルールを読む」と停止条件だけを書く | 更新が1か所で済む | 共通ルールの置き場所を決める必要（MD-20） |
| F-2 各AIのファイルに同じ内容を書く | `CLAUDE.md` の内容を `AGENTS.md` 等に複製 | 各AIが単独で完結 | 複製のずれ（`FR-GOV` の考え方に反する） |
| F-3 ドライブの目次だけを正本にする | 各AIのファイルは目次の URL と停止条件だけ | ドライブ先の運用と一致 | ドライブにアクセスできないAI・環境では止まる |

どの候補でも、次の5つは既存の `CLAUDE.md` から引き継げる。

- 正本の場所
- 新旧の決まり
- アクセスできないときの停止
- 推測で決めない
- 変更の順序（ドライブ → 目次 → コード）

---

## 8. Table D — Duplicate & Conflict Register

| ID | 内容 | 場所 | 種類 | 出典 | 状態 |
| --- | --- | --- | --- | --- | --- |
| D-01 | 課金の前提が食い違う（指示書は月額前提、旅行パスの方針は旅行パス） | 指示書 v1.1／旅行パスの方針 | 矛盾 | 目次「重なり・食い違い」1 | 既存の記録 |
| D-02 | 進み具合の記述が古い | ルール v1.1／指示書 v1.1 | 古い記述 | 同 2 | 既存の記録 |
| D-03 | 当てはめ表のタイトルが「10社」のまま（実際は38社） | 当てはめ表 | 名称のずれ | 同 3 | 既存の記録 |
| D-04 | `visit_preference.py` の説明文と `extra_condition_tags.py` が合わない | コード | 矛盾 | 同 4 | 既存の記録 |
| D-05 | 「出典は神社の公式サイトのみ」が2か所に書かれている | ルール v1.1／当てはめ表 | 重複 | 同 5 | 既存の記録 |
| D-06 | リポジトリ（監査記録を除く）からインバウンド向けルールへの参照が無い | `docs/` | 参照切れ | 同 6 | 既存の記録 |
| D-07 | 「出すかどうか」の決まりが2つあり、関係が書かれていない | ルール v1.1／推薦の候補条件 | 未整理 | 同 7 | 既存の記録 |
| D-08 | 神社のDB（1,362社）が目次に無い。Base Seed・Candidate Master との関係も記録が無い | ドライブ／リポジトリ | 未登録 | 本監査 | 確認済み |
| D-09 | ドライブの神社 `id` と本番 `Shrine.id` が別の番号体系（例：129） | 神社のDB／本番 | ID の不一致 | PR #3569 R-01 | 確認済み |
| D-10 | 確認状態の語彙の違い（`verified`／`source_checked` と `source_confirmed`／`reviewed`） | 神社のDB／DB | 語彙の不一致 | PR #3569 §6.1 | 確認済み |
| D-11 | 神社のDB の集計タブ（1,335）とシート1（1,362）が合わない | 神社のDB | 数値の不一致 | PR #3569 R-12 | 確認済み |
| D-12 | KAMI 関連の4ファイルが KAMIMUSUBI フォルダの外（マイドライブ直下）にある | ドライブ | 置き場所 | Table A | 確認済み |
| D-13 | 7月以前の写しがドライブに残り、今の決まりと矛盾する記述を含む | ドライブ | 古い写し | 「7月の写しの精査」 | 確認済み（差し替え状況は一部のみ確認） |
| D-14 | `fixed-rules.md` にドライブ正本の決まりが無く、`CLAUDE.md` にだけある | リポジトリ | 正本の決まりの所在 | 本監査 | 確認済み |
| D-15 | `docs/core/README.md` に `product-philosophy.md` の記載が無い | リポジトリ | 索引の漏れ | 2026-12-02 の Phase C 指示書で指摘、本監査で再確認 | 確認済み |
| D-16 | 目次「課金」行のメモ「Web の実装はまだ」が、2026-11-30 の実装と食い違う | 目次 | 古い記述 | `docs/audit/domestic-inbound-parity-audit.md` P-20 | 確認済み |
| D-17 | README に生年月日・誕生日の記述が残ると7月の精査が指摘。2026-12-02 に一部を削除したが、占星術等の補助シグナルの記述は残る | `README.md:26` | 古い記述 | 「7月の写しの精査」、本監査 | 確認済み |
| D-18 | Claude Code 向け指示書が、Google ドキュメント版と `.md` 版の2組ずつある | ドライブ | 重複 | Table A | 確認済み |
| D-19 | 「posthog_退会時reset_実装報告」が同名で2件、「創業計画書_記入案」が同名で2件 | ドライブ | 重複 | Table A | 確認済み（中身の差は未確認） |
| D-20 | ロードマップにデータ構築の軸・1,500社の記述が無い。目標はドライブにのみある | `docs/core/roadmap.md`／神社のDB | 未記載 | 本監査 | 確認済み |
| D-21 | `docs/audit/README.md` は「91文書のnavigation」と書くが、実際は717文書 | リポジトリ | 索引の古さ | `docs/audit/README.md:5` | 確認済み |
| D-22 | `docs/knowledge/` の21文書のうち11文書に `Status:` の表記が無い | リポジトリ | 分類の欠け | `grep` | 確認済み（独自の書式で状態を書く文書がある可能性） |
| D-23 | データ投入の契約・実行記録が `docs/audit/` に散らばり、現行契約と記録の区別がつきにくい | リポジトリ | 置き場所 | PR #3569 Table E | 確認済み |
| D-24 | 決定済みの母艦判断は目次と各文書、PENDING は各監査報告書の表にあり、一つの台帳が無い | ドライブ／リポジトリ | 台帳の欠け | 本監査 | 確認済み |

---

## 9. Table G — Proposed Directory Structure（候補）

移動・名称変更は行わない。採るかどうかは母艦が決める（MD-21）。

### 9.1 ドライブ（KAMIMUSUBI フォルダ）の候補

```text
KAMIMUSUBI/
├── 00_目次（ルールの目次）
├── 01_方針（Product Philosophy、線引き、旅行パスの方針）
├── 02_ルール（インバウンド v1.1、指示書 v1.1、DB登録候補判定 v1.3、文章と見どころのルール、辞書の決まり）
├── 03_データ（神社のDB、特徴語の当てはめ表、語の一覧）
├── 04_判定・作業記録（東京10地域、見どころ下書き・判定、Position Pilot、歴史fact候補）
├── 05_監査記録
├── 06_AI作業指示（Claude Code 向け指示書）
├── 90_写し・旧版（7月以前の写し）
└── 99_事業・運営（事業計画、融資、費用、SNS）
```

### 9.2 リポジトリの候補

```text
docs/
├── core/            現状維持（横断ルール。ドライブ正本の決まりを fixed-rules に足す案は MD-20）
├── knowledge/       現行契約。データ投入の現行契約を audit から移す案（D-23）
│   └── data-growth/ 工程ごとの契約・進捗の入口を置く案（MD-21）
├── product/         現状維持
└── audit/           記録のみ。README の索引を更新する案（D-21）
backend/temples/data/ 現状維持（Seed は取り込みの入力）
```

---

## 10. Table H — Mother Ship Decision Register

### 10.1 既存の母艦判断（本監査に関係するもの）

| MD | 内容 | Status | 根拠 |
| --- | --- | --- | --- |
| MD-06・MD-11・MD-12 | Product Philosophy v2 | 承認済み（2026-12-02） | 目次47行目 |
| MD-09 | 文化データ整備計画 | PENDING | `docs/audit/domestic-inbound-parity-audit.md` |
| MD-14 | 文化データの公開判定 | PENDING | 同上 |
| MD-15 | 英語版の提供範囲（追加提案） | PENDING | 同上 |
| MD-16 | 神社の同定の正本 | PENDING（2026-12-03 レビューで維持） | `docs/audit/database-population-readiness.md` |
| MD-17 | 1,500社の数え方 | PENDING（同上） | 同上 |
| MD-18 | 確認状態の対応規則 | PENDING（同上） | 同上 |
| MD-19 | 知識の取り込みの自動化 | PENDING（同上） | 同上 |

### 10.2 本監査からの追加提案

| MD | 確認した事実 | 選択肢 | 依存 | Status |
| --- | --- | --- | --- | --- |
| MD-20 AI共通ルールの置き場所 | AI向けファイルは `CLAUDE.md` のみ。ドライブ正本の決まりは `CLAUDE.md` と目次にだけある | F-1／F-2／F-3（§7.1） | D-14 | PENDING |
| MD-21 データ構築の管理場所（進捗・契約・ディレクトリ） | 目標と進捗はドライブの集計タブだけ。契約は audit に散在 | ドライブに置く／リポジトリに置く／分担する（Table G） | MD-16・MD-17 | PENDING |
| MD-22 母艦判断の台帳 | 決定済みと PENDING が別々の場所にある | 目次に台帳タブを足す／リポジトリに台帳文書を置く／現状維持 | — | PENDING |
| MD-23 ドライブ上の写し・重複の扱い | 7月以前の写し、指示書の2版、同名ファイル | そのまま／「写し・旧版」フォルダへ移す／先頭に注記する | D-13・D-18・D-19 | PENDING |

---

## 11. Table I — Migration & Synchronization Plan（候補）

実行はしない。各段は母艦の承認を前提にした候補である。

| 段 | 内容 | 前提となる判断 | 同期の決まり（既存） | 変更対象 |
| --- | --- | --- | --- | --- |
| I-1 | 目次に未登録の資産（神社のDB、Position Pilot など）を目次へ足すか決める | MD-21 | 「ルールを決めたら目次に1行足す」（`CLAUDE.md:34`） | ドライブの目次 |
| I-2 | 正本の決まりをリポジトリ側にも置くか決める | MD-20 | 「正本文書を追加・分類変更したら索引を同じPRで更新」（`FR-GOV-04`） | `fixed-rules.md` または新しい文書 |
| I-3 | AI共通ルールと各AIの入口を作るか決める | MD-20 | — | `AGENTS.md` 等（今は存在しない） |
| I-4 | 索引の更新（`docs/core/README.md`、`docs/audit/README.md`） | なし（既存ルールの範囲） | `FR-GOV-04` | 各 README |
| I-5 | 写し・重複の整理 | MD-23 | 「7月以前の文書は修正対象」（目次「使い方」） | ドライブ |
| I-6 | データ構築の工程ごとの契約と進捗の置き場所 | MD-16・MD-17・MD-21 | — | ドライブまたは `docs/knowledge/` |
| I-7 | 写しを作るときの書式をそろえる | なし | `product-philosophy.md` の「同期情報」（正本URL・同期日）を例にできる | 新しく作る写し |

---

## 12. 未検証事項

| 項目 | 状態 |
| --- | --- |
| A-2・A-4 の「推定」とした分類 | タイトルからの判断。中身は開いていない |
| 7月以前の写しの差し替え状況 | 「知識/knowledge」の3文書以外は未確認 |
| 同名ファイル（D-19）の中身の差 | 未確認 |
| 「security（非公開）」フォルダと Test User Registry の中身 | 開いていない |
| ChatGPT など、リポジトリ外のAIの設定 | 確認できない |
| `docs/knowledge/` の Status なし11文書が独自の書式で状態を書いているか | 一部のみ確認 |
| ドライブの共有ドライブ・他フォルダにある関連資産 | KAMIMUSUBI フォルダとマイドライブ直下だけを検索した |

## 13. 検証結果

| 手順 | 結果 |
| --- | --- |
| 変更ファイル | 本書1ファイルのみ |
| ドライブ | 読み取りのみ（移動・名称変更・削除なし） |
| 既存のAI指示ファイル・Seed・Model・Migration・API・UI・推薦・Compass・Gate | 変更なし |
| 本番DB | 新たな読み取りなし（PR #3569 の集計を再利用） |
| PR #3568 の §5 追補 | 本書の範囲に含めていない |
| markdownlint-cli 0.47.0（`.markdownlint.json`） | エラー0件 |

## 14. STOP

本書の作成と、監査文書だけのPRの作成で停止する。正本の変更、ファイルの移動、AI指示ファイルの作成・変更、データ投入、MD-16〜MD-23 の決定は行わない。
