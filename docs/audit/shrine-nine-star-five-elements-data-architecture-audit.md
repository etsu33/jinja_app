# 神社 × 九星気学 × 五行 — データ設計監査（Data Architecture Audit）

> **Status: PARTIAL AUDIT（部分監査）／設計判断は BLOCKED**
>
> 本書は、神社の Knowledge と九星気学・五行の関係について、**既存の資産の棚卸しと、事実として確かめた所見**を残す部分監査である。設計の判断を完了した記録ではない。
>
> - **設計判断：BLOCKED**。Engine Foundation Audit と、承認済みの九星気学の出典ルールが見つからない（§0「欠けている依存」）。
> - **設計案（§3〜§5・§7）：すべて PROPOSED**。どれも採用していない。
> - **パイロットの対応例（§6）：すべて UNAPPROVED**。登録の提案ではない。
> - **母艦判断の候補（§8）：すべて PENDING**。本書は MD-N01 を含め、どの判断も承認せず、新しい正本の決定も作らない。
> - Schema・スプレッドシート・Seed・DB取り込み・Ranking・Scoring・正本の文書は、一切変更していない。五行の分類も登録していない。
> - 本番の挙動と本番DBの件数は、本書では**独自に確かめていない**。数字は既存の監査記録からの引用で、現在の値は UNVERIFIED。
>
> - 作成日：2026-12-07
> - 対象ブランチ：`develop`（`1233e6ee2` 時点）
> - 種別：docs/audit（Docs のみ）

## 所見の区分

本書の記述は、次の3つに分けて読む。

| 区分 | 意味 | 主な箇所 |
| --- | --- | --- |
| **VERIFIED（リポジトリで確認）** | 2026-12-07 に `develop`（`1233e6ee2`）のコード・Seed を読んで、またはローカルで実行して確かめた事実 | §1.1・§1.4（Seed の件数、出典の項目が無いこと、先頭8行の並び）・§1.5・§1.6、§2.3（体系が混ざった照合ロジック） |
| **CITED（既存記録の引用）** | ほかの監査記録やドライブの文書に書かれている内容。本書では再測定していない | §0.2、§1.4 の本番の件数、§1.6-6 |
| **PROPOSED / HYPOTHESIS（提案・仮説）** | 設計案、方針案、パイロットの対応例、文献の候補 | §2.1 の「提案する境界」列、§3〜§8 |

---

## 0. 参照した正本と、その状態

CLAUDE.md と Data Governance Contract v1 §8 に従い、作業前にドライブのルール目次と判断台帳を確認した。

| 指定された参照 | 確認した場所 | 状態 |
| --- | --- | --- |
| Product Philosophy | ドライブ「KAMI MUSUBI — Product Philosophy v2」（MD-06・MD-11・MD-12 APPROVED、2026-12-02） | 正本・確認済み |
| Data Governance Contract v1 | ドライブ正本／写し `docs/core/data-governance-contract.md`（MD-16〜MD-23 APPROVED） | 正本・確認済み |
| Shrine Knowledge Contract | `docs/knowledge/shrine-knowledge-contract.md` | 有効（目次：ドライブに対応文書なし） |
| Fact Source Citation Contract | `docs/knowledge/fact-source-citation-contract.md` | 有効（Data Governance §1 が参照） |
| Recommendation Eligibility Contract | `docs/knowledge/recommendation-eligibility-contract.md` | 有効（目次：ドライブに対応文書なし） |
| Meaning Layer の契約 | `docs/core/meaning-layer.md`、`docs/meaning-layer/shrine-meaning-payload-v2.md`、`docs/product/meaning-translation-mapping.md` | リポジトリの技術契約 |
| 神社データの Schema | `backend/temples/models.py`、Seed Schema（`backend/temples/data/knowledge_seeds/*.json`） | 実装・確認済み |
| コンシェルジュとコンパスの役割の線引き | ドライブ「KAMI MUSUBI コンシェルジュとコンパスの役割の線引き」（2026-11-25・26 えつこさん決定） | 正本・確認済み（Product Philosophy v2 §5.1・5.2 が維持） |
| **Engine Foundation Audit** | リポジトリの `docs/audit/` とドライブを検索した。該当文書は**見つからなかった** | **欠けている依存（MISSING DEPENDENCY）** |
| **承認済みの九星気学の出典ルール** | ドライブを検索した。「九星気学／参考文献」フォルダ（2026-12-06 作成）は見つかったが、コネクタからは中身が見えなかった。近い時期にできた資料フォルダ（「01＿古典文献」「02＿近代解釈資料」「03＿学術研究・二次資料」「04＿出展・利用許諾」）には、西洋占星術の古典（Ptolemy・Valens）と天文暦（Swiss Ephemeris・JPL DE440/441）の資料がある。**出典ルールとして承認された文書は見つからなかった**。ルール目次と判断台帳にも該当する行は無い | **欠けている依存（MISSING DEPENDENCY）** |
| KAMI MUSUBI Common Execution Protocol | ドライブでは見つからなかった。2026-12-07 に母艦がチャットで本文を提示したため、その本文に従った（ドライブ上の正本の場所は UNVERIFIED） | チャットで提示（正本の場所は UNVERIFIED） |

### 0.1 Preflight（Common Execution Protocol）

| 項目 | 結果（2026-12-07） |
| --- | --- |
| `origin/develop` の HEAD | `1233e6ee25b88daa39b5c8541133a164c9e8fce1`（ローカル `develop` と一致） |
| 作業ツリー | 未追跡：`claude/`（既存）、本書のみ。既存の変更には触れていない |
| stash | 29件。復元・削除・変更はしていない |
| 関係する open PR | 無い（open は #3527・#3428・#3358 の3件で、いずれも本件と無関係） |
| 本番DB・Render Shell | 使っていない |

### 0.2 すでにある調査（重複させずに引用する）

| 記録 | 本件に関係する内容 | 本書での扱い |
| --- | --- | --- |
| `docs/audit/database-population-readiness.md` A-4（PR #3569、2026-12-02 13:31 UTC 時点の本番の集計） | 131社中 `astro_elements` あり 80（61.1%）、`element`・`kyusei`・`sajin`・`description` は 0。`temples_historythemeassignment`・`temples_shrinegoriyakuassignment`・`temples_evidencelink` は 0行、`temples_deity` も 0行 | その時点の記録として引用する。本書では再測定していない |
| `docs/audit/concierge-input-signal-effectiveness-audit.md` | Seed の機械集計で `astro_elements` は 113中82。`element_priority` の経路を確認済み | 引用する |
| `docs/analytics/recommendation-score-v2-quality-audit.md` §5 | 占星術・十二支・五行補助・`element_match` を「補助で、主役にしない」と整理 | 引用する。本書は神社側データの根拠という別の観点を扱う |
| `docs/audit/mvp-remaining-work-audit.md` | `astro_elements` を partial・UNVERIFIED と記録 | 引用する |

### 0.3 欠けている依存（Missing dependencies）

| 依存 | 状態 | ブロックしているもの |
| --- | --- | --- |
| Engine Foundation Audit | 見つからない | 設計判断（§3〜§7）の確定 |
| 承認済みの九星気学の出典ルール | 見つからない（MD-N01 は PENDING） | パイロットの値（§6）の確定、教義を出典とするすべての記述 |

この2つがそろうまで、**設計判断は BLOCKED** とする。

**この監査の扱い：** 九星気学の出典ルールと Engine Foundation Audit を確認できなかったため、本書では次のようにする。

- 九星・五行について「伝統的な教義がこう定めている」とは**断定しない**。教義の候補として挙げる資料は、すべて「未検証の候補」と書く。
- 出典ルールに依存する決定（どの資料を一次資料とみなすか等）は、§8 の母艦判断の一覧に回す。

---

## 1. 既存データの棚卸し（Deliverable 1）

### 1.1 神社モデル（`Shrine`、`backend/temples/models.py:239`）にある、属性に関わる項目

| 項目 | 型・値 | 意味（help_text） | 出典・根拠の項目 | 主な読み手 |
| --- | --- | --- | --- | --- |
| `element` | CharField(10)、自由値 | 「五行属性: 木火土金水」 | **無い** | Admin の絞り込み、`ShrineWriteSerializer`、`import_shrines_seed`、`shrine_meaning_composer`（payload の `source.element` に**素通しするだけ**。文章の生成には使わない） |
| `kyusei` | CharField(8)、`KYUSEI_CHOICES`（一白水星〜九紫火星） | 「九星（任意入力・タグ用途）」 | **無い** | Admin の絞り込み、List・Detail・Write の Serializer、`llm_adapter`（検索の絞り込みキー `kyusei`）、`seed_deities`（ダミー3社に固定値）、`idx_shrine_kyusei` |
| `astro_elements` | JSONField(list) | 「西洋占星術エレメント: ['火','土','風','水']」 | **無い** | `concierge_chat_ranking`（`score_element`）、`concierge_chat_candidates`、`backfill_astro_elements`、`export_recommendation_output_snapshot`、Seed |
| `sajin` | TextField | 祭神（自由メモ） | 無い（旧来の項目） | Meaning Composer など |
| `goriyaku` / `goriyaku_tags` | Text / M2M | ご利益 | `ShrineGoriyakuAssignment`・`EvidenceLink` が根拠を持つ | Concierge、Compass |
| `history_theme` | CharField(32) | 歴史の文脈タグ（7カテゴリ） | `HistoryThemeAssignment` が根拠を持つ | 推薦理由（優先度0） |

### 1.2 Knowledge 系のモデル（出典・確認状態の仕組みを持つ）

| モデル | 粒度 | 確認状態・出典 |
| --- | --- | --- |
| `ShrineKnowledgeSource` | 出典 | `confidence` など |
| `ShrineDeity` | **神社×祭神**（role：primary/enshrined/secondary/unknown） | `verification_status`、`confidence`、`sources`（M2M）、`verified_at` |
| `ShrineDeityCollective` ／ `…Membership` | 集合祭神 | Source に裏付けられた Fact |
| `ShrineHistory` | 由緒・伝承（`tradition` を確定史実と分ける） | 同上 |
| `ShrineFactSourceCitation` ／ `ShrineSourceFact` | 事実×出典 | Fact Source Citation Contract |
| `HistoryThemeAssignment` ／ `ShrineGoriyakuAssignment` ／ `EvidenceLink` | **解釈の割り当て**（神社→分類） | 割り当てごとに根拠を持つ |
| `Deity`（旧） | 祭神の名前の辞書（name・kana・aliases・wiki_url） | 確認状態は無い |

**注目点：** 「神社→分類」に根拠を付けて割り当てる仕組みは、すでに `HistoryThemeAssignment`・`ShrineGoriyakuAssignment`・`EvidenceLink` として実装されている。一方で、**祭神単位の正規化した実体（祭神の辞書と出典・確認状態）**は無い。`ShrineDeity.canonical_name` は文字列で、神社ごとに行がある。

### 1.3 調査用スプレッドシート（ドライブ「神社のDB」）

確認したタブ：「シート1」（43列）、「神社詳細」（Fact の行：deity/history、verification_status、confidence）、「Knowledge出典」（source_type、source_verification_status など）。

- **五行・九星・四元素の列は、どのタブにも無い。**
- 「伝承・信仰（史実と区別）」「歴史情報の検証状態」の列があり、史実と伝承を分ける運用がすでにある。

→ ドライブ側には、出典の付いた五行・九星のデータは**存在しない**。

### 1.4 Seed にある値

| ファイル | 行数 | `astro_elements` あり | `kyusei` あり | `element` あり |
| --- | --- | --- | --- | --- |
| `backend/temples/data/shrines_seed_clean.json` | 133 | 82（水25・火22・土19・風16） | 0 | 0 |
| `backend/temples/seed_data/shrines_initial.json` | 100 | 82 | 0 | 0 |

- どの Seed の行にも、出典の項目は無い。
- 先頭8行（明治神宮＝火、伏見稲荷大社＝土、伊勢神宮内宮＝風、出雲大社＝水、春日大社＝火、太宰府天満宮＝土、熱田神宮＝風、宇佐神宮＝水）は、`backfill_astro_elements --mode rotate` が作る順番（火→土→風→水）と**同じ並び**である（VERIFIED）。
- ただし、値が入っている82件全体で見ると、この順番と一致するのは39件だけである。**82件すべてがこのコマンドで作られたとは言えない。** 82件それぞれの由来は特定できていない（UNVERIFIED）。
- リポジトリの中で、これらの値を作るコードとして見つかったのは、このコマンドだけである（VERIFIED。それ以外の経路、たとえば手入力や外部での作成が無かったことは確かめていない）。
- 本番DBは、この監査では見ていない。既存の記録（`database-population-readiness.md` A-4、2026-12-02 時点）では、131社中 `astro_elements` あり 80、`element`・`kyusei` は 0 である。現在の値は **UNVERIFIED**。

### 1.5 値を作る処理と、値を使う処理

| 処理 | 場所 | 内容 | 評価 |
| --- | --- | --- | --- |
| **四元素の自動付与** | `management/commands/backfill_astro_elements.py` | 空の神社に、`rotate`（順番に回す）か `popular`（人気スコアで重みを付けた乱数）で火土風水を付ける | **根拠の無い割り当て**。値は神社についての何も表していない |
| 九星のダミー付与 | `management/commands/seed_deities.py` の `LINKS` | 「(ダミー)」が付いた3社に、九星を固定で入れる | 開発用。根拠は無い |
| 相性の点数 | `services/concierge_chat_ranking.py` `_attach_breakdown()` | 生年月日→太陽星座→四元素（`domain/astrology.py`）と、神社の `astro_elements` を比べて `score_element` を出す | 神社側の値に根拠が無いため、点数にも根拠が無い |
| **五行と四元素を混ぜた照合**（**確認済みのコード上の所見**） | `concierge_chat_ranking.py:57` `_GOGYO_TO_ELEMENTS`、`:371` `_score_profile_signal()`（`:396` で使用） | `profile_context.derived_profile.gogyo`（利用者の五行）を `_GOGYO_TO_ELEMENTS` で引き、その中に神社の `astro_elements`（西洋四元素）の値があれば +0.02 を足す。表は 木→["木","Wood","tree","木星"] のように、五行・英語・惑星を1つにまとめている | **VERIFIED（コード）。体系が違うものを同じとして照合している**（§2.3）。神社側の値は火土風水だけなので、利用者の五行が「木」「金」のときは一致しない |
| Concierge の入口 | `services/concierge_input_contract.py`（PR #3464） | 生年月日・九星・五行・吉方位・`derived_profile` を入口で外す | 2026-11-25 の決定どおり。コードとテスト（`test_concierge_ignores_birthdate.py`）では、Concierge から `score_element` と上の照合に入力は届かない。**本番での挙動と、ほかの呼び出し元から `profile_context` が届くかどうかは確かめていない（UNVERIFIED）** |
| Compass の方位 | `domain/kyusei.py`（`STAR_ELEMENTS`・`GENERATES`）、`services/compass_runtime.py` | 本命星の五行と年盤・月盤の星の五行の相生で、吉方位を出す | **利用者側の計算**。神社の属性は読まない（`compass_*`・`direction_reference` を確認） |
| 十二支からの五行 | `domain/fortune.py` `fortune_profile()`（読み手：`concierge_plan.py:509`、`concierge_explanation_payload.py` `_build_gogyou_context`） | 生まれた年（1月1日で切り替え）→十二支→五行（「ざっくり対応」とコメントあり） | **利用者側の、もう1つの五行の計算**。`kyusei.py` とは年の切り替え日も結果も違う（§1.6-5） |
| 主な理由の優先順位 | `PRIMARY_REASON_PRIORITY["element"] = 6`、`api_views_concierge.py` の `primary_axis = "element"` | 理由に「生年月日との相性」を出す経路 | Concierge では入力が無いので出ない。経路そのものは残っている |
| Web の Shrine Detail | `apps/web/src/app/shrines/[id]/page.tsx:434` | reason type `element` を扱う | 表示の経路が残っている |

### 1.6 重なり・重複

1. **「元素」が3つある：** `element`（五行・5値）、`astro_elements`（西洋四元素・4値）、`kyusei`（九星。どの星も五行を1つ持つ）。どれも Shrine に直接あり、出典が無く、同じ「属性」という扱いをされている。
2. **「火・土・水」という文字が、五行と四元素で同じに見える。** `_GOGYO_TO_ELEMENTS` は両者を同じものとして照合する。
3. **祭神の情報が二重にある：** `Shrine.sajin`（自由メモ）、`ShrineDeity`（Knowledge）、`Deity`（旧辞書）。
4. **九星が2つの意味で使われている：** 利用者の本命星（計算値・`kyusei.py`）と、神社の `kyusei`（意味の定義が無い）。
5. **利用者の五行が、2つの計算で食い違う。** `fortune.py`（十二支から。1月1日で切り替え）と `kyusei.py`（本命星の五行。節分で切り替え）は、同じ人に違う五行を出す。2026-12-07 にローカルの `.venv` で確かめた結果：
   - 生年月日 1990-07-15：`fortune.py` は 午・**火**、`kyusei.py` は 一白水星（`STAR_ELEMENTS[1]`＝**水**）
   - 生年月日 1990-01-20：`fortune.py` は 午・火（1990年として扱う）、`kyusei.py` は 二黒土星（気の年は1989年）
6. **割り当て用の表は本番で空のまま。** `HistoryThemeAssignment`・`ShrineGoriyakuAssignment`・`EvidenceLink` は、既存の記録（2026-12-02 時点）で0行。API・推薦からの参照も見つかっていない（同記録）。

---

## 2. 責務の分け方（Deliverable 2）

### 2.1 責務の対応表

| 軸 | A 側 | B 側 | 今の状態 | 提案する境界 |
| --- | --- | --- | --- | --- |
| 事実と解釈 | 確認済みの史実（`ShrineHistory` の founding/historical_event、`ShrineDeity`） | 文化的な解釈（五行・九星の対応） | `element`・`kyusei` が Shrine の「事実の列」と並んでいる | 解釈は Knowledge の Fact テーブルに**入れない**。解釈の層を別に持ち、Fact は参照するだけ |
| 神社と祭神 | 神社の性質（所在地・方位・社殿の向き・由緒） | 祭神の性質（神格・司るもの） | 祭神の性質を置く場所が無い | 祭神の解釈は「祭神」に付け、神社には `ShrineDeity` を通して**導く**。神社に直接付けるのは、神社固有の根拠がある場合だけ |
| 伝統的な教義と、アプリの対応づけ | 文献にある教義（例：九星と五行の対応、陰陽道の方位神） | KAMI MUSUBI が作る対応（例：水の神→五行の水） | 区別が無い | `basis_type` で区別する（§5） |
| 静的な Knowledge と、利用者ごとの計算 | 神社・祭神の解釈（静的） | 本命星・年盤・月盤・吉方位（その人・その時） | Compass は分けて実装済み。Concierge の相性経路が両者を Ranking で混ぜていた | 利用者の計算は Compass Runtime だけが持つ。静的な解釈は利用者の値を持たない |
| 根拠の質と、推薦の点数 | 出典の強さ・確認状態・解釈の種類 | `score_element` などの点数 | 根拠の質が点数に入っていない（根拠が無くても点数が出る） | 根拠の質は表示の強さ・公開の可否だけに使う。点数への接続は別の母艦判断（§8） |
| 利用者の五行の計算 | 九星気学の本命星の五行（`kyusei.py`） | 十二支の五行（`fortune.py`） | 2つが別々にあり、結果が食い違う | どちらの体系の五行なのかを示す。神社側の解釈と照らすときは、体系を1つに決めて使う（MD-N11） |
| 九星と西洋占星術 | 九星気学（東アジアの暦・方位の体系） | 西洋占星術（太陽星座・四元素） | `_GOGYO_TO_ELEMENTS` と `score_element` が混ぜている | 体系（`system`）ごとに完全に分ける。相互の変換表を作らない |

### 2.2 根拠の無い「神社→元素」の割り当て

| 対象 | 判定 | 理由 |
| --- | --- | --- |
| Seed の `astro_elements`（82件） | **出典が記録されていない** | 出典の項目が無い（VERIFIED）。リポジトリで見つかった値を作るコードは、順番回しと乱数のコマンドだけ（VERIFIED）。ただし82件すべての由来は特定できていない（§1.4） |
| `Shrine.element`（五行） | **根拠なし** | Seed は0件。値を入れる経路はあるが、出典の項目が無い |
| `Shrine.kyusei` | **根拠なし・意味も定義なし** | 九星は本来、生まれ年や年・月・日に割り当てるもので、場所や神社に付ける九星の定義は確認できていない |
| `create_initial_shrine` の固定値（火・九紫火星・["火"]） | 開発用 | — |

### 2.3 体系の混同（独立して出典を示せるか）— 確認済みのコード上の所見

- 五行（木火土金水）と西洋四元素（火地風水）は**別の体系**である。「火」「水」の文字が同じでも、同じものではない。
- **VERIFIED（コード）：** `_GOGYO_TO_ELEMENTS`（`concierge_chat_ranking.py:57`）は、五行・英語名・惑星（木星・火星…）を1つの照合表に入れている。`_score_profile_signal()`（`:371`）はこの表で、利用者の五行と神社の西洋四元素（`astro_elements`）を照合し、点数を足す。こうすると、五行に由来する値が西洋占星術の値と比べられ、どちらの体系に由来するのか言えなくなる。
- この照合が本番でどれだけ効いているかは、確かめていない（UNVERIFIED。§1.5 の Concierge の入口を参照）。
- `concierge_explanation_payload` の表示名「生年月日との相性」は、どちらの体系の話かを示していない。

---

## 3. 設計案の比較（Deliverable 3）— PROPOSED

> **4案すべて PROPOSED。** どれも採用していない。設計判断は、Engine Foundation Audit と出典ルール（MD-N01）がそろうまで BLOCKED。

どの案も、採用を前提にせずに評価した。

### 案1：既存の項目を使い続ける（`element`・`kyusei`・`astro_elements`）

出典・確認状態・体系・解釈の種類を持てない。値が1つしか入らない（`element`・`kyusei`）。祭神が複数いる神社や、解釈が複数ある場合を表せない。

### 案2：既存の Knowledge 構造を広げる

`ShrineDeity` や `ShrineHistory` に列を足すか、`history_type` に「五行の解釈」のような種類を足す。出典と確認状態の仕組みは再利用できる。ただし、**解釈が Fact テーブルに入る**ため、Recommendation Eligibility（「祭神か歴史の事実を1件以上」）の数え方や Evidence Gate が、解釈の行を事実として拾う危険がある。Shrine Knowledge Contract の「事実と伝承の区別」とも衝突する。

### 案3：解釈専用の対応表を持つ（Interpretation Mapping）

既存の `HistoryThemeAssignment`／`ShrineGoriyakuAssignment` と同じ形の、**「対象→体系の値」の割り当てに根拠を付けた表**を、別に持つ。対象は神社・祭神（`ShrineDeity`）のどちらでもよい。出典は既存の `ShrineKnowledgeSource` を参照する。Fact テーブルには触らない。

### 案4：汎用の関係モデルを新しく作る（Relation Model）

神社・祭神・文化テーマ・方位などを、汎用の「関係（edge）」でつなぐ。将来の MD-03（関連神社）・MD-14（神社間関係の審査ルール）とまとめて設計できる。今の要件に対しては大きすぎる。審査ルール（MD-14）が PENDING のまま作ると、承認前に関係の型を決めることになる。

### 比較表

評価：◎ 強い／○ 可／△ 弱い／× 不可

| 評価軸 | 案1 既存項目 | 案2 Knowledge 拡張 | 案3 専用の対応表 | 案4 関係モデル |
| --- | --- | --- | --- | --- |
| 根拠の追跡 | × 出典なし | ◎ 既存の出典を使える | ◎ 既存の出典を参照 | ◎ |
| 既存 Schema との互換 | ◎ 変更なし | △ Fact テーブルの意味が変わる | ○ 表を足すだけ | △ 新しい基盤 |
| 保守のしやすさ | △ 3項目の意味がばらばら | △ Fact と解釈が混ざる | ◎ 既存の Assignment と同じ形 | △ 汎用で、読みにくい |
| 祭神が複数いる場合 | × 1つの値だけ | ○ 祭神の行ごとに持てる | ◎ 祭神ごと・神社ごとのどちらでも | ◎ |
| 解釈が複数ある場合 | × | △ 列を足すと1つだけ | ◎ 行を足せる（体系×出典×解釈の種類） | ◎ |
| 取り込み（Import）との互換 | ○ 今の Seed のまま | △ Seed Schema の Fact 部分を変える | ○ Seed に別のセクションを足す | △ 新しい取り込み |
| API との互換 | ◎ 今のまま（ただし根拠の無い値を返し続ける） | △ Fact の API に解釈が混ざる | ○ 新しい項目として足せる。今の項目は段階的に止める | △ |
| 1,500社への拡張 | × 根拠の無い値が増えるだけ | ○ | ◎ 根拠の無い神社は「行が無い」だけ | ◎ |
| 運用・保守の費用 | 安い（ただし誤った値を残す費用がある） | 中（Gate の見直し） | 中（審査の手順が必要） | 高 |

**案3についての注意：** 手本にする `HistoryThemeAssignment` などは、Model と `services/evidence_foundation.py` はあるものの、本番では0行で、API・推薦からの参照も見つかっていない（§0.2）。つまり「実装済みの型を使う」のであって、「本番で運用されている型を使う」わけではない。

**評価のまとめ（PROPOSED。採用はしない。母艦判断に回す）：** 「事実を汚さない」「体系ごとに出典を示せる」「祭神が複数・解釈が複数」の3つを満たすのは案3と案4である。今の要件と既存の型との近さでは、**案3が最も負担が小さい**。案4は、MD-03・MD-14 が決まったあとで、案3を取り込む形にできる（案3の行は関係の1種として移せる）。

---

## 4. 論理データモデルの提案（Deliverable 4）— PROPOSED

案3を例にした**論理モデル**で、PROPOSED である（採用していない）。物理的な Schema・マイグレーションは提案しない。

```
InterpretationAssignment（解釈の割り当て。案3の例）
├─ subject_type        : shrine | shrine_deity | deity_canonical
├─ subject_ref         : Production Shrine ID ／ ShrineDeity ID ／ 正規化した祭神名
├─ system              : wuxing（五行） | kyusei（九星気学） | western_astrology（西洋占星術）
│                         ※ 体系をまたぐ値は持たない。体系どうしの変換表も持たない
├─ value               : 体系の中の値（例：wuxing=水）
├─ basis_type          : traditional_doctrine        伝統的な教義（文献にある）
│                        shrine_self_description     神社自身の説明（公式由緒など）
│                        scholarly_interpretation    学術・近代の解釈
│                        application_mapping         KAMI MUSUBI が定めた対応
├─ derivation          : 根拠からその値になった理由（例：「公式由緒が水の神と説明」→ 水）
├─ derived_from_fact   : ShrineDeity／ShrineHistory の ID（任意。Fact は参照するだけ）
├─ sources             : ShrineKnowledgeSource（application_mapping 以外は1件以上必須）
├─ mapping_rule_ref    : application_mapping の場合、承認された対応ルールの版
├─ verification_status : 既存の値を使う（draft／source_confirmed／…）
├─ confidence          : high／medium／low
├─ status              : proposed／approved／rejected／withdrawn
└─ note
```

**決まり：**

1. **神社の値は保存せず、導く。** 祭神の解釈（`subject_type=shrine_deity` か `deity_canonical`）から、`ShrineDeity` を通して神社の解釈を読み時に組み立てる。神社に直接付けるのは、神社固有の根拠（神社自身の説明など）がある場合だけにする。
2. **祭神が複数いる神社では、値を1つにまとめない。** 「主祭神の値を神社の値にする」といった集約のルールは、母艦判断（§8 の MD-N05）が決まるまで作らない。
3. **行が無いことは「根拠が無い」を意味する。** 「当てはまらない」という値も、既定値も作らない。
4. **利用者の値（本命星・吉方位）はこのモデルに入れない。** Compass Runtime だけが持つ。
5. **今ある `Shrine.element`・`kyusei`・`astro_elements` は、このモデルへ移さない。** 根拠が無いので変換しない（MD-18 EVIDENCE_BASED_CONVERSION）。止め方は §8 の MD-N07。

---

## 5. 根拠と解釈の方針案（Deliverable 5）— PROPOSED

以下は方針の案で、PROPOSED である。正本のルールではない。

1. **体系ごとに出典を示す。** 五行・九星気学・西洋占星術は、それぞれ別に出典を示す。ある体系の値から別の体系の値を導かない。
2. **`basis_type` を必ず付けて表示する。** 表示する文は種類ごとに分ける。
   - `traditional_doctrine`：「〇〇（文献名）では〜とされる」
   - `shrine_self_description`：「神社の由緒では〜と伝えられる」
   - `scholarly_interpretation`：「〇〇（著者）は〜と解釈している」
   - `application_mapping`：「KAMI MUSUBI では、〜を手がかりに〜としています」（アプリの見方であることを明示する）
3. **解釈で事実を上書きしない。** 解釈は Fact を参照するだけで、Fact を変えない。Fact と食い違う解釈（例：祭神の神格と合わない対応）は登録しない。
4. **推薦の適格性に数えない。** Recommendation Eligibility（祭神か歴史の事実を1件以上）は Fact だけで判定する。解釈の行があっても適格にはならない。
5. **断定しない。** Fixed Rules（断定しない、出典なしに事実を主張しない）と Compass の表示ルール（「九星気学」は任意の補足説明としてだけ使う、凶方位の言葉は使わない）を引き継ぐ。
6. **AI が作った値は draft のまま。** Shrine Knowledge Contract の「AI生成値の制約」を同じように適用する。人が確認するまで `source_confirmed` にしない。
7. **根拠の質と点数を分ける。** 解釈は表示の強さと公開の可否だけに影響させる。点数への接続は別の判断にする（MD-N08）。
8. **名前だけで決めない。** 神社の名前・地名・一般的な信仰（例：「秋葉＝火防」）だけを根拠に、個別の神社に値を付けない。§6 の P4 がその例。

---

## 6. パイロットの対応例（Deliverable 6）— UNAPPROVED

> **5件すべて UNAPPROVED。** 登録・入力の提案ではない。「確認済みの Fact」列だけが Seed で確かめた事実（VERIFIED）で、「対応の例」「basis_type」「判定」の列は仮説である。

**選び方：** Recommendation Eligibility Contract を満たす神社（`knowledge_seeds` に `source_confirmed`・`high` の祭神 Fact がある神社）から、**判定の種類が違うもの**を5社選んだ。根拠を確かめやすいかどうかで選び、値を付けやすいかどうかでは選んでいない。

> **注意：** 以下の「根拠の候補」は、どれも**まだ確かめていない**。出典ルールが承認されていないため、どの資料も一次資料とみなしていない。値は**例として示すだけで、登録の提案ではない**。

| # | 神社（Seed） | 確認済みの Fact | 対応の例 | basis_type | 判定 | 境界・注意 |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | 貴船神社（`batch_9_seed.json`） | 高龗神（primary）、磐長姫命（enshrined）。出典 `batch9-kifune-deity-official` | 祭神 高龗神 → wuxing=水 | `application_mapping`（祭神が水を司るという説明 → 五行の水）。水を司るという説明は、公式の出典で確かめる必要がある | **UNAPPROVED**（仮説：アプリの対応としてなら成り立ち得る。対応ルールの承認が必要） | 磐長姫命には付けない。神社全体を「水の神社」とまとめない。表示では「KAMI MUSUBI の見方」と明示する |
| P2 | 伏見稲荷大社（`batch_1_7_seed.json`） | 宇迦之御魂大神ほか5柱。出典 `src-999025` | 稲荷信仰 → wuxing=土 | `scholarly_interpretation`（陰陽五行から稲荷・狐を読む近代の研究がある。例として吉野裕子の著作が挙がるが、**書誌はまだ確かめていない**） | **UNAPPROVED・保留**（近代の解釈で、異論があり得る） | 神社自身の説明ではない。「狐＝神」と取れる表現は Seed 側の注意（眷属）と食い違うので使わない。五柱を1つの値にまとめない |
| P3 | 八坂神社（`batch_1_7_seed.json`） | 素戔嗚尊（primary）、櫛稲田姫命、八柱御子神。出典 `src-999044` | 牛頭天王（神仏習合期の祭神）と陰陽道の暦・方位神（八将神など）との関係 | `traditional_doctrine`（陰陽道の文献。例として『簠簋内伝』が挙がるが、**中身はまだ確かめていない**） | **UNAPPROVED・保留**（注意が必要） | 九星気学ではなく、**陰陽道の方位神**の話であり、体系が違う。神仏分離より前の祭神の話なので、今の祭神（素戔嗚尊）の Fact と混ぜない。歴史の Fact として扱うなら `ShrineHistory`（tradition）の範囲で、解釈の表には入れない |
| P4 | 秋葉神社（新潟、`nsrc_000024_seed.json`） | 大己貴神、大物主命、菅原道真公。出典 `NIIGATA_CITY_AKIHA_BUNKASHIGEN` | （名前から「秋葉＝火防＝火」と付けたくなる） | — | **UNAPPROVED・根拠が見つからない（付けない）** | 確認済みの祭神に、火の神（火之迦具土神など）がいない。名前と一般的な信仰だけで付けると、Fact と食い違う。**§5-8 の例** |
| P5 | 太宰府天満宮（`batch_1_7_seed.json`） | 菅原道真公（primary）。出典 `src-999040` | — | — | **UNAPPROVED・根拠が見つからない（付けない）** | 実在の人物を祀る祭神で、五行・九星の伝統的な対応は確認できない。九星を生まれ年から計算することもできない（九星気学は利用者の生まれ年を使う体系で、祭神に当てはめる決まりは確認できない）。湯島天満宮・北野天満宮も同じ扱いになる |

**九星（`system=kyusei`）について（HYPOTHESIS。出典ルールが無いため、断定しない）：** 5社とも、**神社や祭神に付ける九星の根拠は見つからなかった**。九星気学は、生まれ年・年・月から星を出し、そこから方位を読む体系である（今の `kyusei.py` もそう実装している）。神社と九星気学をつなぐ根拠として説明できるのは、**利用者の吉方位と、出発地点から見た神社の方位**の関係だけで、これは Compass がすでに持っている。そのため、神社側に九星の値を持つ必要は確認できない（§8 MD-N03）。

---

## 7. 実装の依存関係（Deliverable 7）— PROPOSED

以下の依存関係と画面ごとの境界は PROPOSED である。実装を承認するものではない。

```
[母艦判断] 九星気学・五行の出典ルール（MD-N01）
      │
      ├─▶ [母艦判断] 体系の扱い・basis_type の定義（MD-N02・N04）
      │         │
      │         ├─▶ [母艦判断] 設計案の採用（MD-N06）
      │         │         │
      │         │         ├─▶ Shrine Knowledge Contract への追記（docs）
      │         │         ├─▶ Seed Schema の追加セクション（docs → 実装）
      │         │         └─▶ モデル・マイグレーション（実装の承認が別に必要）
      │         │                   │
      │         │                   └─▶ 取り込み（Data Build Batch 最大5社、G7・C6 の承認ごと）
      │         │
      │         └─▶ [母艦判断] 祭神から神社への集約ルール（MD-N05）
      │
      ├─▶ [母艦判断] 今ある項目の止め方（MD-N07）
      │         ├─▶ Seed の astro_elements（82件）をどうするか
      │         ├─▶ backfill_astro_elements の無効化
      │         ├─▶ _GOGYO_TO_ELEMENTS・score_element の扱い（Scoring の変更 → 別の承認）
      │         └─▶ API（List・Detail・Write・Meaning payload）から element・kyusei を外すかどうか（API 契約の変更）
      │
      └─▶ [母艦判断] 各画面への接続（MD-N08〜N10）
                ├─ Shrine Detail：表示だけ（Trust Layer の中、個人の文脈と分ける）
                ├─ 文化探索：MD-02・MD-09・MD-13・MD-14 が決まってから
                ├─ Compass：神社の解釈を方位の判定に使うかどうか
                └─ Concierge：生年月日を使わない決定（2026-11-25）と合うかどうか
```

**前から必要なもの：** Engine Foundation Audit の場所と状態を確かめる。Common Execution Protocol の正本を確かめる。

### 画面ごとの接続の境界（案）

| 画面 | 接続してよい範囲（案） | 使ってはいけないもの | 根拠 |
| --- | --- | --- | --- |
| Concierge | 原則として接続しない。仮に使うとしても、生年月日を使わない文化の補足（「この神社の祭神は水を司ると伝えられる」）だけ | 生年月日、利用者の五行・九星、相性の点数、順位 | 2026-11-25 の決定、Product Philosophy v2 §5.1、`concierge_input_contract` |
| Compass | 今の方位計算（利用者の本命星×年盤・月盤×方位）を変えない。神社の解釈は、仮に使うとしても方位候補の**説明の補足**だけ | 神社の解釈で方位の判定・候補の選び方を変えること（Compass の計算ロジックの変更） | `compass-product-contract.md`、Product Philosophy v2 §5.2・§10 |
| Shrine Detail | Trust Layer の中で、`basis_type` と出典を添えて表示 | 確認済みの共通情報と個人の相談文脈を混ぜること、断定 | Product Philosophy v2 §5.4・§8 |
| 文化探索 | 体系ごと（例：「五行で見る神社」）の入口の候補 | 承認前の分類での公開、勧請・分霊などの歴史的関係と混同すること | Product Philosophy v2 §5.3・§8、MD-02・MD-14 PENDING |

**確かめたこと：**

- 解釈で事実を上書きしない → §4 の決まり1・3、§5-3 で、Fact テーブルを参照するだけにしている。
- 九星気学と西洋占星術を別々に示せる → `system` で分け、変換表を持たない（§4、§5-1）。今のコードの混同（`_GOGYO_TO_ELEMENTS`、`score_element`）は §8 MD-N07 で扱う。

---

## 8. 母艦判断の一覧（Deliverable 8）

ID は仮の番号（`MD-N01` など）で、判断台帳への採番は母艦が行う。どれも **PENDING（提案）**。

- 本書は、MD-N01 を含め、**どの判断も承認しない**。
- 本書は、新しい正本の決定を作らない。判断台帳・ルール目次も変更していない。
- 「選択肢（例）」は検討の材料で、推奨や決定ではない。

| 仮ID | 判断すること | 選択肢（例） | ブロックしているもの |
| --- | --- | --- | --- |
| MD-N01 | 九星気学・五行・西洋占星術の**出典ルール**（一次資料・近代の解釈・学術資料の扱い、「九星気学／参考文献」フォルダの位置づけ） | 文書を新しく作る／既存の資料フォルダの分類（01〜04）を正式にする | §6 のすべての値、§7 のすべて |
| MD-N02 | 3つの体系を**完全に分けて**扱うか | 分ける（変換表なし）／限定した対応を許す | `_GOGYO_TO_ELEMENTS` の扱い、モデルの `system` |
| MD-N03 | **神社・祭神に九星の値を持つか** | 持たない（方位の関係は Compass の計算だけ）／根拠がある場合だけ持つ | `Shrine.kyusei` の扱い |
| MD-N04 | `basis_type` の4種類と表示の文型 | §5-2 のとおり／修正 | Shrine Detail の表示 |
| MD-N05 | 祭神から神社への**集約ルール** | 集約しない（祭神ごとに表示）／主祭神だけ／その他 | 神社単位の表示・検索 |
| MD-N06 | **設計案の採用** | 案1／案2／案3／案4／先送り | Schema・Seed・取り込み |
| MD-N07 | **今ある根拠の無い値の扱い**：Seed の `astro_elements` 82件、`backfill_astro_elements`、`Shrine.element`・`kyusei`、`score_element`、API の項目 | そのまま置く／使わない印を付けて残す／段階的に外す（Scoring・API の変更は別の承認） | 1,500社への拡張で、根拠の無い値が増え続けること |
| MD-N08 | 解釈を**点数・順位**に使うか | 使わない（表示だけ）／条件付きで使う | Ranking・Scoring |
| MD-N09 | 画面ごとの接続の範囲（§7 の表） | 案のとおり／修正 | 各画面の実装 |
| MD-N10 | 対応ルール（`application_mapping`、例：水の神→五行の水）の**承認の手順と版の管理** | 母艦が承認／別の審査 | P1 のような例 |
| MD-N11 | **利用者の五行をどちらの計算で出すか**（`kyusei.py` の本命星の五行／`fortune.py` の十二支の五行） | 九星側に統一する／用途ごとに分けて、体系を表示する（Compass の計算ロジックの変更になる場合は別の承認） | 神社側の五行の解釈を利用者と照らす、どんな接続も |

**関係する既存の PENDING：** MD-02（文化テーマの分類）、MD-09（文化データの整備計画）、MD-13（文化探索の中身の無料／有料）、MD-14（文化テーマ・神社間関係の審査ルール）。

---

## 9. 状態と次の作業

2026-12-07 の母艦承認（GO — DOCS_ONLY_PR）で、本書は部分監査として残すことだけが承認された。

| 項目 | 状態 |
| --- | --- |
| Partial Audit（既存の資産の棚卸し・事実の所見） | **COMPLETE** |
| Architecture Decision（設計判断） | **BLOCKED**（Engine Foundation Audit と、承認済みの九星気学の出典ルールが無い） |
| 設計案（§3〜§5・§7） | PROPOSED |
| Pilot Mappings（§6） | **UNAPPROVED** |
| Production Behavior（本番の挙動・本番DBの件数） | **UNVERIFIED**（独自には確かめていない） |
| MD-N01 以降の判断（§8） | **PENDING**。本書は承認しない |
| Source Integrity r2 | **BLOCKED_SCOPE_UNVERIFIED**（設計書の場所と対象の範囲が確かめられていない） |

- この監査で、コード・Schema・データ・スプレッドシート・Seed・正本の文書は変えていない。
- MD-N01（出典ルール）が承認され、Engine Foundation Audit の場所が確かめられるまで、設計判断とパイロットの値は確定しない。
- 母艦の承認があるまで、実装もデータ入力もしない。

---

## 10. Engine Foundation Audit への引き継ぎ

Engine Foundation Audit で扱うために、次の所見を残す。どれも本書では**実装を変えていない**。変えることも承認されていない。

| # | 所見 | 区分 | 根拠 |
| --- | --- | --- | --- |
| H-1 | Seed の `astro_elements` 82件は、出典が記録されておらず、由来も確かめられていない。先頭8件は `backfill_astro_elements --mode rotate` と同じ並びだが、全82件で一致するのは39件だけ | VERIFIED（Seed）／由来は UNVERIFIED | §1.4、`backend/temples/data/shrines_seed_clean.json`、`backend/temples/seed_data/shrines_initial.json`、`backend/temples/management/commands/backfill_astro_elements.py` |
| H-2 | `_GOGYO_TO_ELEMENTS` は、五行・英語名・惑星を1つの照合表に混ぜている | VERIFIED（コード） | `backend/temples/services/concierge_chat_ranking.py:57` |
| H-3 | `_score_profile_signal()` は、利用者の五行（`profile_context.derived_profile.gogyo`）と神社の `astro_elements`（西洋四元素）を H-2 の表で照合し、+0.02（`PROFILE_SIGNAL_MAX`）を足す。本番でどれだけ効いているかは確かめていない | VERIFIED（コード）／本番は UNVERIFIED | `concierge_chat_ranking.py:371`・`:396`、§2.3 |
| H-4 | `element`・`kyusei`・`astro_elements` の読み手と書き手（下の表） | VERIFIED（コード） | §1.1・§1.5 |
| H-5 | 西洋占星術と九星気学の計算の責務を分けること。利用者側には、九星気学（`domain/kyusei.py`、Compass）、西洋占星術（`domain/astrology.py`、`score_element`）、十二支の五行（`domain/fortune.py`）の3つの計算があり、利用者の五行は `fortune.py` と `kyusei.py` で食い違う | VERIFIED（コード・ローカル実行） | §1.5・§1.6-5、§2.1 |

### H-4：`element`・`kyusei`・`astro_elements` の読み手と書き手

| 項目 | 場所（`backend/temples/` から） | 役割 |
| --- | --- | --- |
| `element` | `models.py:266` | 定義 |
| | `admin.py`（`list_filter`） | 管理画面の絞り込み |
| | `api/serializers/shrine.py`（`ShrineWriteSerializer`） | API の書き込み |
| | `management/commands/import_shrines_seed.py` | 取り込み |
| | `management/commands/create_initial_shrine.py` | 開発用の固定値 |
| | `management/commands/export_recommendation_output_snapshot.py` | 出力 |
| | `services/shrine_meaning_composer.py`（`source.element`） | Meaning payload へ素通し |
| `kyusei` | `models.py:279`、`idx_shrine_kyusei` | 定義・索引 |
| | `admin.py`（`list_filter`） | 管理画面の絞り込み |
| | `api/serializers/shrine.py`（List・Detail・Write） | API の読み書き |
| | `recommendation/llm_adapter.py` | 検索の絞り込みキー |
| | `management/commands/seed_deities.py` | ダミー3社への固定値 |
| | `management/commands/import_shrines_seed.py`、`create_initial_shrine.py` | 取り込み・開発用 |
| `astro_elements` | `models.py:295` | 定義 |
| | `services/concierge_chat_ranking.py`（`_attach_breakdown()` の `score_element`、`_score_profile_signal()`） | 点数 |
| | `services/concierge_chat_candidates.py`、`services/concierge_candidate_utils.py` | 候補の組み立て・正規化 |
| | `management/commands/backfill_astro_elements.py` | 値の付与（順番回し・乱数） |
| | `management/commands/import_shrines_seed.py`、`create_initial_shrine.py`、`export_recommendation_output_snapshot.py` | 取り込み・開発用・出力 |
| | `data/shrines_seed_clean.json`、`seed_data/shrines_initial.json` | Seed |

関係する表示：`api_views_concierge.py` の `primary_axis = "element"`、`PRIMARY_REASON_PRIORITY["element"] = 6`、`apps/web/src/app/shrines/[id]/page.tsx:434`（reason type `element`）。
