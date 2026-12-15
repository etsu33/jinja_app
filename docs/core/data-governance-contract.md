> **Status: Active（同期された写し）**
>
> 本書は、Googleドライブ「KAMI MUSUBI — Data Governance Contract v1」の写しである。正本はドライブの文書であり、本書と意味が食い違う場合はドライブを優先する（`CLAUDE.md`、ドライブのルール目次）。
>
> 本書はデータ管理の責務分担・工程・承認の境界を定義する。既存の Gate、公開条件、Batch の上限、Identity の規則を変更せず、本番DBへの書き込み、取り込みの実行、実装を承認するものではない。

# KAMI MUSUBI — Data Governance Contract v1

## 同期情報

| 項目 | 内容 |
| --- | --- |
| 正本 | Googleドライブ「KAMI MUSUBI — Data Governance Contract v1」 `https://docs.google.com/document/d/1EDuQo3m2lxWdS2nv4KsiIFl6FxR_42-z76-frRFNAU4/edit` |
| 版 | v1 |
| 正本の決定日 | 2026-12-03 |
| 正本同期日 | 2026-12-03 |
| 母艦承認 | MD-16〜MD-23（いずれも APPROVED） |
| 承認の根拠 | Googleドライブ「KAMI MUSUBI 母艦承認記録（2026-12-03 Data Governance v1）」 `https://docs.google.com/document/d/1IP8Y3jBBDS_2jzw3wVLplde572Vj0t-s7p6I5h2D2y8/edit` |
| 判断の参照の入口 | ドライブ「KAMI MUSUBI ルールの目次（神社の選定・推薦・データ）」の「判断台帳」タブ |
| 関連監査 | PR #3569（`docs/audit/database-population-readiness.md`）、PR #3574（`docs/audit/data-governance-source-of-truth.md`） |
| 他の母艦判断 | MD-01 は 2026-12-15 に APPROVED（ナビの構成のみ。記録機能の実装は保留。判断台帳 MD-01、ドライブ「KAMI MUSUBI — Visual Direction v1 母艦承認記録（2026-12-15）」§11）。MD-02〜MD-05、MD-07〜MD-10、MD-13〜MD-15 は PENDING のまま |

---

## 本文（正本の写し）

### 1. 目的と適用範囲

KAMI MUSUBI のデータ構築を、機能開発と並行する独立した開発軸（Data Growth Track）として管理するために、ドライブとリポジトリの正本の責務、Identity の扱い、データ構築の工程と既存 Gate の対応、承認の境界、AIの参照ルールを定める。

本契約は次を変更しない。新しい Gate、公開条件、Identity の規則も追加しない。

- Product Philosophy v2
- Shrine Expansion Unified Gate Contract（G0〜G8、Catalog-only Track C4〜C7）
- Candidate Master Contract、Production Candidate Linkage Contract
- Shrine Knowledge Contract、Fact Source Citation Contract、Seed Schema
- Recommendation Eligibility Contract、Position Gate、Evidence Gate、Publication Gate
- D-1 Operating Group Decision（Data Build Batch 最大5社、Ready Handoff 最大5社、Operating Group 目標10社）
- 各リポジトリ文書の変更手順（Fixed Rule の FR-CHANGE-01 など）

### 2. 承認済みの判断

- MD-16 = PRESERVE_EXISTING_IDENTITY
- MD-17 = PRODUCTION_REGISTERED
- MD-18 = EVIDENCE_BASED_CONVERSION
- MD-19 = INDEPENDENT_APPROVAL_PIPELINE
- MD-20 = SHARED_RULE_THIN_ENTRYPOINT
- MD-21 = RESPONSIBILITY_SPLIT
- MD-22 = DRIVE_DECISION_REGISTER
- MD-23 = CLASSIFY_BEFORE_MOVE

判断の参照の入口はルール目次の「判断台帳」タブ、承認の根拠は母艦承認記録とする。

### 3. 正本の責務分担（MD-21）

| 領域 | 正本として管理するもの |
| --- | --- |
| Googleドライブ | 製品方針、調査データ（神社のDBなど）、承認（判断台帳と承認記録）、管理契約（本契約など） |
| リポジトリ | 既存の技術契約（docs/ の Core・Knowledge・Product の契約）、Schema、API契約、取り込み（Import）、実装、テスト |
| 本番DB | 登録済みのデータ（正本の文書ではなく、運用の状態） |
| GitHub（Issue・PR） | 作業の記録と差分 |

- ルール目次は、両方の正本への参照の入口であり、ルールの中身を持たない。
- リポジトリ固有の技術契約をドライブへ移さない。ドライブの文書の写しをリポジトリに置く場合は「同期された写し」とし、正本URL・同期日・版を記録する。写しを正本と表現しない。
- 正本の更新は、各領域の既存の変更手順に従う。

### 4. Identity（MD-16）

既存の Identity 契約を変更しない。

| 識別子 | 意味 | 正本 |
| --- | --- | --- |
| Production Shrine ID | 本番DBの神社の識別子 | 本番DB |
| Candidate ID | 追加候補の識別子 | Candidate Master Contract |
| Candidate → Production の対応 | `candidate_id → production_shrine_id` | Production Candidate Linkage Contract の専用 artifact |
| Drive ID | 神社のDB などの調査管理用の識別子 | ドライブの調査データ |

- これらを互いの代わりに使わない。
- 名称・住所などは照合の根拠として使える。ただし、それだけで未確認の Identity や Production Linkage を自動で確定しない。確定は Unified Gate の G1 と Linkage 契約に従う。

### 5. データ構築の工程と既存 Gate

検証・本番投入・完了判定は、Unified Gate Contract に従う。

| 工程 | 主な作業 | 従う既存契約 |
| --- | --- | --- |
| 1. 収集 | 候補と調査データを集める | G0 Discovery / Registry、Expansion Priority Policy |
| 2. 同定 | 候補と実在の神社を対応づける | G1 Identity / Duplicate、Candidate Master Contract、Linkage Contract |
| 3. 構造化 | 調査データを Seed の形にする | Shrine Knowledge Contract、Fact Source Citation Contract、Seed Schema（§6） |
| 4. 検証 | 位置・出典・モデル適合・事実・適格性・画面を確かめる | G2・G3（Product Surface Decision を含む）→ Recommendation Track：G4・G5・G6／Catalog-only Track：C4・C5 |
| 5. 本番登録 | 承認を得て本番に入れる | Recommendation Track：G7 Production Import Gate／Catalog-only Track：C6 Catalog Production Import |
| 6. 完了判定 | lifecycle を閉じる | G8 CORE READY Closure／C7 CATALOG_READY Closure |
| 7. 公開 | 利用者に見せる | Evidence Gate、Publication Gate、Recommendation Eligibility Contract |
| 8. 更新・保守 | 公式情報の変化・申請に応じて直す | 各契約、Unified Gate の Re-entry Contract、削除の決まり |

登録候補になったことや、Base Shrine が本番にあることは、推薦の適格性や完了を意味しない（Unified Gate G7 の fail-safe）。

### 6. 根拠に基づく Knowledge 変換（MD-18）

- 調査データの確認状態を、DB の確認状態へ機械的に置き換えない。
- 変換の必須条件は、Shrine Knowledge Contract、Fact Source Citation Contract、Seed Schema に従う。本契約は条件を追加しない。
- 条件を満たさない事実は変換せず、調査データ側に残す。

### 7. Batch Pipeline（MD-19）

- Data Build Batch は最大5社、Ready Handoff は最大5社とする（D-1）。
- Operating Group は、既存の凍結済み5社 handoff 2つをまとめた運用上の単位（目標10社）であり、新しい10社一括投入の単位ではない。
- 本番登録は、G7 または C6 の前提条件を満たしたうえで、母艦の明示承認ごとに独立して行う。
- 知識の取り込みを、機能開発のデプロイや本番の自動ブートストラップに組み込まない。

### 8. AI 共通参照ルール（MD-20）

対象：ChatGPT、Claude Code、Codex。Cursor、Copilot は任意で、専用の指示ファイルは作らない。

1. 作業の前に、その作業が依存する正本を確かめる。ドライブ側のルール・方針・判断はルール目次から、リポジトリの技術契約は docs/ と実装から辿る。
2. 作業に必要な正本にアクセスできない場合は、その正本に依存する作業を止め、その旨を伝えて必要な内容をもらう。リポジトリ内で完結し、ドライブの判断に依存しない作業まで一律に止めない。
3. 写し・旧版・監査記録を正本として扱わない。正本と写しが食い違う場合は正本を優先し、推測で統合しない。
4. 承認の状態は、判断台帳と、そこから辿れる承認記録で確かめる。PENDING の判断を推測で決めない。
5. Production Shrine ID、Candidate ID、Drive ID を混同しない（§4）。
6. 正本を変えるときは、その正本の領域の既存手順に従う。ドライブの正本を変えたときは、ルール目次と判断台帳を更新してから写しへ反映する。
7. 本番DBへの書き込み、取り込みの実行、ドライブの変更は、それぞれの承認がある場合だけ行う。

各AIの入口（CLAUDE.md、AGENTS.md、ChatGPT のプロジェクト指示）は、本節への参照と停止条件だけを持ち、本節を複製しない。各入口の既存の適用範囲・役割分担・承認境界は維持する。

### 9. 母艦判断の管理（MD-22）

- 判断台帳は、承認済み・未決の判断と、その根拠を参照する入口である。
- APPROVED の行は承認の記録を、PENDING の行は起票・提案の記録を根拠として示す。両者を区別する。
- 台帳に未登録でも、正式な承認記録を確認できる判断は無効にしない。台帳の登録漏れとして記録し、追って登録する。
- 承認日・内容を推測で補わない。
- 監査報告書の判断表は、その時点の記録とする。

### 10. 旧版・写しの扱い（MD-23）

- 移動・削除・名称変更の前に、分類（正本／写し／旧版／監査記録／草案）を記録する。
- 移動は分類の記録のあと、別の承認で行う。

### 11. KPI（MD-17）

| KPI | 定義 | 分母 | 区分 |
| --- | --- | --- | --- |
| 正式本番登録数 | 既存 Gate に従って正式に本番登録された神社の数（Recommendation Track と Catalog-only Track）。重複・テスト用・誤登録を除く | 目標1,500社 | 主目標 |
| 推薦適格数 | Recommendation Eligibility Contract を満たす神社の数 | 正式本番登録数 | 独立KPI |
| 祭神・由緒の充足 | 確認済みの祭神または由緒を持つ神社の数 | 正式本番登録数 | 独立KPI |
| 出典確認済みFact数 | 確認済みの出典につながる祭神・由緒の事実の数 | 祭神・由緒の事実の総数 | 独立KPI |
| 出典レコード数 | 出典の行の数（参考値。充足度ではない） | — | 参考 |
| 特徴語の充足 | 英語の特徴語を持つ神社の数 | 正式本番登録数 | 独立KPI |
| 見どころの充足 | 公開された見どころを持つ神社の数 | 正式本番登録数 | 独立KPI |

- 各KPIは、値・分母・取得日時をそろえて記録する。確認できていない値は UNVERIFIED とする。
- 独立KPIの目標値はここでは定めない。KPIのために既存の品質判定・公開判定を緩めない。

### 12. 承認と変更の境界

| 変更 | 従う手順 |
| --- | --- |
| 本契約・ルール目次・判断台帳 | 母艦の承認 |
| リポジトリの技術契約 | 各契約の既存の変更手順 |
| Fixed Rule | FR-CHANGE-01 |
| 本番登録 | G7・C6 の前提条件と母艦の明示承認 |
| ドライブ上の移動・削除・名称変更 | 分類の記録のあと、母艦の承認 |

### 13. 改訂

ドライブの本文を先に直し、ルール目次・判断台帳を更新したあと、リポジトリの写しを同期する（同期情報を更新する）。
