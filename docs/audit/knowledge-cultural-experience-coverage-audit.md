# Knowledge & Cultural Experience Coverage Audit

> **Status: Audit / Historical**
>
> 本書は 2026-12-04 時点の読み取り専用の監査記録である（`docs/audit/README.md` の Status Vocabulary Contract に従う）。現在有効な仕様・契約の正本ではなく、実装・スキーマ変更・API変更・UI変更・本番DBへの書き込み・取り込み・本番集計の実行を承認するものではない。現在仕様は `docs/core/`・`docs/knowledge/`・`docs/product/` の Active 正本と、ドライブのルール目次から辿る正本を参照する。
>
> 本書に含まれる本番の数値は、すべて過去の監査記録（PR #3565、2026-12-02）の引用であり、現在値ではない。

## 監査メタ情報

| 項目 | 内容 |
| --- | --- |
| 監査日 | 2026-12-04（JST） |
| 対象リポジトリ | `etsu33/jinja_app` |
| 監査の基準コミット（original audit baseline） | `origin/develop` = `78f9bf8000f2d56ea546a0da97cca6777e3a8e71`（2026-12-03 18:54 JST、PR #3581） |
| 記録時の develop | 同上（2026-12-04 Phase 0 で `git fetch` し、基準コミット以降の develop の変更なしを確認） |
| 取得方法 | 読み取り専用の shallow clone（クラウドの作業環境） |
| 作業ツリー・stash | 作業環境のクローンは差分なし・stash 0件。利用者の端末のローカル作業ツリー・stash は **UNVERIFIED**（端末に接続していない）。既存の stash には一切触れていない |
| 本番DB | **未参照**（読み取りも行っていない。Render Shell 不使用） |
| ドライブ | 読み取りのみ（ルール目次・判断台帳・重なり・食い違い・神社のDB の見出しと一部列、Shrine Demand 調査記録） |
| 対象顧客 | 国籍を問わず、神社を日常的に訪れ、その歴史・信仰・文化的背景を理解したい人 |

### 用語（本書の区分）

- **事実（Verified）**：リポジトリ・ドライブで直接確認したこと（静的確認）。
- **推論**：確認した事実から導いたこと。根拠を併記する。
- **仮説**：検証していない見立て。
- **母艦判断**：承認が必要な事項。本書は採否を決めない。

### 分類の定義（§7）

AVAILABLE ／ PARTIAL ／ MISSING ／ UNVERIFIED ／ NOT_APPLICABLE。
「確認できなかった」ものは MISSING ではなく UNVERIFIED とする。リポジトリのスキーマ・シード・ドライブの行数から本番の充足を推定しない。本番の正式登録数と Knowledge の充足は別KPIとして扱う。

---

## 母艦承認の記録（2026-12-04）

母艦は、本監査の提出（A06-3 の判断事項 D-A〜D-I を含む）を受け、2026-12-04 に次の10項目を、下記の承認の範囲内で APPROVED とした（根拠：同日の母艦承認文書「Mother Ship Approval — Knowledge & Cultural Experience Coverage Audit」。原監査の基準コミットは `78f9bf8`）。

| # | 承認された事項 | 承認の範囲（境界） |
| --- | --- | --- |
| 1 | 監査成果物 A01〜A06 を `docs/audit/` に保存する | 本書の作成のみ |
| 2 | develop 向けの文書だけの PR を作る | マージは承認外 |
| 3 | インバウンド v1.1 と Eligibility Contract の関係を調査する | 調査のみ。正本の契約は変更しない |
| 4 | 日本語と英語で共通の知識領域を持つことを製品の方向として採用する | 既存の公開の適格性ルールに従う。実装は承認外 |
| 5 | 既存の翻訳の保存構造の再利用を調査する | 調査のみ |
| 6 | `sort_order` の意味を調査し、明示的な定義を提案する | 調査・提案のみ |
| 7 | 歴史の年代の精度・不確かさ・時系列の表現を調査する | 調査のみ |
| 8 | 関連神社、共通祭神、歴史人物、参拝作法、御祭神の出典表示を、それぞれ別に調査する | 調査のみ |
| 9 | 既存の承認済みの読み取り専用の本番集計の方法を特定する | 方法と集計範囲が母艦の明示承認を受けるまで、本番への問い合わせを実行しない |
| 10 | 既存の顧客インタビューと新宿の参拝記録を見直し、顧客価値の仮説を検証する | 需要・支払意思を作り出さない |

- 調査・設計の承認は、実装の承認ではない。
- 実行順序：Phase 0（本書の記録）→ Phase 1（ガバナンスの整理）→ Phase 2（知識・文化体験の設計調査）→ Phase 3（本番集計の準備）→ Phase 4（市場検証）。Phase 1〜4 は Phase 0 のレビュー後に別途着手する。
- 変えないもの：既存の Identity・Gate の契約、Batch 最大5社、Operating Group 目標10社、本番登録目標1,500社、Knowledge 充足を独立KPIとすること、既存の stash、推薦・順位付け、Mobile の開発保留、正本文書。
- ドライブの正本・判断台帳は、同期の範囲が承認されるまで更新しない。本書の作成にあたってもドライブは変更していない。

---

## 0. Preflight の結果

| 項目 | 結果 | 根拠 |
| --- | --- | --- |
| 現在のブランチ・HEAD | 監査時：develop @ `78f9bf8`。Phase 0 記録時：`docs/knowledge-cultural-experience-coverage-audit`（`78f9bf8` から分岐） | `git log -1`、`git branch --show-current` |
| origin/develop | `78f9bf8`（2026-12-04 Phase 0 の `git fetch` 後も同じ。基準コミット以降の変更なし） | `git rev-parse origin/develop` |
| 作業ツリー・stash | クローン：差分なし・`git stash list` 0件。利用者のローカル：UNVERIFIED | 端末未接続 |
| ドライブの正本の更新 | Phase 0 で再確認。関係する正本（ルール目次・判断台帳・Data Governance Contract・Product Philosophy v2・Shrine Demand 調査記録・Data Growth 母艦承認記録）の最終更新は 2026-12-03 18:51 UTC 以前で、監査後の変更なし | ドライブのファイル更新日時 |
| `CLAUDE.md` | 読了。AI共通ルールは Data Governance Contract §8 を参照する薄い入口 | `CLAUDE.md` |
| `docs/core/product-philosophy.md` | 読了。同期された写し（正本：ドライブ Product Philosophy v2、2026-12-02） | 同ファイル冒頭 |
| `docs/core/data-governance-contract.md` | 読了。§8（AI共通参照ルール）に従って作業 | 同 §8 |
| ルール目次・判断台帳 | 読了。承認済み：D-1、MD-06/11/12、MD-16〜23、K-A1〜K-A8、参拝需要調査記録（未採番）。PENDING：MD-01〜05、07〜10、13〜15 | ドライブ「KAMI MUSUBI ルールの目次」判断台帳タブ |
| 必須の正本が読めない／矛盾して停止した監査 | **なし**（本監査に必要な正本は読めた）。ただし §A01-4 の食い違いは未解決のまま記録する | — |

---

## A01 — Canonical Source Inventory

### A01-1 正本（Canonical）

| 区分 | 文書 | 場所 | 版・日付 | 本監査での用途 |
| --- | --- | --- | --- | --- |
| 製品方針 | Product Philosophy v2 | ドライブ（写し：`docs/core/product-philosophy.md`） | 2026-12-02 | 体験の責務、§8 情報の信頼性 |
| データ管理 | Data Governance Contract v1 | ドライブ（写し：`docs/core/data-governance-contract.md`） | v1、2026-12-03 | §4 Identity、§6 変換、§8 AIルール、§11 KPI |
| 判断 | ルール目次・判断台帳 | ドライブ | 2026-12-03 更新 | 母艦判断の状態 |
| Knowledge | Shrine Knowledge Contract | `docs/knowledge/shrine-knowledge-contract.md` | 目次「有効（ドライブに対応文書なし）」 | 祭神・由緒・伝承・分類の契約 |
| Citation | Fact Source Citation Contract | `docs/knowledge/fact-source-citation-contract.md` | 同上 | Fact単位の出典位置（locator） |
| Profile | Shrine Profile Spec | `docs/knowledge/shrine-profile-spec.md` | 同上 | 項目・層 |
| Data入力 | Shrine Data Guide | `docs/knowledge/shrine-data-guide.md` | 同上 | 入力基準 |
| Identity | Production Candidate Linkage Contract／Candidate Master Contract | `docs/knowledge/` | 同上 | ID を混同しない（本監査では変更なし） |
| Gate | Shrine Expansion Unified Gate Contract | `docs/knowledge/shrine-expansion-gate-contract.md` | 同上 | G0〜G8／C4〜C7（変更なし） |
| Recommendation | Recommendation Eligibility Contract | `docs/knowledge/recommendation-eligibility-contract.md` | 同上 | 推薦条件（文化情報の公開条件とは別） |
| Publication（見どころ） | 見どころの公開判定 | `backend/temples/services/highlight_publication.py`（説明は `docs/audit/highlights-publication-gate.md`） | 目次 2026-11-21 | 見どころの公開条件 |
| Reason | Recommendation Reason Contract | `docs/core/recommendation-reason-contract.md` | — | 伝承は常に hedge（TRADITION_ALWAYS_HEDGED） |
| 周辺歴史スポット | DB登録候補判定ルール v1.3（正式）第9章／`docs/product/shrine-nearby-spot-spec.md` | ドライブ＋リポジトリ | 2026-11-24 承認。**実装は未着手**（spec 冒頭） | K05・周辺の歴史文化 |
| 海外向け | インバウンド向け神社選定・情報設計ルール v1.1、指示書 v1.1、英語の特徴語の当てはめ表、旅行パスの方針 | ドライブ | 2026-11〜 | 英語版の体験 |
| 英語の表示 | 「神社に付けている語の一覧」の英語表示の決まり | ドライブ | 2026-11-17 監修済み。**コード未反映**（目次メモ） | A05 |
| Journey | Journey Timeline Design | `docs/product/journey-timeline-design.md`（Active） | — | 参拝の記録の時系列（歴史年表とは別物） |
| 歴史テーマ | History Theme Taxonomy | `docs/product/history-theme-taxonomy.md`（Active） | — | 相談の意味文脈7分類（文化分類ではない） |

### A01-2 草案・作業文書（正本として扱わない）

| 文書 | 場所 | 分類 | 備考 |
| --- | --- | --- | --- |
| 文章と見どころの選定・表現ルール v1.0（案） | ドライブ | 草案（目次の状態「案（作成中）」） | 未決3件。見どころの文章の指針として参照のみ |
| Shrine Demand and Experience Growth Strategy v1.0 | ドライブ（同期：`docs/audit/shrine-demand-and-experience-growth-strategy.md`） | 承認済み調査記録（RESEARCH_DOCUMENTATION_ONLY） | 選定契約ではない。体験価値6軸の出典 |
| `claude/*.md`（プロジェクト文書 6件：position-evidence 改訂案 v1/v2、highlight 推薦計画、highlights 詳細統合計画、answer-text 計画、inbound trip pass 計画） | claude.ai プロジェクト | Claude の作業文書 | 独立した正本仕様として扱わない |
| `data-governance-v1-sync-design.md`／`review-response.md`／`.diff` | claude.ai プロジェクト | 作業文書（同期設計） | 承認内容の参照先としてプロジェクト指示が指定 |
| KAMI MUSUBI 指示書（Claude Code 用）2件と `claude_code_instructions_*.md` 2件 | ドライブ | 作業指示（後者は前者の写しと推論：タイトル・作成時刻・サイズがほぼ同じ） | MD-23 により移動・削除はしない。分類の記録のみ |
| `dg04-wave0-readiness-baseline-r2.md`、`DG-02_data_reconciliation_report.md`、`A_DG-02_report_v2.md` | ドライブ | 作業報告・監査記録 | 本監査では内容を正本として使っていない |
| 見どころ下書き（乃木・花園・明治神宮）、判定シート、歴史fact53候補チェック、参拝記録（新宿） | ドライブ | 調査・作業記録 | 公開の根拠にならない（下書き） |

### A01-3 監査記録・旧版（当時の記録として参照のみ）

| 文書 | 備考 |
| --- | --- |
| `docs/audit/experience-architecture-v2-existing-assets-audit.md`（PR #3565） | 本監査と範囲が大きく重なる。本番集計（2026-12-02 05:29 UTC）を含むが、**当時の記録**であり現在値として使わない |
| `docs/audit/shrine-cultural-content-compatibility.md`（2026-11-21） | Story/History/Highlights の整合監査。結論「実装は STOP」 |
| `docs/audit/domestic-inbound-parity-audit.md`、`deep-dive-readiness-content-sufficiency.md` | 参照のみ |
| ドライブ「KAMI MUSUBIの中核設計」、7月以前の「CORE」「知識」系 | 旧版・写し（CLAUDE.md の新旧の決まり） |

### A01-4 未解決の食い違い

| # | 内容 | 状態 |
| --- | --- | --- |
| C-1 | 「出すかどうか」の決まりが2つある（インバウンド v1.1 ①「説明可能性・現地ルール」と、Eligibility Contract「祭神か歴史の事実1件以上」）。関係が未定義 | ドライブ「重なり・食い違い」#7 で「要確認」のまま。本監査でも推測で統合しない |
| C-2 | Shrine Demand 調査記録（ドライブ）の冒頭は「同期状態：未実施」だが、判断台帳の Notes は「Repository同期済み（PR #3581、2026-12-03マージ）」。リポジトリの写し（`docs/audit/shrine-demand-and-experience-growth-strategy.md` 25行）は「正本の冒頭の『同期状態：未実施』は、正本の保存時点の記述をそのまま残した」と説明している | 事実。ドライブの正本の冒頭は保存時点の記述のまま。どちらを直すかは決めていない（解消しない。Phase 1 で調査） |
| C-5 | 同じリポジトリの写しの冒頭（7行）は「K-A1〜K-A8 は PENDING のまま」と書くが、判断台帳は K-A1〜K-A8 を APPROVED（Approved At 2026-12-03、根拠「KAMI MUSUBI — Data Growth 母艦承認記録」）としている。その承認記録のドライブ上の作成時刻は 2026-12-03T18:49:47Z（= 2026-12-04 03:49 JST）で、写しの同期（PR #3581、2026-12-03 18:54 JST マージ）より後 | 事実（時刻はドライブのファイル情報）。写しは同期時点では正しく、その後の承認で古くなったと推論する。台帳の承認日（2026-12-03）と記録の作成時刻（JST では 12-04）の関係は UNVERIFIED。解消しない（Phase 1 で調査） |
| C-3 | 英語の特徴語の当てはめ表のタイトルが「10社」のまま（対象は25社） | 既知（「重なり・食い違い」#3） |
| C-4 | Knowledge Contract は創建年について「確定年・推定年代・不詳を区別し、不詳は空文字と区別する値を持つ」とするが、Model は `period_text`（自由記述）と `event_date`（確定日のみ）しか持たない | 契約側が「To-Be」と明記（`shrine-knowledge-contract.md` 318〜346行）。矛盾ではなく未実装の差分 |

---

## A02 — Knowledge Coverage Matrix

### A02-1 列の意味

- **Source**：その種類の情報を支える出典の型が契約に定義されているか。
- **Research**：ドライブ・リポジトリに調査資産があるか（**本番の充足ではない**）。
- **Contract**：Knowledge 系契約が意味・確認状態を定義しているか。
- **Storage**：Model に専用の保存先があるか。
- **API**：神社詳細などの API が返すか。
- **UI**：Web の画面に出ているか（Mobile は §A05）。
- **L10n**：英語で提供できるか。
- **Publication**：公開判定（Evidence Gate／見どころ公開判定）が定義されているか。本番の公開件数は全て UNVERIFIED。

### A02-2 マトリクス

| ドメイン | Source | Research | Contract | Storage | API | UI（Web日本語） | L10n | Publication |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **K01 祭神** | AVAILABLE | AVAILABLE | AVAILABLE | AVAILABLE | AVAILABLE | AVAILABLE | MISSING | AVAILABLE |
| **K02 由緒・歴史** | AVAILABLE | AVAILABLE | AVAILABLE | PARTIAL | AVAILABLE | AVAILABLE | MISSING | AVAILABLE |
| **K03 神話** | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | MISSING | PARTIAL |
| **K04 信仰** | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| **K05 建築・自然** | AVAILABLE | PARTIAL | AVAILABLE | AVAILABLE | PARTIAL | PARTIAL | PARTIAL | AVAILABLE |
| **K06 祭祀・文化（作法を含む）** | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | PARTIAL | MISSING | PARTIAL |
| **K07 関係** | PARTIAL | PARTIAL | PARTIAL | MISSING | MISSING | MISSING | MISSING | MISSING |

### A02-3 根拠（ドメインごと）

#### K01 祭神

- Storage：`ShrineDeity`（`backend/temples/models.py:497`）に `display_name`・`canonical_name`（509行）・`role`・`sources`・`verification_status`・`confidence`。集合祭神 `ShrineDeityCollective`（544行）は runtime selector が認めたものだけ詳細に出る。神社横断の `Deity`（1614行）は API・推薦から参照されていない（PR #3565 §5.2 の記録と一致、静的確認）。
- API：`ShrineDeitySerializer`（`api/serializers/shrine.py:59-83`）。詳細は `decide_detail_display_state` が full/disputed のものだけ（同 353-364行）。
- UI：`apps/web/src/components/shrine/detail/ShrineFactSection.tsx`。**御祭神の出典は画面に出していない**（ルール目次 2026-11-27 行「御祭神の出典は今も画面に出していない（対象外）」）。
- Research：ドライブ「神社のDB」神社詳細タブに `fact_type=deity`・`deity_canonical_name`・`deity_role`・`verification_status`（見出し確認）。
- L10n：祭神の英語名・読みのフィールドなし（Model に言語別の欄なし）。英語版詳細は祭神を出さない（`apps/web/src/features/en-shrine/buildEnShrineDetailModel.ts:104-115` のセクションは名称・所在地・特徴語・アクセスのみ）。

#### K02 由緒・歴史

- Storage：`ShrineHistory`（`models.py:749`）。`history_type`（762行：official_origin / founding / historical_event / tradition / regional_context / editorial_summary）、`period_text`（765行、自由記述）、`event_date`（771行、確定日のみ）、`sort_order`、`sources`。Fact単位の出典位置 `ShrineFactSourceCitation`（805行）。
- **PARTIAL の理由**：契約が求める「時期の精度（確定・推定・不詳）」「神社との関連（直接か周辺か）」「現在の体験との関係」（`shrine-knowledge-contract.md` 339-357行）に対応する専用フィールドがない。
- API：`ShrineHistorySerializer` が `history_type`・`period_text`・`event_date`・`sources` を返す（`api/serializers/shrine.py:85-110`）。`ShrineFactSourceCitation.locator_text` は API に出ていない（`api/` と `apps/web/src` に `locator` の参照なし。契約上も additive provenance のみ）。
- UI：歴史カードごとに種類ラベル・`period_text`・本文・出典の折りたたみ（`ShrineFactSection.tsx:68-120`、PR #3544）。
- Research：ドライブ「神社のDB」シート1に歴史調査列（「対象時代」「確認済みの歴史・出来事」「伝承・信仰（史実と区別）」「歴史資料・出典URL」「歴史情報の検証状態」）。同神社詳細タブに `history_type`・`period_text`・`event_date`。

#### K03 神話

- Contract：神話という分類は契約にない。`tradition`（伝承・社伝）が最も近い（`shrine-knowledge-contract.md` 359-363行）。Product Philosophy v2 §8 は「事実、伝承、編集上の解釈、AIによる解釈を区別する」とするが、神話を独立区分にしていない。
- Storage／API／UI：`history_type=tradition` として保存・返却・「伝承」ラベル表示（`apps/web/src/lib/shrine/shrineHistoryTypeLabels.ts:14-21`）。記紀神話・神話上の出来事・神話上の人物を区別する構造はない。
- 英語版：興味の選択肢に「Mythology & Legends」がある（ルール目次 2026-11-29 行）が、これは推薦用の特徴語への対応づけであり、神話の本文を提供するものではない。
- 推論：神話は「伝承の一種」として既存構造で表現できるが、「神話か社伝か」は区別できない。

#### K04 信仰

- 既存資産：ご利益タグ（`GoriyakuTag`、ご利益の出典の決まりはドライブ 2026-11-18）、ご利益概念レジストリ（`backend/temples/domain/goriyaku_concepts_v1.py`）、祈祷・現行案内の記載 `ShrineSourceFact`（`models.py:895`、**Runtime からは読まれない Foundation**）、`history_theme`（271行、相談の意味文脈。Fact ではない）。
- 信仰体系（八幡信仰・稲荷信仰など）の構造はない（PR #3565 §5.2 の記録と一致、静的確認）。
- L10n PARTIAL：英語の特徴語（Story 系）に信仰関連の語があるが、ご利益の英語訳語はコード未反映（ルール目次 2026-11-17 行。`People pray here for` はコードに存在しない＝grep 0件）。

#### K05 建築・自然

- Storage：`ShrineHighlight.Category` に architecture／cultural_heritage／nature／historical_site（`models_highlights.py:53-59`）。翻訳 `ShrineHighlightTranslation`（ja/en、161行以降）、出典 `ShrineHighlightSource`、由緒との接続 `ShrineHighlightHistory`。
- Publication：公開状態・見どころの確認状態・確認済み出典1件以上・その言語の翻訳承認（`highlight_publication.py`、目次 2026-11-21 行）。
- **API PARTIAL**：詳細 API は見どころを日本語だけ返す（`api/serializers/shrine.py:229` `HIGHLIGHT_DETAIL_LANGUAGE = "ja"`）。英語の翻訳を保存できても返さない。
- UI：`ShrineHighlightSection.tsx`（Web 日本語）。Mobile は見どころ未表示（目次 2026-11-26 行）。
- 周辺歴史スポット：仕様は承認済みだが Model・API・UI なし（`docs/product/shrine-nearby-spot-spec.md` 冒頭「実装は未着手」、コードに `NearbySpot` なし）。
- 英語：特徴語（Sight／Feel 系、`ShrineFeatureWordEn`）が英語版詳細の「scenery_experience」に出る。

#### K06 祭祀・文化（参拝作法を含む）

- Storage：見どころ category `ritual_festival`（日付・季節の属性なし）、`ShrineSourceFact`（祈祷の記載、Runtime 未接続）。
- 参拝作法（二拝二拍手一拝・手水など）：**Knowledge として保存する構造・契約・UI はない**。コード上の出現は利用規約・英語特徴語・LLM orchestrator・シード1件などの散発的な記述のみ（grep 結果、文化情報としての提供経路ではない）。
- 年中行事・祭礼の日付：構造なし。
- 英語：「Rituals & Performances」の興味選択肢と特徴語（F_FESTIVAL など）はあるが、行事の説明本文はない。

#### K07 関係

- 明示的な神社間関係（分霊元・勧請元・本社／摂末社）：構造なし。
- 共通祭神：`ShrineDeity.canonical_name` の一致で「推定類似」は算出可能だが、神社横断の問い合わせ API はない（PR #3565 §5.4・§6.2 の記録、静的確認でも該当 API なし）。
- 歴史人物：構造なし（本文の自由記述にのみ登場）。
- Product Philosophy v2 §8：「共通祭神による文化的共通点と、勧請・分霊などの歴史的関係を区別する」「新たな文化分類および関係データの登録・公開条件は、別途の母艦承認を必要とする」。MD-03（関連神社）・MD-14（関係の審査ルール）は PENDING。

### A02-4 事実・伝承・神話・学説・アプリの解釈の区別

| 区分 | 既存の表現 | 判定 |
| --- | --- | --- |
| 確認済みの事実 | `history_type` ∈ founding／historical_event／official_origin＋`verification_status` ∈ source_confirmed／reviewed＋出典 | AVAILABLE（3軸は独立。`shrine-knowledge-contract.md` 836-852行） |
| 神社の伝承（社伝） | `history_type=tradition`。推薦理由では常に hedge（`recommendation-reason-contract.md` 90-98行） | AVAILABLE。ただし**神社詳細では本文をそのまま表示し、ラベル「伝承」で区別する**（hedge は入力時の文体ルールに依存） |
| 神話 | tradition に含まれる | PARTIAL（社伝と神話の区別なし） |
| 学説・学術的解釈 | `source_type=academic` はあるが、Fact 側に「学説」区分なし。`regional_context` が近い | PARTIAL |
| 編集要約 | `editorial_summary` | AVAILABLE（契約上は追跡可能性が必須） |
| アプリが生成した解釈 | 推薦理由（Interpretation／Action）、`history_theme`、見どころの `historical_connection`（由緒の言い換えに限定）、Deep Dive（選択済みFactの言い換えに限定、`docs/product/deep-dive-answer-generation-contract.md` §1） | AVAILABLE（責務は契約で分離）。Deep Dive の本番LLM有効状態は UNVERIFIED |
| AI 生成の下書き | 表示不可（`shrine-knowledge-contract.md`「AI Generated Draft」）。Model の history_type に `ai_generated_draft` はない（契約は To-Be 案として列挙） | 表示されない設計は AVAILABLE |

---

## A03 — Historical Timeline Readiness

### A03-1 結論

- **事実**：既存の資産で「1社の中で、由緒・歴史カードを年代の手がかり付きで並べる」ことは、現在の神社詳細の延長として**表示上は可能**（`period_text` は既に API と Web に出ている）。
- **事実**：一方、「年表として正しく順序づける」「複数の神社や人物を横断して時系列で探索する」ための構造（並べ替え可能な年代値、精度・不確かさ、出来事の同一性、人物・関連神社への参照）は**ない**。
- **推論**：既存資産だけでの年表は、**「編集上の順序（`sort_order`）に沿った物語的な並び」まで**が安全な範囲。年代で機械的に並べると、伝承の年代を史実の年代と同じ軸に置くことになり、Knowledge Contract（伝承上の年代を確定年と同じ数値へ押し込まない、344-346行）に抵触するおそれがある。

### A03-2 要素ごとの対応

| 要素 | 既存の対応 | 分類 | 根拠 |
| --- | --- | --- | --- |
| 出来事の同一性 | `ShrineHistory` の行（PK）。安定キーなし（見どころ・`ShrineSourceFact` は `stable_key` を持つ） | PARTIAL | `models.py:749-803` |
| 日付・時代 | `event_date`（確定日のみ）、`period_text`（自由記述） | PARTIAL | 765-771行 |
| 精度・不確かさ | 専用フィールドなし。`period_text` に「頃」「（伝承）」などを文字で書く運用 | MISSING（構造）／運用で PARTIAL | 同上、契約 339-346行 |
| 出来事の説明 | `title`・`content` | AVAILABLE | — |
| 関連する神社 | `shrine` FK（自社のみ） | PARTIAL | 他社との関係なし |
| 関連する祭神 | なし（本文にのみ） | MISSING | — |
| 関連する歴史人物 | なし | MISSING | PR #3565 §5.2 |
| 出典 | `sources`（M2M）＋`ShrineFactSourceCitation`（locator、API 非公開） | AVAILABLE | 805行 |
| 証拠の区分 | `history_type`＋`verification_status`＋`confidence` | AVAILABLE | 契約 836-852行 |
| 公開可否 | `evidence_gate.decide_detail_display_state`（full／disputed のみ表示） | AVAILABLE | `api/serializers/shrine.py:232-242` |

### A03-3 監査項目ごとの資産

| 監査項目 | 既存資産 | 分類 |
| --- | --- | --- |
| 創建の伝承 | `tradition`／`founding` | AVAILABLE（構造）。本番件数 UNVERIFIED |
| 最古の文献上の言及 | 専用区分なし。`historical_event` の本文に含まれ得る | PARTIAL |
| 遷座・再建 | `historical_event`（契約が明示） | AVAILABLE（構造） |
| 歴史的出来事 | `historical_event` | AVAILABLE（構造） |
| 歴史人物 | 構造なし | MISSING |
| 信仰・祭祀の変化 | 専用区分なし（本文に含まれ得る） | PARTIAL |
| 社殿建築の変遷 | 見どころ（architecture）と `historical_event` に分散。年代と建造物の対応構造なし | PARTIAL |
| 神社制度の変化（社格・神仏分離など） | 専用区分なし。`regional_context` が近い | PARTIAL |
| 現代の文化的慣習 | 構造なし（見どころ ritual_festival のみ、日付なし） | PARTIAL |

### A03-4 データ側の手がかり（**本番の充足ではない**）

| 資産 | 観測 | 注意 |
| --- | --- | --- |
| リポジトリの Knowledge シード 27 ファイル（`backend/temples/data/knowledge_seeds/`） | 由緒・歴史 247件。`period_text` あり 225件、`event_date` あり 11件。種類：historical_event 130、tradition 77、founding 24、regional_context 10、official_origin 6 | シードは本番の写しではない。本番の件数は UNVERIFIED |
| 同シードの `period_text` の形（簡易な文字パターン判定） | 西暦年あり（不確かさの語なし）115、西暦年＋「頃・説・伝承」など 52、時代・天皇の御代だけ 39、その他 19、空 22 | 判定は粗い（例：「大正2年」は「その他」に入る）。年表の並べ替え可能性の目安にとどまる |
| tradition の `period_text` | 77件中、時代・御代だけ 25、不確かさ付きの年 23、年だけ 16 | 伝承の年代が年だけで書かれている行がある。年表で史実と同列に並ぶ危険 |
| ドライブ「神社のDB」シート1 の歴史調査列 | 「対象時代」等が入力された行 181、「確認済みの歴史・出来事」「出典URL」「検証状態」が入力された行 246（2026-12-04 取得）。検証状態は自由記述（「要再確認」65 など） | 調査データ。MD-18 により機械的に DB の確認状態へ変換しない |

### A03-5 実現可能な表示の選択肢（提案。採否は母艦判断）

| 案 | 内容 | 既存資産で可能か | リスク |
| --- | --- | --- | --- |
| T-0 | 現状維持（種類別グループ表示） | 可能（実装済み） | 時系列の理解は利用者任せ |
| T-1 | 1社の中で `sort_order` 順に並べ、`period_text` を見出しに添える「物語順」表示 | 可能（API 変更なし）。ただし `sort_order` が年代順で入力されているかは UNVERIFIED | `sort_order` の意味が「表示順」か「年代順」か契約で未定義 |
| T-2 | T-1＋伝承と史実を別レーンに分ける | 可能（`history_type` で分けられる） | 神話と社伝は区別できない |
| T-3 | 年代値で機械的に並べる年表 | **不可**（並べ替え可能な年代値・精度がない） | `period_text` を解析して年を作ると「日付の捏造」に近くなる |
| T-4 | 神社・人物を横断する年表 | **不可**（人物・関係の構造なし。MD-03／MD-14 PENDING） | — |

スキーマ変更（精度・人物・関係）の提案は本書では行わない（承認済みの決定として扱わない）。

---

## A04 — Cultural Experience Coverage

### A04-1 表の読み方

各行は「出典・契約 → Model → API → UI（Web日本語）」をたどった結果。本番データの有無は全て UNVERIFIED（本番未参照）。参考として PR #3565 の 2026-12-02 時点の集計を「当時の記録」として併記する。

### A04-2 参拝前

| 体験 | 経路 | 分類 | 根拠・注記 |
| --- | --- | --- | --- |
| 神社の発見 | 相談（`/concierge`）、地図（`/map`）、コンパス（`/compass`）、一覧（`/shrines`） | PARTIAL | 相談・方位・地図の入口はある。**文化的好奇心を起点にした入口はない**（Product Philosophy v2 写しの「現行実装との差分」：Cultural Discovery の入口は未実装） |
| 祭神・歴史の情報 | `ShrineDeity`／`ShrineHistory` → 詳細 API → `ShrineFactSection` | AVAILABLE（構造・画面）／本番充足 UNVERIFIED | 当時の記録：祭神 110/131、由緒 112/131（PR #3565 §6.1） |
| 文化的背景 | 見どころ・Deep Dive・推薦理由 | PARTIAL | 見どころの公開は当時 2/131。Deep Dive は Web で `ShrineDeepDivePrompt` を表示（`ShrineDetailArticle.tsx:869`） |
| 関連神社の発見 | なし | MISSING | 関係データ・API なし（K07）。MD-03 PENDING |

### A04-3 参拝中

| 体験 | 経路 | 分類 | 根拠・注記 |
| --- | --- | --- | --- |
| 建築の特徴 | 見どころ（architecture／cultural_heritage） | PARTIAL | 構造と画面はある。公開件数が少ない（当時 2社） |
| 自然・神聖な要素 | 見どころ（nature）、英語特徴語（scenery） | PARTIAL | 同上。日本語版は特徴語を使わない |
| 文化的な見どころ | 見どころ＋由緒への相互リンク（`ShrineFactSection.tsx` 102-117行「現地で見られる場所」） | PARTIAL | 同上 |
| 参拝作法・祭祀の情報 | なし | MISSING | K06。構造・契約・画面なし |
| 現地で位置を示す | 見どころの `location_hint`、Position 契約 | PARTIAL | 境内の地図・順路はない（`sort_order` は参道の順番と目次で定義） |

### A04-4 参拝後

| 体験 | 経路 | 分類 | 根拠・注記 |
| --- | --- | --- | --- |
| 参拝の記録 | `Visit`（`models.py:1404`）→ `/api/visits/`、`/api/shrines/<id>/visit/` → Web は詳細内の「参拝済み」判定だけ（`ShrineDetailArticle.tsx:634-636`） | PARTIAL | Web に参拝一覧の画面なし。Mobile の参拝回数は詳細を開くたびに増える既存の不整合（MD-07 PENDING） |
| 個人の振り返り | `ShrineReflection`（1429行）→ `/api/shrines/<id>/reflection/`、`/api/reflections/` → Web は詳細の `ShrineReflectionPrompt` | PARTIAL | Web に振り返り一覧なし。`/mypage/history` は相談履歴（`app/mypage/history/page.tsx`） |
| 関連する文化知識 | なし（保存した文化の構造なし） | MISSING | MD-04 PENDING |
| 次の探索 | Journey Timeline API（`api/urls.py:137`）は Web 未使用、Mobile にあり | PARTIAL | 文化的な次の一歩（関連神社・同じ祭神）への導線なし |

---

## A05 — Global Knowledge Readiness

### A05-1 既存の多言語の構造

| 対象 | 日本語 | 英語 | 根拠 |
| --- | --- | --- | --- |
| 神社名 | `name_jp` | `name_romaji`（ローマ字表記のみ。英語名ではない） | `models.py:243-244` |
| 祭神 | `display_name`／`canonical_name` | なし | 497行以降 |
| 由緒・歴史 | `title`／`content`／`period_text` | なし | 749行以降 |
| 見どころ | 翻訳（ja） | 翻訳（en）を保存可能。**詳細 API は ja 固定** | `models_highlights.py:161-177`、`api/serializers/shrine.py:229` |
| 見どころの相談への答え | `ShrineHighlightAnswer`（language_code） | 保存可能 | `models_highlights.py:226` |
| 英語の特徴語 | — | `ShrineFeatureWordEn`（公式文言の引用・出典URL・確認日） | `models_feature_words_en.py:18-36` |
| 出典 | `ShrineKnowledgeSource.language` | 同 | 言語をまたいでも出典は同じ行を指せる（Fact の翻訳がないため実際には未使用） |
| 英語の表示用訳語（ご利益39語・神社の用語53語・季節5語） | — | ドライブで監修済み。**コード未反映** | ルール目次 2026-11-17 行、grep 0件 |

### A05-2 Web と Mobile の差（静的確認）

| 項目 | Web（日本語） | Web（英語 `/en/shrines/[id]`） | Mobile |
| --- | --- | --- | --- |
| 祭神・由緒 | 表示＋出典の折りたたみ | 表示しない | 表示（`ShrineKnowledgeFactSection.tsx`）。**出典は表示しない**（`apps/mobile/lib/shrineKnowledgeFact.ts:97`「Source UI未実装」） |
| 見どころ | 表示 | 表示しない | 表示しない |
| 英語特徴語 | 使わない | 表示 | 使わない |
| Deep Dive | 入口あり | — | API は使用（PR #3565 §6.2 の記録） |

Mobile の新規開発は保留のまま（本監査で再開しない）。

### A05-3 文脈の説明が必要な文化用語（例）

既存の英語表示の決まり（ドライブ「英語表示の決まり」タブ）で一部扱い済み。本監査で確認した、詳細画面に出る語のうち英語の説明がない主な語：

- 祭神の神名（例：大国魂神、少彦名神）— 読み・役割の説明欄なし
- 「由緒」「社伝」「創始」「伝承」「地域史」（history_type のラベル）— 英語ラベルなし（`shrineHistoryTypeLabels.ts` は日本語のみ）
- 鎮守・氏神、勧請・分霊、合祀、摂社・末社、式年遷宮、御朱印、ご利益
- 時代名・元号（例：寛永4年）— `period_text` は和暦表記のまま。西暦併記は入力者次第

### A05-4 共通の知識と、言語ごとの表現の分離

- **事実**：Product Philosophy v2 §6 は「国内版と海外版は既存の神社・Knowledge Model を共通知識基盤として利用する」と定める。
- **事実**：現在、共通知識（祭神・由緒）は日本語の本文しか持たず、英語版はそれを使わず、別系統の英語特徴語（公式文言の引用）で構成している。
- **推論**：共通知識を英語で出すには、Fact ごとの翻訳の保存先・承認状態・出典の保持方法を決める必要がある。見どころの翻訳モデル（言語別の行・review_status・公開判定に翻訳承認を含める）が、既存の再利用候補になる。採用は母艦判断。

---

## A06 — Gap & Priority Report

### A06-1 ギャップ一覧

優先度は本書の**提案**（P1＝既存資産の活用で効果が出やすい、P3＝承認・設計が先に必要）。工数は相対区分（S／M／L）。

| ID | 区分 | ギャップ | 顧客への影響 | 依存 | 再利用できる既存資産 | 工数 | 優先度（提案） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G-01 | DATA | 見どころの公開件数が少ない（当時 2/131、現在 UNVERIFIED） | 参拝中の体験（建築・自然）がほぼ届かない | DB登録候補判定ルール v1.3、Batch 上限5社、G7／個別承認 | ドライブの見どころ下書き（乃木・花園・明治神宮）、公開判定コード | M（1社ごとの人手確認） | P1 |
| G-02 | API／LOCALIZATION | 見どころの英語翻訳を保存できるのに、詳細 API は日本語固定 | 英語圏の利用者に、文化的な見どころが届かない | 英語版の提供範囲（MD-15 PENDING）、英語翻訳の承認データ | `ShrineHighlightTranslation`（en）、公開判定（言語別） | S〜M | P2（MD-15 次第） |
| G-03 | LOCALIZATION | 祭神・由緒に英語の保存先がない | 海外版の主要価値（歴史的・文化的な意味）を共通知識から出せない | 翻訳の保存方式の決定（母艦）、Fact 単位の翻訳承認 | 見どころの翻訳モデルの形、英語表示の決まり（ドライブ） | L | P3 |
| G-04 | LOCALIZATION | 監修済みの英語訳語（ご利益・神社の用語・季節）がコード未反映 | 英語版で用語が説明されない | 指示書（Claude Code 用、2026-11-17）がドライブにある | ドライブの訳語一覧 | S〜M | P2 |
| G-05 | CONTRACT | 時期の精度・不確かさの表現が契約上 To-Be のまま | 年表・時系列の理解を安全に提供できない | Knowledge Contract の改訂手順 | `period_text`、`history_type` | M（契約）＋L（データ） | P3 |
| G-06 | CONTRACT／GOVERNANCE | `sort_order` が「表示順」か「年代順」か未定義 | T-1（物語順）表示の可否が判断できない | Knowledge Contract | 既存シードの `sort_order` | S（定義の確認） | P2 |
| G-07 | CONTRACT／GOVERNANCE | 神社間関係・共通祭神・歴史人物の登録・公開条件が未定義 | 関連神社の発見・次の探索ができない | MD-03・MD-14 PENDING、Product Philosophy v2 §8 | `ShrineDeity.canonical_name`（推定類似の算出） | L | P3 |
| G-08 | CONTRACT／DATA | 参拝作法・祭祀・年中行事の Knowledge がない | 参拝中の「作法を知りたい」が満たせない | 文化分類（MD-02 PENDING）、出典の型 | 見どころ ritual_festival、`ShrineSourceFact`（祈祷） | M〜L | P3 |
| G-09 | UI | Web に参拝記録・振り返りの一覧がない（API はある） | 参拝後の蓄積が見えない | MD-04（保存した文化）、MD-07（Mobile 記録） | `/api/visits/`、`/api/reflections/`、`/api/journeys/timeline/` | M | P2 |
| G-10 | UI | 文化的好奇心を起点にした入口がない | 相談のない利用者の入口がない | MD-01（ナビゲーション）、MD-02、MD-13 PENDING | 神社詳細（相談なしで表示可能） | M〜L | P3 |
| G-11 | UI | 御祭神の出典を画面に出していない | 祭神の根拠を確かめられない | 目次で「対象外」と記録（2026-11-27） | 由緒の出典折りたたみ（`CollapsibleSourceList.tsx`） | S | P2（母艦確認） |
| G-12 | RESEARCH／GOVERNANCE | ドライブの歴史調査列（自由記述の時代・検証状態）を Seed へ移す条件が個別判断 | 調査済みの知識が本番に届くまでに時間がかかる | MD-18、Seed Schema 1.3、Batch 上限 | 神社のDB シート1・神社詳細・Knowledge出典 | M（1 Batch ごと） | P1（既存手順の範囲内） |
| G-13 | SOURCE | 公式サイトのない神社の、ご利益・英語特徴語の出典の扱いが未決 | 一部の神社で信仰・英語情報が空になる | ドライブ「ご利益タグの出典の決まり」未決事項 | 神社庁サイト（本人確認では STRONG） | — | 母艦判断 |
| G-14 | GOVERNANCE | 「出すかどうか」の決まりが2つあり関係が未定義（C-1） | 文化情報の公開条件と推薦条件が混同されるおそれ | 母艦判断 | — | S（判断） | P1（判断として） |
| G-15 | UI | Mobile が出典・見どころを出さない | Mobile 利用者の信頼性確認ができない | Mobile 保留（MD-05 PENDING） | — | — | 保留（対象外） |
| G-16 | API | Fact 単位の出典位置（locator）が API に出ない | 出典の「どこに書いてあるか」を示せない | Fact Source Citation Contract（additive のみと規定） | `ShrineFactSourceCitation` | S〜M | P3 |

### A06-2 既存資産の再利用の機会（REUSE_AND_VERIFY_FIRST に沿うもの）

1. **見どころの基盤**（Model・公開判定・Web 表示・由緒との相互リンク）は完成している。足りないのはデータ（G-01）と言語（G-02）。
2. **`history_type` の3軸分離**により、事実と伝承の区別は既に表示できる。年表を作らなくても「伝承」「歴史」を分けた読み物として価値を出せる（T-1／T-2）。
3. **ドライブの歴史調査列**（181〜246行に入力あり）は、史実と伝承を区別した下書きを既に持つ。MD-18 に従い個別に確認すれば Seed 化の材料になる（自動変換はしない）。
4. **`canonical_name`** で共通祭神の推定類似を算出できる（表示条件は MD-03／MD-14 の後）。
5. **Journey Timeline API**（参拝の時系列）は Web 未使用。参拝後の蓄積の表示に再利用できる候補（歴史年表とは別物）。

### A06-3 事実・仮説・母艦判断の区別

#### 事実（本書で確認）

- 祭神・由緒・出典・公開判定・種類ラベルの経路は Web 日本語で通っている。
- 見どころの英語は保存できるが API は日本語固定。
- 英語版詳細は祭神・由緒・見どころを出さない。
- 参拝作法・神社間関係・歴史人物・年代の精度の構造はない。
- 周辺歴史スポットは仕様承認済み・実装未着手。

#### 仮説（未検証）

- H-1：既存シードの `sort_order` は年代順で入力されていることが多い（検証には全件の目視が必要）。
- H-2：見どころの公開件数を増やすことが、参拝中の体験の改善に最も効く（利用データで未検証。**未検証の顧客価値仮説として維持**。Phase 4 で検証）。
- H-3：英語圏の利用者は、特徴語より由緒の本文（英語）を求める（インタビューで未検証。**未検証の顧客価値仮説として維持**。Phase 4 で検証）。

本書の優先度（P1〜P3）は構造上の取り組みやすさの順であり、顧客価値の順ではない。

#### 母艦判断が必要な事項

- D-A：「出すかどうか」の2つの決まりの関係（C-1／G-14）。
- D-B：英語版で共通知識（祭神・由緒・見どころ）をどこまで出すか（MD-15）。
- D-C：Fact の翻訳の保存方式（G-03）。
- D-D：`sort_order` の意味の定義と、T-1／T-2 表示の採否（G-06）。
- D-E：時期の精度・不確かさの契約化を進めるか（G-05）。
- D-F：関連神社・共通祭神の表示条件（MD-03・MD-14）。
- D-G：参拝作法・祭祀を Knowledge に含めるか、出典の型をどうするか（G-08、MD-02）。
- D-H：御祭神の出典を表示するか（G-11）。
- D-I：本番の現在値（Knowledge 充足・見どころ公開数）を読み取り専用の集計で取得するか（本監査では未取得）。

上記 D-A〜D-I は、2026-12-04 の母艦承認で「調査・設計の範囲」として扱いが決まった（冒頭「母艦承認の記録」）。いずれも採否の結論ではなく、実装は承認されていない。D-I は、集計の方法と範囲が別途承認されるまで実行しない。

---

## 付録 — ブロッキング依存と UNVERIFIED 一覧

| 種別 | 項目 |
| --- | --- |
| UNVERIFIED | 利用者のローカル作業ツリー・stash |
| UNVERIFIED | 本番の正式登録数、推薦適格数、祭神・由緒の充足、見どころの公開数、英語特徴語の充足（いずれも本監査で未取得。PR #3565 の数値は 2026-12-02 時点の記録） |
| UNVERIFIED | Deep Dive の本番 LLM 有効状態、Compass Weekly の本番提供状態 |
| UNVERIFIED | 既存シードの `sort_order` が年代順か |
| ブロッキング | MD-01・02・03・04・13・14・15（PENDING）に依存する G-07・G-08・G-09・G-10・G-02 |
| ブロッキング | C-1（2つの公開条件の関係）に依存する文化情報の公開範囲の議論 |

## 付録 — リポジトリと作業ツリーの状態

- 監査時：作業環境のクローン（develop @ `78f9bf8`）に変更なし。
- Phase 0（2026-12-04）：母艦承認の項目1・2に基づき、本書1ファイルだけを追加する文書だけの変更を作成した。DB・ドライブ・判断台帳・stash への書き込み、取り込み、マイグレーション、本番への問い合わせはしていない。
- 草案は claude.ai プロジェクトの作業文書 `claude/knowledge-cultural-experience-coverage-audit-draft.md` に残る（作業文書であり正本ではない）。
