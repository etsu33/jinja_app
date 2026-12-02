# 1,500社に向けたデータ投入準備状況の監査

> **Status: Audit / Historical**
>
> 2026-12-02 時点の読み取り専用監査の記録である。現在有効な仕様の正本ではない。
>
> 本書は取り込み処理を実行せず、本番DB・Googleドライブ・リポジトリを読んだ結果だけを記録する。データ構築計画は「候補」として並べるだけで、実施順・MVP範囲・優先順位は決めない。未決の母艦判断は PENDING のまま返す。

## 1. 結論

1. **本番は131社で、目標1,500社の8.7%。** ドライブ「神社のDB」には1,362社の名前と住所があり、収集の段階では目標の90.8%まで来ている。収集と本番の間に約1,230社の差がある。
2. **本番の知識は「量は少ないが、取り込みの形式は揃っている」。**
   - 祭神は110社・301行。全行が `source_confirmed` で、全行が確認済みの出典につながっている。
   - 由緒は246行。内訳は `source_confirmed` が244行（112社）、`disputed` が2行（1社）。`source_confirmed` の244行は全行が確認済みの出典につながっている。`disputed` の2行は Evidence Gate で表示されない（`models.py:427` の対象外）。`disputed` を持つ1社は `source_confirmed` の由緒も持っている。
   - 出典は166行。
   - 推薦の候補になれるのは115社（87.8%）。
   - 集計時刻：2026-12-02 13:31:51 UTC（行数・社数）、2026-12-02 20:34:08 UTC（出典とのつながり・`disputed` の内訳）。
3. **ドライブの知識（682社・1,344件）は、そのままでは本番に入れられない。** 理由は3つ。
   - 確認状態の語彙が違う。ドライブは `verified`／`source_checked`、DB は `source_confirmed`／`reviewed`。対応の決まりが無い。
   - 出典がメモ欄のURLに留まっている。構造化された出典の行（Knowledge出典タブ）は40件の事実分しかない。
   - 神社の同定にずれがある。ドライブの `id` は本番の `Shrine.id` と一致しない（例：ドライブ129は平田神社、本番129は赤井神社）。ドライブの詳細682社のうち、リポジトリのBase Seed（本番ではない）と名前・住所が一致するのは17社だけ。本番との直接の照合はしていない。
4. **取り込み処理は「一社ずつ慎重に入れる」設計で、1,000社規模を流す仕組みはまだ無い。**
   - 知識の取り込みは、乾燥実行・検証専用モードと全体1トランザクションがあり、既存行を上書きしない。
   - ただし実行は1ファイルずつ手動で、本番の自動ブートストラップに含まれていない。
   - Base Seed の取り込みは、シードに値があると本番の値を上書きする。
   - 見どころには取り込みコマンドが無く、管理画面からの登録しか経路が見当たらない。
5. **DBの構造は目標規模に足りている可能性が高い。** 新しいモデルの必要性は本書では判定しない。不足しているのは、データの変換規則、同定の照合、取り込みの運用の3つである。
6. 空のテーブルは70のうち21。神社・知識系の空テーブルは8で、歴史テーマ・ご利益の根拠つき割り当て・その根拠のリンク・代表位置の根拠（3テーブル）・祭神マスターと神社の結びつき（2テーブル）である。祭神マスター（`temples_deity`）は、現行の祭神データ（`temples_shrinedeity`）とつながっていない。**空であることは投入の対象であることを意味しない。** 各テーブルの契約と保留状態は §3 A-3b に分けて記録した。
7. **Data Growth Track** を設計上の前提として扱う（2026-12-03 レビューで指定）。収集・同定・構造化・検証・登録・公開の6段階に分け、各段階の資産と関門を §9 に記録した。段階の進め方・順番は決めない。

---

## 2. Phase 0 — 基準

| 項目 | 内容 |
| --- | --- |
| 監査日時 | 2026-12-02 22:37 JST |
| 基準コミット | `6bb837757dde0ed0ebe9942ec19e38f921e1e730`（origin/develop） |
| 作業ブランチ | `audit/database-population-readiness`（新規） |
| 作業ツリー | 開始時クリーン |
| 進行中の別監査 | PR #3568（`audit/minimum-experience-data-contract`）は未マージ。本ブランチは develop から作り、PR #3568 の成果物には触れていない |
| CLAUDE.md | 確認済み。ルールの正本はドライブの目次 |
| ドライブの目次 | 「KAMI MUSUBI ルールの目次」（2026-12-02 更新）を読んだ。神社の追加は `docs/knowledge/shrine-expansion-gate-contract.md`、優先順位は `shrine-expansion-priority-policy.md`、見どころ・周辺スポットの登録は「DB登録候補判定ルール v1.3（正式）」、取り込みの上書き規則は `import_shrines_seed.py` が正本 |
| 承認済み事項 | Product Philosophy v2（MD-06 = SCOPED、MD-11 = HISTORICAL_ONLY、MD-12 = DUAL_MOTIVATION）を維持 |
| 本番の読み取り | Supabase `kami-musubi-db`（`uigvlbwnsthqqklzpfml`）に SELECT のみ。2026-12-02 13:31:02〜13:40 UTC |
| 個人データ | ユーザーの個別レコードは取得していない。行数だけを数えた |
| Render Shell | 使っていない |

---

## 3. Phase 1 — 本番DBの棚卸し

### Table A — Table Inventory

行数は 2026-12-02 13:31:02 UTC に全テーブルを `count(*)` で数えた値。「対応Model」は `backend/temples/models.py`（または `models_highlights.py`、`users/models.py`）のクラス。

#### A-1 神社と知識

| テーブル | 責務 | 対応Model・Migration | 行数 | 神社数 | 状態 |
| --- | --- | --- | --- | --- | --- |
| `temples_shrine` | 神社本体 | `Shrine` | 131 | 131 | 使用中 |
| `temples_shrineknowledgesource` | 祭神・由緒の出典 | `ShrineKnowledgeSource`（`models.py:449`） | 166 | — | 使用中。14行は祭神・由緒のどちらにもつながっていない（集合神・Source Fact 用の可能性。未確認） |
| `temples_shrinedeity` | 祭神 | `ShrineDeity`（`models.py:497`） | 301 | 110 | 使用中。全行 `source_confirmed`、全行が確認済みの出典につながる |
| `temples_shrinedeity_sources` | 祭神↔出典 | M2M | 312 | — | 使用中 |
| `temples_shrinehistory` | 由緒・歴史 | `ShrineHistory`（`models.py:749`） | 246 | 112 | 使用中。`source_confirmed` 244行（112社、全行が確認済みの出典つき）、`disputed` 2行（1社、表示の対象外） |
| `temples_shrinehistory_sources` | 由緒↔出典 | M2M | 259 | — | 使用中 |
| `temples_shrinedeitycollective` | 集合神 | `ShrineDeityCollective`（0116） | 6 | 6 | 使用中 |
| `temples_shrinedeitycollectivemembership` | 集合神の構成 | 0117 | 23 | — | 使用中 |
| `temples_collectiveruntimeactivation` | 集合神の表示の有効化 | 0119 | 6 | — | 使用中 |
| `temples_shrinesourcefact` | 出典の文言で言える事実 | `ShrineSourceFact`（0120） | 34 | 3 | 使用中（少量） |
| `temples_shrinefactsourcecitation` | 事実と出典の該当箇所 | 0121 | 2 | — | 使用中（少量） |
| `temples_shrine_feature_word_en` | 英語の特徴語 | `ShrineFeatureWordEn`（0122） | 288 | 38 | 使用中 |
| `temples_goriyakutag` | ご利益タグのマスター | `GoriyakuTag` | 39 | — | 使用中 |
| `temples_shrine_goriyaku_tags` | 神社↔ご利益タグ | M2M | 366 | 114 | 使用中 |
| `temples_shrinehighlight` | 見どころ | `ShrineHighlight`（0123） | 12 | 2 | 使用中。全行 published／source_confirmed |
| `temples_shrinehighlighttranslation` | 見どころの訳 | 0123・0124 | 12 | — | 使用中（ja のみ承認） |
| `temples_shrinehighlightsource` | 見どころの出典 | 0123 | 22 | — | 使用中 |
| `temples_shrinehighlighthistory` | 見どころ↔由緒 | 0123・0125 | 6 | — | 使用中 |
| `temples_shrinehighlightanswer` | 見どころの深掘りの答え | 0126 | 2 | — | 使用中（少量） |
| `temples_historythemeassignment` | 歴史テーマの割り当て | 0102 | 0 | 0 | 空 |
| `temples_shrinegoriyakuassignment` | ご利益の根拠つき割り当て | 0103 | 0 | 0 | 空 |
| `temples_evidencelink` | 割り当てと事実の根拠 | 0104 | 0 | — | 空 |
| `temples_shrine_canonical_anchor`（＋`_component`・`_evidence`） | 神社の代表位置の根拠 | 0115 | 0／0／0 | 0 | 空 |
| `temples_deity` | 祭神マスター（旧） | `Deity`（`models.py:1614`） | 0 | — | 空。`seed_deities` は本番で未実行と推定 |
| `temples_shrine_deities` | 神社↔祭神マスター（旧） | M2M | 0 | — | 空 |
| `temples_productiondatabootstraprun` | 本番の取り込み記録 | `ProductionDataBootstrapRun`（`models.py:98`） | 6 | — | 使用中 |
| `temples_shrinecandidate` | 地図からの神社候補 | `ShrineCandidate` | 3 | — | 使用中（`auto` 3） |
| `temples_shrinesubmission` | 利用者からの神社申請 | `ShrineSubmission` | 1 | — | 使用中（`approved` 1） |
| `place_ref`・`place_cache`・`places_seed`・`places_seed_state` | Google Places の参照・キャッシュ | — | 5／0／0／0 | — | `place_ref` のみ使用 |
| `temples_crawltile` | 地図の巡回 | — | 0 | — | 空 |

#### A-2 利用者・相談・課金・システム（行数のみ）

| 分類 | テーブルと行数 |
| --- | --- |
| 個人の記録 | `temples_favorite` 5、`temples_visit` 2、`temples_shrinereflection` 1、`temples_goshuin` 0、`temples_goshuinimage` 0 |
| 相談・計測 | `temples_conciergethread` 175、`temples_conciergemessage` 184、`temples_concierge_recommendation_log` 184、`temples_conciergeusage` 7、`temples_featureusage` 64、`temples_shrineinteractionlog` 40、`temples_actionevent` 0、`temples_weekly_presentation_snapshot` 5 |
| 課金 | `users_premiumpasspurchase` 3、`users_premiumsubscription` 0、`users_applestorekitreceipt` 0 |
| 認証・利用者 | `auth_user` 18、`users_userprofile` 18、トークン関連 3／68、`auth_group` 系 0 |
| Django・PostGIS | `django_migrations` 180、`django_content_type` 63、`auth_permission` 252、`django_admin_log` 108、`django_session` 6、`spatial_ref_sys` 8,500 |

合計70テーブル。

### A-3 直近に追加された知識系の7テーブル（Data Growth Track の監査対象）

2026-12-03 のレビューで、監査対象は課金系を含む直近7テーブルではなく、知識系の7テーブルと指定された。本番の `django_migrations` の適用時刻（新しい順）で、知識系のテーブルを作った Migration から7つを選んだ。行数は 2026-12-02 13:31:02 UTC の値。

| テーブル | Migration（適用 UTC） | 行数 | 神社数 | 利用状況 | 有効な契約 | 保留状態 |
| --- | --- | --- | --- | --- | --- | --- |
| `temples_shrinehighlightanswer` | 0126（11-22） | 2 | — | 見どころ単位の深掘りの答え。`services/highlight_pick.py` が読む | `docs/audit/highlight-answer-model.md`（実装記録） | 推薦・画面への接続は後続PRと記録。現在の接続範囲は本書では未確認 |
| `temples_shrinehighlight` | 0123（11-21） | 12 | 2 | 全行 published／source_confirmed。Web の詳細に表示 | 公開5条件（`services/highlight_publication.py`、`docs/audit/highlights-publication-gate.md`）、DB登録候補判定ルール v1.3（ドライブ） | Mobile は表示未実装（Mobile 開発保留） |
| `temples_shrinehighlightsource` | 0123（11-21） | 22 | — | 見どころの出典。公開条件の一つ | 同上 | — |
| `temples_shrinehighlighttranslation` | 0123・0124（11-21） | 12 | — | ja のみ承認。en は0件 | 同上（言語ごとの承認が必要） | 英語の見どころは訳の作成待ち |
| `temples_shrinehighlighthistory` | 0123・0125（11-21〜22） | 6 | — | 見どころと由緒のつながり。同一神社の制約あり | `docs/audit/highlights-db-integrity.md` | — |
| `temples_shrine_feature_word_en` | 0122（11-12） | 288 | 38 | 英語の詳細と英語の相談の並べ替えに使用 | 正本はドライブ「英語版の特徴語と10社の当てはめ表」、写しは `domain/feature_words_en.py` とシード | 国内版での再利用は G-25・MD-02 として PENDING |
| `temples_shrinefactsourcecitation` | 0121（10-16） | 2 | — | 祭神・由緒と出典の該当箇所。`import_shrine_knowledge` が作る | `docs/knowledge/fact-source-citation-contract.md` | 本番は2行のみ |

参考として、知識系と課金系を合わせた時刻順の7つは、上の見どころ5テーブルと `users_applestorekitreceipt`（users 0014）・`users_premiumsubscription`（users 0012）だった。課金系は本書の対象外とする。

### A-3b その他の既存知識テーブル

利用状況・有効な契約・保留状態を分けて記録する。空のテーブルは、契約がある場合も投入の対象とは扱わない（投入するかどうかは別の判断）。

| テーブル | 行数 | 利用状況 | 有効な契約 | 保留状態 |
| --- | --- | --- | --- | --- |
| `temples_shrine` | 131 | 全機能が使用 | `docs/knowledge/shrine-profile-spec.md`、`shrine-expansion-gate-contract.md` | — |
| `temples_shrineknowledgesource` と M2M | 166 | 祭神・由緒の公開判定に使用 | `docs/knowledge/shrine-knowledge-contract.md`（Active） | 14行は祭神・由緒につながらない（§13） |
| `temples_shrinedeity` と M2M | 301 | 詳細・推薦の候補条件に使用 | 同上、`docs/knowledge/recommendation-eligibility-contract.md` | — |
| `temples_shrinehistory` と M2M | 246 | 同上 | 同上 | `disputed` 2行は表示されない |
| `temples_shrinedeitycollective`・`membership`・`collectiveruntimeactivation` | 6／23／6 | 集合神の詳細表示 | `docs/audit/collective-deity-knowledge-seed-v1-1-contract.md` ほか | 6社に限定 |
| `temples_shrinesourcefact` と M2M | 34 | 3社 | `docs/audit/shrine-expansion-wave0-db04-pr-d-source-facts.md` | 少量 |
| `temples_goriyakutag`・`temples_shrine_goriyaku_tags` | 39／366 | 推薦・表示に使用 | 正本はコード（`domain/goriyaku_concepts_v1.py`）。出典の決まりはドライブ「神社に付けている語の一覧」 | 公式サイトが無い神社の扱いは未決（目次） |
| `temples_historythemeassignment` | 0 | `services/evidence_foundation.py` が扱う。API・推薦からの参照は見当たらない | `docs/knowledge/evidence-foundation-shared-contract.md`（Active） | 空。投入の判断は無い |
| `temples_shrinegoriyakuassignment` | 0 | 同上 | 同上 | 空。投入の判断は無い |
| `temples_evidencelink` | 0 | 同上 | 同上 | 空。投入の判断は無い |
| `temples_shrine_canonical_anchor`（＋`_component`・`_evidence`） | 0／0／0 | `domain/canonical_anchor.py` のみ | `docs/audit/canonical-anchor-schema-foundation-implementation-record.md`（IMPLEMENTED, schema only）、`docs/knowledge/canonical-anchor-adjudication-procedure.md`（ACTIVE） | 空。代表位置の判定は Position Pilot が母艦レビュー待ち |
| `temples_deity`・`temples_shrine_deities` | 0／0 | 管理画面への登録（`admin.py:489`）のみ。実行時の参照は見当たらない | 見当たらない | 空。現行の祭神データとは別 |

### A-4 神社本体の項目の充足（2026-12-02 13:31 UTC）

| 項目 | 値あり | 131社中 | 備考 |
| --- | --- | --- | --- |
| `name_jp`・`address`・座標・`location` | 131 | 100% | 必須に近い項目は揃っている |
| `name_romaji` | 0 | 0% | 英語の詳細はこの項目を読む（`buildEnShrineDetailModel.ts`） |
| `history_theme` | 0 | 0% | 必須項目（NOT NULL）だが全行が空文字 |
| `goriyaku`（文字） | 114 | 87.0% | |
| `astro_elements` | 80 | 61.1% | |
| `visit_style_tags` | 101 | 77.1% | |
| `place_ref_id` | 1 | 0.8% | |
| `sajin`・`description`・`element`・`kyusei` | 0 | 0% | 祭神・由緒は別テーブル（`temples_shrinedeity`・`temples_shrinehistory`）に入っている |

### A-5 制約

| 対象 | DB上の一意制約 | 根拠 |
| --- | --- | --- |
| `temples_shrine` | `place_ref_id` だけ。`(name_jp, address)` の一意制約は無い | `pg_constraint`（13:36 UTC） |
| `temples_shrine_feature_word_en` | `(shrine_id, word_id, source_url, evidence_quote)` | 同上 |
| `temples_shrinehighlight`・`temples_shrinesourcefact` | `stable_key` | 同上 |
| `temples_shrinedeity`・`temples_shrinehistory` | 内容での一意制約なし（取り込み処理側で `shrine+display_name`、`shrine+history_type+title` を照合） | 同上、`docs/audit/knowledge-production-import-foundation.md:186-188` |

神社の重複は、DBではなく取り込み処理の照合だけで防いでいる。

---

## 4. Phase 2 — データ資産の棚卸し

### Table C — Source Inventory

段階の意味：収集済み＝名前と住所がある／確認済み＝出典つきで事実を確認／登録可能＝取り込みの形式と関門を満たす／本番登録済み＝本番DBにある／公開可能＝公開の判定を通る。

件数の出どころを混同しないため、各行の「件数」はその資産自身の件数である。「本番登録済み」の列は、本番DBと照合した結果だけを書き、Seed との照合結果は「登録可能」または注記に書く。

| 資産 | 置き場 | 件数 | 収集済み | 確認済み | 登録可能 | 本番登録済み | 公開可能 | 根拠 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 神社のDB「シート1」 | ドライブ `1v6bLXuM…` | 1,362社（id 1〜1362） | 1,362 | 公式出典URLあり624、座標あり1,072 | 未判定（Base Seed 133社のうち名前・住所が一致するのは115社） | 本番と直接は照合していない | — | 2026-12-02 13:3x UTC 読み取り |
| 神社のDB「都道府県別件数」 | 同上 | 登録1,335、目標1,500、残り200 | — | — | — | — | — | シート1の1,362と食い違う。県ごとの目標超過分を数えない計算の可能性（未確認） |
| 神社のDB「神社詳細」（祭神・由緒） | 同上 | 1,344件・682社（祭神673社・由緒671社・両方662社） | 682 | `verified` 1,274、`source_checked` 70。全件メモ欄に出典URL | 語彙と出典の形式が DB と違う（§6.1）。Base Seed と名前・住所が一致する神社は17社 | 本番と直接は照合していない | — | 同上 |
| 神社のDB「Knowledge出典」 | 同上 | 49行・40事実 | — | `source_confirmed` | 形式は DB に近い | 未照合 | — | 同上 |
| 神社のDB「1000社品質監査_20261117」 | 同上 | 1,000社時点：座標728、祭神・由緒662 | — | — | 「推薦Readiness 未判定」 | — | — | 同上 |
| Base Seed | `backend/temples/data/shrines_seed_clean.json` | 133社 | 133 | — | 133 | 131（削除済み2社を除く） | — | `import_shrines_seed.py`、`removed_shrines.py:11-16` |
| Knowledge Seed | `backend/temples/data/knowledge_seeds/*.json` | 27ファイル・115社（重複除く） | 115 | 115 | 115 | 本番の推薦候補も115社で同数。同じ神社の集合かは照合していない（§13） | 本番の推薦候補は115社 | 本番集計 12:25:59 UTC（前回監査） |
| 特徴語 Seed | `backend/temples/data/feature_words_en/shrine_feature_words_en_seed.json` | 38社 | 38 | 38 | 38 | 38社・288行 | 英語詳細で公開 | 本番の取り込み記録 `2026-11-29-v1` |
| 英語の特徴語の当てはめ表 | ドライブ `1z704jFs…` | 正本（Seedの元） | — | — | — | — | — | 目次 |
| 見どころ下書き・判定 | ドライブ（明治神宮・乃木神社・花園神社） | 3社分 | 3 | 判定シートあり | — | 2社（12件） | 2社 | 本番集計 |
| 拡張 Candidate Master | `backend/temples/data/shrine_expansion_candidate_master.json`（v1.4） | 69候補 | 69 | ファイル上の状態：`CORE_READY` 21、`IMPORTED` 9 | ファイル上の状態：`BUILD_READY` 17 | wave0 の44件は本番と名前で照合：CORE_READY 12・IMPORTED 5 が本番にあり、BUILD_READY 17・HOLD 9・REVIEW 1 は本番に無い。nsrc の25件（CORE_READY 9・IMPORTED 4 を含む）は本番と照合していない（同名の別神社があるため名前だけでは判定できない） | — | 本番照合 2026-12-02 13:38 UTC |
| Nationwide 同定マニフェスト | `shrine_expansion_nationwide_identity_manifest.json` | 8 handoff | — | G1 同定のみ | — | — | — | ファイル内の説明（本番の存在・G2合格を意味しない） |
| 東京10地域の選定 | ドライブ `10Vq_86c…` | Batch1 24社 | 24 | G4 未達 | G1 未確認（23社）・G2 未達（大半） | 0（全社「未登録」） | — | 「Gate到達状況（2026-11-30）」 |
| Position Evidence Pilot | ドライブ `1TFEMTQJ…` | 7社 | 7 | 座標の出典を追跡済み（PASS候補6・条件付き1） | 全社 `HOLD_POSITION_REVIEW`（母艦レビュー待ち） | 0 | — | 「7社の座標」タブ |
| Position Gate 採用済み | `backend/temples/migrations/0109`〜`0113` | 5社（出雲・伏見稲荷・春日・熱田・宇佐） | — | — | — | 座標を採用済み | — | Migration 名 |
| 周辺歴史スポット | ドライブ「PR-0 報告」、`docs/product/shrine-nearby-spot-spec.md` | — | — | — | モデル未実装 | 0 | — | 前回監査 |
| 歴史fact53候補 | ドライブ `1qqkExVR…` | 53候補 | 53 | 人間承認チェック | 未照合 | 未照合 | — | 本書では中身を開いていない |

---

## 5. Phase 3 — 1,500社に対する不足

### Table B — Shrine Coverage（本番、2026-12-02）

| 知識 | 行数 | 神社数 | 131社比 | 1,500社比 | 取得時刻（UTC） |
| --- | --- | --- | --- | --- | --- |
| 神社本体 | 131 | 131 | 100% | 8.7% | 13:31:02 |
| 座標 | — | 131 | 100% | 8.7% | 13:31:51 |
| 祭神（全行） | 301 | 110 | 84.0% | 7.3% | 13:31:51 |
| 由緒（全行） | 246 | 112 | 85.5% | 7.5% | 13:31:51 |
| 由緒のうち `source_confirmed` | 244 | 112 | 85.5% | 7.5% | 20:34:08 |
| 由緒のうち `disputed`（表示されない） | 2 | 1 | 0.8% | 0.1% | 20:34:08 |
| 出典 | 166 | — | — | — | 13:31:02 |
| 確認済みの祭神か由緒（推薦の候補） | — | 115 | 87.8% | 7.7% | 12:25:59 |
| ご利益タグ | 366 | 114 | 87.0% | 7.6% | 13:31:51 |
| 英語の特徴語 | 288 | 38 | 29.0% | 2.5% | 12:27:12 |
| 見どころ（公開） | 12 | 2 | 1.5% | 0.1% | 13:31:51 |
| 集合神 | 6 | 6 | 4.6% | 0.4% | 13:31:51 |
| Source Fact | 34 | 3 | 2.3% | 0.2% | 13:31:51 |
| 歴史テーマ・ご利益の根拠つき割り当て・代表位置の根拠 | 0 | 0 | 0% | 0% | 13:31:02 |
| 周辺歴史スポット | — | — | — | — | テーブル無し |

### Table D — Data Gap

すべての神社に、すべてのテーブルのデータが要るとは仮定しない。「要否」は既存のルールから読める範囲で書いた。

| データ | 本番 | ドライブ（収集） | 1,500社までの差（本番基準） | 全社に要るか | 根拠 |
| --- | --- | --- | --- | --- | --- |
| 神社本体 | 131 | 1,362 | 1,369 | 要る（定義上） | — |
| 座標 | 131 | 1,072 | 1,369 | 推薦・地図に出すなら要る。代表位置の根拠（Position Gate）は G2 で必要 | `shrine-expansion-gate-contract.md` §5 |
| 祭神または由緒（確認済み） | 115 | 682社分（変換前） | 1,385 | 推薦の候補にするなら1件以上要る。カタログだけの扱いでは不要 | 推薦の候補条件、ゲート契約 §2（Catalog-only Track） |
| 出典 | 166行 | 1,344件の事実すべてにURL（メモ欄） | 構造化が必要 | 祭神・由緒を公開するなら要る | Evidence Gate |
| ご利益タグ | 114社 | 未照合 | — | 取り込み時、空ならエラー（目次） | 目次「神社データの取り込み」 |
| 英語の特徴語 | 38社 | 当てはめ表 | — | 英語版の並べ替えに使う。全社には要らない | インバウンド v1.1 |
| 見どころ | 2社 | 下書き3社 | — | 任意 | 公開5条件 |
| 周辺歴史スポット | 0 | — | — | 任意（実装と投入は別承認） | v1.3 第9章 |
| `name_romaji` | 0社 | シート1に列なし | 131＋ | 英語版で名前を出すなら要る | 英語詳細のデータの取り方 |

---

## 6. Phase 4 — 取り込み処理の準備状況

### Table E — Import Readiness

| 観点 | `import_shrines_seed` | `import_shrine_knowledge` | `import_feature_words_en` | 見どころ | `bootstrap_production_data` |
| --- | --- | --- | --- | --- | --- |
| 対象 | 神社本体・ご利益タグ | 出典・祭神・由緒・集合神・Source Fact・出典の該当箇所 | 英語の特徴語 | 見どころ一式 | 上の一部を順に実行 |
| Seed Schema | 配列（`name_jp`・`address`・座標・`goriyaku`・`astro_elements` ほか） | `schema_version`・`sources`・`shrines[].shrine_ref`（1.1〜1.3） | `vocabulary_version`・`shrines[].shrine_ref`・`features` | なし | 手順の定義（`bootstrap_production_data.py:23-50`） |
| 神社の同定 | `name_jp`＋`address` の完全一致（`import_shrines_seed.py:376-379`） | `resolve_shrine`：名前＋住所の完全一致。正規化なし。同名で別住所は受け付けない（`services/knowledge_seed.py:135-185`） | 同じ `resolve_shrine` | — | — |
| 重複防止 | 同じ名前＋住所があれば更新。DBの一意制約なし | 既存の事実は `SKIP_EXISTS`、出典は再利用。食い違いは停止 | 神社ごとに全削除して作り直す | `stable_key` 一意 | 同じ手順・版は再実行しない |
| FKの解決 | ご利益タグ名 → `GoriyakuTag` | 神社 → 出典 → 祭神・由緒 → M2M → 集合神 → Source Fact → 出典の該当箇所 | 神社 | 管理画面で手入力 | — |
| 登録順序 | 1番目 | 神社の後 | 神社の後 | 祭神・由緒（見どころ↔由緒のリンク）の後 | 本体 → ご利益タグ → 特徴語 |
| トランザクション | 全体で1つ（`:328`） | 全体で1つ。エラー1件で全体を中止（`:785`） | **神社ごと**。失敗した神社は飛ばし、他は入る（`:102-104`） | — | 手順ごとに記録を排他更新（`:123`） |
| 再実行 | 冪等。値の差分だけ更新 | 冪等（新規作成なし） | 冪等（同じ内容で置き換え） | — | 成功済みの版は飛ばす |
| Dry-run | `--dry-run` あり | `--validate-only`・`--dry-run` あり | `--dry-run` あり | なし | なし |
| Rollback | コマンドなし（トランザクション内の失敗は戻る） | コマンドなし（作成のみ。戻すには手で削除） | コマンドなし | — | なし |
| 上書きリスク | **シードに値がある項目は本番を上書きする**（空なら残す、`:432-450`）。ご利益タグはシードに合わせて外す | 上書きしない（既存の事実の修正は管理画面） | 神社単位で完全置き換え | 管理画面の直接編集 | 含む手順に従う |
| 本番での実行経路 | ブートストラップ | 手動（例：2026-08-10 batch_1_7、`docs/audit/knowledge-production-import-final-execution-gate.md:505-520`）。ブートストラップに含まれない | ブートストラップ | 管理画面（`admin_highlights.py`）と推定。実際の投入経路は未確認 | Render のデプロイ時と推定（未確認） |
| 推薦への影響 | 新しい神社は知識が無ければ推薦の候補にならない（fail closed）。ただし検索・地図・近くの神社には出る | 推薦候補が増える。英語版の並べ替えにも効く | 英語版の並べ替えのみ | 詳細の表示のみ | — |
| Compass への影響 | 方位だけの候補は、座標と住所がある全神社から選ぶ（`compass_direction_only_core.py:181-186`）。知識の有無を見ない | Compass の推薦は相談と同じ候補条件を使う（`compass_recommendation_orchestrator.py:117-177`） | — | — | — |
| 公開情報への影響 | 神社名・住所が公開APIに出る | Evidence Gate を通ったものだけ表示 | 英語詳細に表示 | 公開5条件 | — |

### 6.1 ドライブ → 本番の変換で足りないもの

| 項目 | ドライブ | DB・Seed | 不足 |
| --- | --- | --- | --- |
| 神社ID | シートの `id`（1〜1362） | `Shrine.id`（1〜138、欠番あり） | 対応表なし。id 1〜20 前後は一致するが、例として 129 は別の神社 |
| 確認状態 | `verified`／`source_checked` | `source_confirmed`／`reviewed`／`unverified` ほか | 対応の決まりなし |
| 確実さ | `high`／`medium` | `low`／`medium`／`high` | そのまま使える可能性 |
| 出典 | メモ欄のURL（全件）、Knowledge出典タブ（40事実） | `ShrineKnowledgeSource` 行＋M2M | URLから出典行を作る規則・`source_type` の判定 |
| 神社の住所表記 | シート1 | Base Seed | Base Seed 133社のうちシート1と名前・住所が完全一致するのは115社 |
| 入力・検証の状態 | `input_status` 全件 `added`、`validation_result` 全件空 | — | 検証の記録が無い |

---

## 7. Table F — Dependency Map

```text
PlaceRef ─┐
          ▼
GoriyakuTag ◄─M2M─ Shrine ◄─────────────── Favorite / Visit / ShrineReflection / Goshuin / ShrineInteractionLog（利用者側）
                     │
     ┌───────────────┼──────────────────┬───────────────────┬────────────────────┐
     ▼               ▼                  ▼                   ▼                    ▼
ShrineDeity     ShrineHistory     ShrineDeityCollective  ShrineFeatureWordEn  ShrineHighlight
  │  ▲M2M         │  ▲M2M           │   └─ Membership                          ├─ Translation（言語ごと）
  │  └─────┬──────┘  │              │                                         ├─ Source
  │        ▼         │              ▼                                         ├─ History ──► ShrineHistory
  │  ShrineKnowledgeSource ◄────────┘（M2M）                                   └─ Answer
  │        ▲
  └── ShrineFactSourceCitation（Fact＋Source＋該当箇所）
ShrineSourceFact ◄─M2M─ ShrineKnowledgeSource
HistoryThemeAssignment / ShrineGoriyakuAssignment ◄── EvidenceLink（いずれも0行）
ShrineCanonicalAnchor（＋Component・Evidence、0行）── Shrine
```

取り込みの順序は、神社本体 → ご利益タグ → 出典 → 祭神・由緒 → 集合神 → Source Fact → 出典の該当箇所 → 英語の特徴語 → 見どころ。見どころと由緒のリンクは、由緒が先に入っていることが前提になる（0125 の同一神社制約）。

---

## 8. Table G — Risk Register

| ID | リスク | 起きること | 根拠 | 状態 |
| --- | --- | --- | --- | --- |
| R-01 | ドライブの id と本番の `Shrine.id` が違う | id で照合すると別の神社に知識が付く | ドライブ129＝平田神社、本番129＝赤井神社 | 確認済み |
| R-02 | 神社の `(name_jp, address)` にDBの一意制約が無い | 住所の表記ゆれで同じ神社が2行できる（過去に 0091・0100 で同種の修復） | `pg_constraint`、Migration 0100 | 確認済み |
| R-03 | 同名で別の神社が多い | 名前だけの照合で誤って結びつく（新潟の赤城社・赤城神社） | Candidate Master の `SAME_NAME_DIFFERENT_SHRINE` 13件 | 確認済み |
| R-04 | 確認状態の語彙が違う | 変換規則なしに入れると Evidence Gate の判定が意図と変わる | §6.1 | 確認済み |
| R-05 | Base Seed の取り込みが本番の値を上書きする | 古いシードで座標・住所・ご利益タグが戻る | `import_shrines_seed.py:432-450` | 確認済み |
| R-06 | 特徴語の取り込みが神社ごとのトランザクション | 一部の神社だけ入った状態で止まる | `import_feature_words_en.py:102-104` | 確認済み |
| R-07 | 取り込みに Rollback コマンドが無い | 誤投入の取り消しが手作業になる | 各コマンド | 確認済み |
| R-08 | 知識の取り込みが手動で1ファイルずつ | 1,000社規模では作業量と実行記録の管理が重くなる | 実行記録の文書、ブートストラップの手順一覧 | 確認済み |
| R-09 | 新しい神社は知識が無くても検索・地図・Compass の方位候補に出る | 説明の無い神社が画面に並ぶ | `compass_direction_only_core.py:181-186` | 静的確認（画面は未確認） |
| R-10 | `name_romaji` が全社空 | 英語版の神社名の表示が欠ける可能性 | A-4 | 静的確認（画面は未確認） |
| R-11 | 見どころの取り込み経路がコードに無い | 管理画面での手入力は件数が増えると誤りが入りやすい | `admin_highlights.py` | 推定 |
| R-12 | ドライブの集計タブ（1,335）とシート1（1,362）が一致しない | 進捗の数字が文書ごとに違う | 「都道府県別件数」 | 確認済み |
| R-13 | ドライブの詳細の検証列が空 | 取り込み前の検証が済んでいるか分からない | `validation_result` 全件空 | 確認済み |

---

## 9. Data Growth Track（設計上の前提）

2026-12-03 のレビューで、既存機能の価値を引き出すためのデータ構築を、独立した開発軸（Data Growth Track）として扱うことが設計上の前提とされた。本書ではその前提に沿って、データ構築を6つの段階に分けて現状を記録する。段階の進め方・順番・担当・時期は決めない。

| 段階 | 定義 | 現在の資産（出どころを区別） | 既存の関門・契約 | 次の段階に進むための既存の条件 | 未決 |
| --- | --- | --- | --- | --- | --- |
| 1. 収集 | 神社の名前・住所・候補を集める | ドライブ：シート1 1,362社。Seed：Candidate Master 69候補。本番：`temples_shrinecandidate` 3、`temples_shrinesubmission` 1 | G0 Discovery（`shrine-expansion-gate-contract.md` §3）、Candidate Master 契約（`docs/knowledge/shrine-expansion-candidate-master-contract.md`） | 候補として登録されていること | 集計タブとシート1の件数差（R-12） |
| 2. 同定 | 実在の神社1社と、各資産の行を1対1で結ぶ | ドライブ：シートの `id`。Seed：名前＋住所。本番：`Shrine.id`（DBの一意制約なし） | G1 Identity（ゲート契約 §4）、`resolve_shrine`（完全一致） | G1 の合格 | 同定の正本（MD-16） |
| 3. 構造化 | 事実・出典・座標を DB の形式に合わせる | ドライブ：神社詳細1,344件（メモ欄のURL）、Knowledge出典40事実。Seed：Knowledge Seed 27ファイル | Knowledge Seed の形式 1.1〜1.3、`shrine-knowledge-contract.md`、`fact-source-citation-contract.md` | 取り込みの形式に合うこと | 確認状態の対応規則（MD-18）、出典URLから出典行を作る規則 |
| 4. 検証 | 出典・座標・モデル適合を確かめる | ドライブ：検証列は全件空。東京10地域の Gate 表、Position Pilot 7社（全社 HOLD） | G2 Position（ゲート契約 §5）、G3 Model Fit（ゲート契約 §6）、G4 Fact＋Evidence、`--validate-only`・`--dry-run` | 各 Gate の合格、乾燥実行の成功 | 既存のゲート契約で量に足りるか |
| 5. 登録 | 本番DBに入れる | 本番：131社、確認済み知識115社、取り込み記録6件 | 各取り込みコマンド（本書 §6）、`ProductionDataBootstrapRun`、本番投入の承認 | 母艦の承認、実行記録 | 取り込みの自動化（MD-19）、取り消し手順（R-07） |
| 6. 公開 | 利用者に見せる | 本番：Evidence Gate を通る祭神・由緒、公開見どころ2社、英語の特徴語38社 | Evidence Gate、見どころの公開5条件、推薦の候補条件 | 各公開判定の合格 | 1,500社の数え方（MD-17）、知識の無い神社の扱い（R-09、MD-14） |

この分け方は、既存のゲート契約（G0〜G5）と取り込み処理を段階ごとに並べ直したもので、新しい関門や新しいモデルを足すものではない。空のテーブル（A-3b）は、どの段階の投入対象にも自動では含めない。

---

## 10. Table H — 1,500社へのデータ構築計画候補

並べ順は依存関係の順で、優先順位ではない。採否・範囲・時期は決めない。

| 候補 | 段階（§9） | 内容 | 既存資産 | 前提となる判断 | 主なリスク |
| --- | --- | --- | --- | --- | --- |
| H-1 同定の照合 | 2 | ドライブ1,362社・Base Seed・本番131社の対応表を作る（名前＋住所、正規化の規則つき） | `resolve_shrine`、Nationwide 同定マニフェスト、`docs/audit/position-audit-v2/japanese-address-structured-normalization-contract.md` | 正本をどれにするか（MD-16） | R-01・R-02・R-03 |
| H-2 「1,500社」の定義 | 6 | 「本番登録」「推薦の候補」「公開できる詳細」のどれを1,500社と数えるか | ゲート契約の Recommendation Track／Catalog-only Track | MD-17 | 数字の取り違え |
| H-3 知識の変換規則 | 3 | 確認状態の語彙、出典URL → 出典行、`source_type` の判定、`history_type` の割り当て | Knowledge出典タブ（40事実の実例）、Knowledge Seed の形式 1.1〜1.3 | MD-18 | R-04・R-13 |
| H-4 関門の一括処理 | 4 | G1（同定）→ G2（座標の根拠）→ G3（モデル適合）→ G4（事実と出典）をバッチで通す | `shrine-expansion-gate-contract.md`、東京10地域の Gate 表、Position Pilot | 既存のゲート契約で足りるか | 作業量 |
| H-5 Seed の生成と乾燥実行 | 3・4 | 変換済みデータから Base Seed・Knowledge Seed を作り、`--dry-run`・`--validate-only` で検証 | 既存コマンドの乾燥実行 | — | R-05 |
| H-6 本番投入の運用 | 5 | 実行記録・取り消し手順・バッチの大きさ | `ProductionDataBootstrapRun`、既存の実行記録の文書 | 知識の取り込みをブートストラップに入れるか（MD-19） | R-06・R-07・R-08 |
| H-7 画面への影響の確認 | 6 | 知識の無い神社の扱い（検索・地図・Compass） | Catalog-only Track の定義 | MD-17 と同じ | R-09 |
| H-8 付随データ | 3〜6 | `name_romaji`、ご利益タグの出典、英語の特徴語、見どころ | 既存の各ルール | MD-09・MD-14 | R-10・R-11 |

---

## 11. Table I — Mother Ship Decision Register

| MD | 確認した事実 | 選択肢 | 依存 | トレードオフ | Status |
| --- | --- | --- | --- | --- | --- |
| MD-09 文化データ整備計画（既存） | 本番の知識は115社、ドライブに682社分 | — | H-3・H-4 | — | PENDING |
| MD-14 文化データの公開判定（既存） | 知識の無い神社も検索・地図に出る | — | H-7 | — | PENDING |
| MD-16（追加提案）神社の同定の正本 | ドライブの id は本番 id と違う。DBに一意制約なし | ドライブを正本にする／Candidate Master を正本にする／本番の `Shrine.id` を正本にして対応表を持つ | H-1 | 二重管理か、移行の手間か | PENDING |
| MD-17（追加提案）1,500社の数え方 | 本番131、推薦候補115、ドライブ1,362 | 本番登録数／推薦候補数／公開できる詳細を持つ数 | H-2・H-7 | 早く達成できる数え方ほど、説明の薄い神社が増える | PENDING |
| MD-18（追加提案）確認状態の対応規則 | ドライブ `verified`／`source_checked`、DB `source_confirmed`／`reviewed` | 1対1で対応させる／取り込み時に再確認する | H-3 | 再確認は確実だが作業量が大きい | PENDING |
| MD-19（追加提案）知識の取り込みを自動化するか | 現在は手動で1ファイルずつ。ブートストラップは本体と特徴語だけ | 手動のまま／ブートストラップに入れる／別の投入手順を作る | H-6 | 自動化は速いが誤投入の影響が広い | PENDING |

MD-16〜MD-19 は 2026-12-03 のレビューで引き続き PENDING とされた。本書は選択肢を並べるだけで、採用案を推測して決めない。MD-15（英語版の提供範囲）と、その他の既存MDは本書では扱わない（PENDING のまま）。

---

## 12. 検証結果

| 手順 | 結果 |
| --- | --- |
| 変更ファイル | 本書1ファイルのみ |
| 本番DB | SELECT のみ（行数・集計・制約・Migration 記録・神社名と住所の照合）。2026-12-03 の修正で、出典とのつながりと `disputed` の内訳を追加で集計（2026-12-02 20:34:08 UTC） |
| 修正（2026-12-03） | レビューに沿って、第1章と Table A の確認状態の記述をそろえ、由緒の `source_confirmed`／`disputed` を分け、知識系7テーブルとその他の知識テーブルを分けて記録し、Data Growth Track の6段階を追加し、節番号と内部参照を直した。Seed・本番・ドライブの件数を列ごとに分けた |
| 取り込み・Migration の実行 | なし |
| アプリコード・Model・API・UI・推薦・Compass・公開判定 | 変更なし |
| ドライブ | 読み取りのみ |
| markdownlint-cli 0.47.0（`.markdownlint.json`） | エラー0件 |

## 13. 未検証事項

| 項目 | 状態 |
| --- | --- |
| 「直近に追加された7テーブル」の意図した範囲 | 2026-12-03 のレビューで知識系7テーブルと指定された（§3 A-3）。課金系を含む時刻順の7つは参考として残した |
| Knowledge Seed の115社と本番の推薦候補115社が同じ神社の集合か | 件数は一致。神社ごとの照合はしていない |
| Candidate Master の nsrc 25件と本番の対応 | 同名の別神社があるため、名前だけの照合はしていない |
| 見どころの深掘りの答え（`temples_shrinehighlightanswer`）の推薦・画面への接続範囲 | 実装記録は「後続PR」。現在の接続は未確認 |
| 出典14行が祭神・由緒につながらない理由 | 集合神・Source Fact 用と推定、未確認 |
| 見どころの実際の投入経路 | 管理画面と推定 |
| ブートストラップの実行のきっかけ（デプロイ時か） | 未確認 |
| 「都道府県別件数」の1,335と「残り200」の計算方法 | 未確認 |
| 歴史fact53候補の中身 | 開いていない |
| ドライブのシート1と神社詳細の内容の正しさ | 本書は件数と形式だけを見た |
| 知識の無い神社が画面にどう出るか | 画面は確認していない |

## 14. STOP

本書の作成と、監査文書だけのPRの作成で停止する。データ投入、取り込みの実行、Migration、新しいモデル、優先順位の決定は行わない。
