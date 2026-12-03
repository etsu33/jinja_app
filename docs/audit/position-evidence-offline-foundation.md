# Position Evidence Offline Foundation — Phase 1A 実装記録

- 区分：監査記録（時点の記録。正本ではない）
- 実施日：2026-12-03（JST）
- 承認：母艦判断 2026-12-03（`IMPLEMENTATION_STRATEGY = STAGED_IMPLEMENTATION`、`SCOPE = PHASE_1A_OFFLINE_IMPLEMENTATION_ONLY`、`FIXTURE_LIMIT = 1000000 bytes per file / 100 files per run`）
- 設計の参照：`GSI_position_acquisition_foundation_r3.md`、`J_codex_offline_foundation_instructions_r3.md`（r3。F-05 により r2 は参照しない）、合成テストの表（r2 の `G_synthetic_test_matrix.csv` と r3 の `3_synthetic_test_matrix_additions.csv`）
- Baseline：origin/develop `924cad475bbb07e0c0a751aa1d38a8d280b6aa1b`（作業前に `git fetch` で最新を確認。Working Tree の変更なし）
- ブランチ：`feature/position-evidence-offline-1a`（develop 向け。マージしない）
- 作業環境：クラウドの作業環境（Linux、Python 3.13.18、リポジトリの外に作った仮想環境に `requirements-dev.txt` を入れた）。Mac の stash には触れていない。この環境の stash は0件

## 1. 要約

合成データだけで動く、外部通信・DB・GIS を使わない処理の中核（GeoJSON の解析、神社の地物の抽出、照合、G2 の個別評価に出す材料の記録）と、その合成テストを追加した。Phase 1A のテスト36件（ID）を含む92件が、GIS を無効にした実行で全件通った。既存のファイルは変更していない。

## 2. Implemented（実装したもの）

| モジュール | 実装した内容 |
| --- | --- |
| `backend/temples/position_evidence/__init__.py` | パッケージの説明だけ |
| `backend/temples/position_evidence/adapters.py` | `RawFeature`、`FieldProfile`、`SourceAdapter`、`GeoJsonAnnoAdapter`、`ProfileNotVerified`、`require_verified`、`SYNTHETIC_TEST_PROFILE`（属性名はすべて `syn_`）、`GSI_ANNO_PROFILE_UNVERIFIED`（中身は空。使うと `ProfileNotVerified`）、`ParseResult`（`OK`・`PARSE_ERROR`・`SCHEMA_ERROR`） |
| `backend/temples/position_evidence/extraction.py` | `PointSemantics`（`FEATURE_LOCATION`・`TEXT_ANCHOR`・`UNDETERMINED`）、`ShrineFeature`、`RejectedFeature`、`ExtractionResult`、`check_coordinate`、`extract_shrine_features`、`feature_sort_key` |
| `backend/temples/position_evidence/matching.py` | `SearchStatus`（`COMPLETE`・`COMPLETE_WITH_404`・`INCOMPLETE`）、`MatchLabel`（`EXACT`・`CANDIDATE`・`AMBIGUOUS`・`NONE`・`NO_FEATURE`・`SEARCH_INCOMPLETE`）、`MatchTarget`、`MatchResult`、`match_target`（`search_status` と `search_scope` は既定値なしのキーワード引数）、`normalize_name` |
| `backend/temples/position_evidence/evidence.py` | `RetentionCategory`（7区分）、`RetentionPolicy`（既定はすべて保存しない）、`SourceMetadata`、`build_evidence_record`、`assert_no_forbidden_keys`、`FORBIDDEN_OUTPUT_KEYS` |

### 実装の決まり（r3 と指示に沿って決めた細部）

以下は r3 と Phase 1A の指示の範囲で、実装時に具体化した点。レビューで確認してほしい。

1. **名前の正規化：** 既存の住所の構造化の決まり（`docs/audit/position-audit-v2/japanese-address-structured-normalization-contract.md` の Stage 1）のうち、文字表記の処理だけを使う：NFKC、dash 異体字（U+FF0D・U+2010〜U+2015・U+2212）の `-` への統一、前後の空白の除去、連続する空白の整理。`ー`（U+30FC）は変えない。郵便番号・「日本、」の除去は住所専用なので名前には使わない。語の間の空白は消さない（Stage 1 は空白を「整理」するだけのため）。このため「合成 神社」と「合成神社」は一致しない（T-MAT-02c で確認）。なお参照した文書は監査記録の区分にある
2. **座標：** 要素数がちょうど2の数値（`bool` を除く `int`・`float`）で、有限の値だけを受け付ける。文字列の数字・`null`・`NaN`・`Infinity`・高さ付きの3要素は `COORD_INVALID`。経度・緯度の取り違えの疑いは、日本付近を大まかに囲む判定用の矩形（経度122〜154、緯度20〜46）で判定し、入れ替えない（`COORD_ORDER_SUSPECT`）。この矩形は取り違えの検出だけに使い、範囲の絞り込みには使わない
3. **地物ID：** 空でない文字列だけを地物IDとする。数値などは ID がないもの（`FEATURE_ID_MISSING`）として扱う（型の違う ID を同じものとみなさないため）
4. **重複：** 地物ID・座標・比較する属性（合成 Profile では `syn_class`・`syn_text`・`syn_anchor`）・点の意味・文字がすべて一致するときだけまとめる。代表は入力の順番に依存しないように選ぶ。同じ ID で座標が違えば `FEATURE_ID_CONFLICT`、座標が同じで属性が違えば `FEATURE_ATTRIBUTE_CONFLICT`、ID のない地物が同じ座標・同じ文字で複数あれば `DUPLICATE_SUSPECT`。どれもまとめずに残し、HOLD 候補の理由に入れる
5. **文字の表示開始位置（`TEXT_ANCHOR`）：** 位置根拠の材料にはしない（`position_evidence_eligible_by_semantics = False`、警告 `TEXT_ANCHOR_NOT_POSITION_EVIDENCE`）。ただし、注記の文字は名前の照合には使う（座標を使わないため）
6. **探索の状態（F-01）：** `INCOMPLETE` は常に `SEARCH_INCOMPLETE` で、候補を残さない。`COMPLETE_WITH_404` は、一致がなければ `SEARCH_INCOMPLETE`、一致があれば `label = SEARCH_INCOMPLETE` のまま `provisional_label`（暫定のラベル）と暫定の候補だけを残し、`coverage_complete = False` にする。`NONE`・`NO_FEATURE` を返すのは `COMPLETE` のときだけ
7. **Evidence の記録：** 判定のキー（`position_status`・`gate_result`・`pass`・`hold`。大文字小文字を問わない）を入れ子まで持たない。作るたびに確かめ、入っていれば例外にする。合成データの記録は `evidence_kind = "SYNTHETIC_TEST"`、利用条件の状態は `NOT_APPLICABLE_SYNTHETIC`。`decision_scope = "MATERIAL_FOR_INDIVIDUAL_REVIEW_ONLY"`、`result_scope_note = "SEARCHED_SCOPE_ONLY"`。primary の位置の取得元を決めるキーは持たない。書き出しはせず、辞書を返すだけ

## 3. Tested（テストしたもの）

### 3.1 Phase 1A の36件（ID）の対応

| ID | 出典 | 内容 | テストファイル | テスト関数（収集件数） |
| --- | --- | --- | --- | --- |
| T-EXT-01 | r2 | 神社以外の地物 | `test_extraction.py` | `test_T_EXT_01_non_shrine_features_are_excluded`（1） |
| T-EXT-02 | r2 | 座標の範囲外 | `test_extraction.py` | `test_T_EXT_02_out_of_range_coordinates_are_rejected`（1） |
| T-EXT-03 | r2 | 座標の順序の取り違え | `test_extraction.py` | `test_T_EXT_03_swapped_coordinates_are_rejected_not_corrected`（1） |
| T-EXT-04 | r2 | タイル境界の重複 | `test_extraction.py` | `test_T_EXT_04_same_feature_on_tile_boundary_is_merged`（1） |
| T-EXT-05 | r2 | 地物IDの重複・座標違い | `test_extraction.py` | `test_T_EXT_05_same_id_different_coordinates_is_conflict`（1） |
| T-EXT-06 | r2 | 地物IDの欠損 | `test_extraction.py` | `test_T_EXT_06_missing_feature_id`（1）<br>`test_T_EXT_06b_non_string_feature_id_is_treated_as_missing`（1） |
| T-EXT-07 | r2 | 点の意味：地物の位置 | `test_extraction.py` | `test_T_EXT_07_feature_location_semantics`（1） |
| T-EXT-08 | r2 | 点の意味：文字の表示開始位置 | `test_extraction.py` | `test_T_EXT_08_text_anchor_is_not_position_evidence`（1） |
| T-EXT-09 | r2 | 点の意味：判別できない | `test_extraction.py` | `test_T_EXT_09_missing_or_unknown_semantics_is_undetermined`（2）<br>`test_T_EXT_09b_non_string_semantics_value_is_undetermined`（1） |
| T-EXT-10 | r3 追加 | 同じID・同じ座標で属性が違う | `test_extraction.py` | `test_T_EXT_10_same_id_and_coordinates_with_different_attributes`（1） |
| T-EXT-11 | r3 追加 | IDのない重複 | `test_extraction.py` | `test_T_EXT_11_missing_id_duplicates_are_not_merged`（1） |
| T-EXT-12 | r3 追加 | 不正な数値 | `test_extraction.py` | `test_T_EXT_12_invalid_numeric_coordinates_are_rejected`（10） |
| T-EXT-14 | r3 追加 | 同じID・同じ座標・同じ属性 | `test_extraction.py` | `test_T_EXT_14_identical_features_across_tiles_are_merged_once`（1） |
| T-MAT-01 | r2 | 完全一致 | `test_matching.py` | `test_T_MAT_01_exact_match`（1） |
| T-MAT-02 | r2 | 表記差 | `test_matching.py` | `test_T_MAT_02_notation_difference_only`（1）<br>`test_T_MAT_02b_dash_variants_are_unified_but_prolonged_mark_is_kept`（1）<br>`test_T_MAT_02c_interior_space_is_not_removed`（1） |
| T-MAT-04 | r2 | 複数候補 | `test_matching.py` | `test_T_MAT_04_multiple_official_name_matches_are_ambiguous`（1） |
| T-MAT-05 | r2 | 該当なし | `test_matching.py` | `test_T_MAT_05_no_match_and_no_partial_match`（1） |
| T-MAT-06 | r2 | 地物なし | `test_matching.py` | `test_T_MAT_06_no_shrine_feature`（1） |
| T-MAT-07 | r3 追加 | 正式名と別称の競合 | `test_matching.py` | `test_T_MAT_07_official_and_alias_conflict_is_ambiguous`（1）<br>`test_T_MAT_07b_single_alias_match_is_candidate`（1） |
| T-MAT-08 | r3 追加 | 同じ地物が正式名と別称の両方で一致 | `test_matching.py` | `test_T_MAT_08_same_feature_matching_official_and_alias_counts_once`（1） |
| T-MAT-09 | r3 追加 | NO_FEATURE の意味 | `test_matching.py` | `test_T_MAT_09_no_feature_means_searched_scope_only`（1） |
| T-MAT-10 | r3 追加 | NONE の意味 | `test_matching.py` | `test_T_MAT_10_none_means_searched_scope_only`（1） |
| T-MAT-11 | r3 追加 | 探索未完了 | `test_matching.py` | `test_T_MAT_11_incomplete_search_is_never_no_feature`（1） |
| T-PRS-01 | r2 | 正常なGeoJSON | `test_parse.py` | `test_T_PRS_01_valid_feature_collection`（1） |
| T-PRS-02 | r2（r3 で修正） | 不正なJSON | `test_parse.py` | `test_T_PRS_02_broken_json_is_parse_error_and_search_is_incomplete`（1）<br>`test_T_PRS_02b_non_utf8_body_is_parse_error`（1） |
| T-PRS-03 | r2 | FeatureCollectionでない | `test_parse.py` | `test_T_PRS_03_not_feature_collection_is_schema_error`（1）<br>`test_T_PRS_03b_features_not_list_is_schema_error`（1） |
| T-PRS-04 | r2 | 属性の欠損 | `test_parse.py` | `test_T_PRS_04_missing_attributes_parse_but_are_not_shrines`（1） |
| T-PRS-05 | r2 | 点以外のgeometry | `test_parse.py` | `test_T_PRS_05_non_point_geometries_are_only_counted`（1）<br>`test_T_PRS_05b_malformed_feature_is_counted_and_others_continue`（1） |
| T-SAF-01 | r2 | 外部通信の禁止 | `test_evidence_safety.py` | `test_T_SAF_01_external_connection_is_blocked`（1） |
| T-SAF-02 | r2 | DB接続の禁止 | `test_evidence_safety.py` | `test_T_SAF_02_database_access_is_blocked`（1） |
| T-SAF-04 | r2 | 未確認のGSI Profileの使用禁止 | `test_evidence_safety.py` | `test_T_SAF_04_unverified_gsi_profile_cannot_be_used`（1） |
| T-SAF-05 | r2 | 保存方針の既定 | `test_evidence_safety.py` | `test_T_SAF_05_retention_policy_defaults_to_store_nothing`（1） |
| T-SAF-06 | r2 | 出力が判定を含まない | `test_evidence_safety.py` | `test_T_SAF_06_evidence_output_has_no_gate_decision`（1）<br>`test_T_SAF_06b_synthetic_evidence_is_distinguished_from_source_evidence`（1）<br>`test_T_SAF_06c_evidence_preserves_semantics_warnings_and_metadata`（1） |
| T-SAF-10 | r3 追加 | Fixture の属性名 | `test_evidence_safety.py` | `test_T_SAF_10_fixture_attribute_names_are_synthetic_only`（1） |
| T-SAF-13 | r3 追加 | 名前解決の防止 | `test_evidence_safety.py` | `test_T_SAF_13_dns_resolution_is_blocked`（1） |
| T-SAF-14 | r3 追加 | GIS テストの分離 | `test_evidence_safety.py` | `test_T_SAF_14_test_files_are_not_excluded_by_gis_collection_rule`（1） |

36件の ID に対し、収集されたテストは56件（ID ごとの補足のテストとパラメータの違いを含む）。

### 3.2 受け入れ条件・制限・決定性の追加テスト

| ID | テストファイル | テスト関数（収集件数） |
| --- | --- | --- |
| DT-01 | `test_evidence_safety.py` | `test_DT_01_extraction_is_independent_of_input_order`（1） |
| DT-02 | `test_evidence_safety.py` | `test_DT_02_evidence_record_is_deterministic`（1） |
| F01-01 | `test_matching.py` | `test_F01_01_search_status_is_mandatory`（1） |
| F01-02 | `test_matching.py` | `test_F01_02_search_status_must_be_enum`（3） |
| F01-03 | `test_matching.py` | `test_F01_03_search_scope_is_mandatory`（3） |
| F01-04 | `test_matching.py` | `test_F01_04_complete_with_404_without_match_is_incomplete`（1） |
| F01-05 | `test_matching.py` | `test_F01_05_complete_with_404_without_features_is_incomplete`（1） |
| F01-06 | `test_matching.py` | `test_F01_06_complete_with_404_keeps_only_provisional_candidates`（1） |
| F01-07 | `test_matching.py` | `test_F01_07_evidence_marks_provisional_candidates_and_incomplete_coverage`（1） |
| F01-08 | `test_matching.py` | `test_F01_08_incomplete_search_drops_candidates`（1） |
| F01-09 | `test_matching.py` | `test_F01_09_never_negative_when_coverage_is_not_complete`（8） |
| F01-10 | `test_matching.py` | `test_F01_10_complete_search_reports_complete_coverage`（1） |
| F04-01 | `test_evidence_safety.py` | `test_F04_01_package_has_no_network_client`（1） |
| F04-02 | `test_evidence_safety.py` | `test_F04_02_package_has_no_gis_import`（1） |
| F04-03 | `test_evidence_safety.py` | `test_F04_03_package_has_no_database_or_model_access`（1） |
| FR-01 | `test_evidence_safety.py` | `test_FR_01_fixture_files_respect_approved_limits`（1） |
| FR-02 | `test_evidence_safety.py` | `test_FR_02_approved_limits_are_the_defaults`（1） |
| FR-03 | `test_evidence_safety.py` | `test_FR_03_paths_outside_fixture_dir_are_rejected`（2） |
| FR-04 | `test_evidence_safety.py` | `test_FR_04_absolute_path_is_rejected`（1） |
| FR-05 | `test_evidence_safety.py` | `test_FR_05_symlink_is_rejected`（1） |
| FR-06 | `test_evidence_safety.py` | `test_FR_06_oversized_file_is_rejected`（1） |
| FR-07 | `test_evidence_safety.py` | `test_FR_07_file_count_limit`（1） |
| FR-08 | `test_evidence_safety.py` | `test_FR_08_total_size_limit_logic`（1） |
| FR-09 | `test_evidence_safety.py` | `test_FR_09_wrong_extension_is_rejected`（1） |

上の追加テストは36件（収集件数）。合計は92件。

### 3.3 回帰の検出の確認（変異テスト）

処理を一時的に壊し、テストが失敗することを確かめた（確認後に元に戻し、差分がないことを確認）。

| 壊した内容 | 失敗したテスト数 |
| --- | ---: |
| `INCOMPLETE` の判定を外す | 5 |
| `COMPLETE_WITH_404` で否定の結果を返す | 4 |
| ID のない地物をまとめる | 1 |
| 判定のキー（`position_status`）を出力に入れる | 7 |
| 有限でない座標を通す | 3 |
| `AMBIGUOUS` を `EXACT` にする | 3 |

## 4. テストの実行結果

### 4.1 実行の安全の確認（F-04）

| 確認 | 結果 |
| --- | --- |
| 環境変数 `DATABASE_URL` | 設定なし |
| `.env.local`・`.env.test` | なし（`.env.example` だけ） |
| テスト時の DB の接続先 | `django.db.backends.postgresql`、HOST `db`、NAME `jinja_db`（設定の既定値） |
| HOST `db` の名前解決 | できない（`gaierror`）。本番 DB への経路はない |
| 外部通信 | この環境の通信は許可リストの代理経由。テストでは conftest で接続と名前解決を止めた |
| DB アクセス | pytest-django の既定で拒否（`django_db` の印なし）。ただし親の conftest に DB を使う autouse fixture があるため、Phase 1A の conftest で同名の fixture を上書きして無効にした（§5） |

### 4.2 Phase 1A のテスト（GIS 無効）

コマンド：`cd backend && DISABLE_GIS_FOR_TESTS=1 python -m pytest temples/tests/position_evidence -q --maxfail=0 -p no:cacheprovider`

| 項目 | 件数 |
| --- | ---: |
| collected | 92 |
| passed | 92 |
| failed | 0 |
| skipped | 0 |
| deselected | 0 |

- `DISABLE_GIS_FOR_TESTS=1` で、Phase 1A の4つのテストファイルがすべて収集された（`test_evidence_safety.py` 25件、`test_extraction.py` 25件、`test_matching.py` 34件、`test_parse.py` 8件）。
- `ruff check`：問題なし。`black`：新規ファイルに適用済み。`mypy --config-file /dev/null --ignore-missing-imports temples/position_evidence`：問題なし（リポジトリの `mypy.ini` での実行は mypy の内部エラーで止まったため、設定なしで確認した）。

### 4.3 実行できなかった確認（UNVERIFIED）

| 確認 | 状態 | 理由 |
| --- | --- | --- |
| GIS を有効にした Phase 1A のテストの実行 | UNVERIFIED | この環境に GDAL がなく、Django の起動で止まる（`ImproperlyConfigured: Could not find the GDAL library`）。Phase 1A のコードとテストは GIS を import しないが、GIS を有効にした CI のジョブでの実行は未確認 |
| 既存の回帰テスト全体 | UNVERIFIED（実行していない） | F-04 に従い、確認済みの隔離されたテスト用 DB がこの環境にないため実行しない。回帰がないとは主張しない。既存ファイルの変更は0（§6） |

## 5. 受け入れ条件

| 条件 | 対象 | 結果 |
| --- | --- | --- |
| F-01 | 探索の完了と照合の結果を分ける | Phase 1A の範囲で実装・テスト済み（§2 の 6、§3.2 の F01-01〜F01-10、T-MAT-09〜11）。Phase 1B との結合の確認は 1B で行う |
| F-02 | `RATE_STOPPED` と取得の状態の整合 | Phase 1B だけ。実装していない |
| F-03 | 再開時の取得・解析の結果の復元 | Phase 1B だけ。実装していない |
| F-04 | テストの実行の安全 | Phase 1A の範囲で対応（§4.1、T-SAF-01・02・13、F04-01〜03）。既存の回帰テストは実行していない（UNVERIFIED） |
| F-05 | r3 を設計の参照にする | r3 に従った（r2 の記述と違う箇所は r3 を優先：404 を地物なしと扱わない、探索の状態、重複の扱いなど） |

### 親の conftest についての発見（F-04 に関係）

`backend/temples/tests/conftest.py` には、`temples/tests/` の下のすべてのテストで DB を使う autouse fixture がある（`_ensure_shrine_coords(db)`、`_ensure_shrine_exists(db)`、`_reset_shrine_id_sequence`）。そのままでは Phase 1A のテストもテスト用 DB を作って書き込む。Phase 1A は DB を使わない決まりなので、`backend/temples/tests/position_evidence/conftest.py` で同名の fixture を何もしないものに上書きした。親の conftest は変更していない。この上書きは Phase 1A のディレクトリの中だけに効く。T-SAF-02 は、DB へのアクセスが pytest-django の拒否（"Database access not allowed"）で止まることを確かめている。

## 6. 変更ファイルの許可リストの確認

PR の作成前に `git status --porcelain` と `git diff --stat origin/develop` で確認した。

| 区分 | 結果 |
| --- | --- |
| 追加したファイル | 許可リストの11ファイルと、`backend/temples/tests/position_evidence/fixtures/` の下の合成 Fixture 6ファイルだけ |
| 既存ファイルの変更 | 0 |
| Phase 1B のファイル | 作っていない（`tiles.py`・`range_resolver.py`・`acquisition.py`・管理コマンド・`test_acquisition.py`・`test_command_offline.py`・`test_gis_position_evidence_range.py`） |
| 依存の追加 | なし（`requirements*.txt` の変更なし） |

合成 Fixture：`broken.geojson`、`missing_props.geojson`、`mixed_geometry.geojson`、`non_shrine.geojson`、`not_collection.geojson`、`valid_points.geojson`。属性名はすべて `syn_` で、座標は海上の架空の点（経度140.5・緯度30.5 付近）。実在の神社の記録・座標は入れていない。

## 7. UNVERIFIED Register

| No. | 事項 | 影響 |
| --- | --- | --- |
| U-1 | 93468 の回答原文（GSI-1） | 利用条件の状態。Phase 1A では合成だけのため影響なし |
| U-2 | 93468 の回答の適用範囲（GSI-1） | 同上 |
| U-3 | 国土地理院の配信属性（属性名・分類コード・地物ID） | `GSI_ANNO_PROFILE_UNVERIFIED` の中身。空のまま |
| U-4 | 配信タイルの座標系・座標の順序 | 座標の検査の前提 |
| U-5 | 配信属性から点の意味を判別する方法 | 確認できるまで `UNDETERMINED` |
| U-6 | 国土地理院の 404 の意味 | `COMPLETE_WITH_404` を否定の結果にしない扱いを続ける |
| U-7 | 測量法の承認の要否（GSI-8） | Online Pilot の止める条件 |
| U-8 | 通信の上限 | Phase 1B の予算の値 |
| U-9〜U-11 | 区域データの利用規約・測地系の版・更新時期（GSI-4） | Phase 1B の Range Resolver |
| U-12 | 区域の縁の取りこぼし | `NONE`・`NO_FEATURE` の解釈 |
| U-13 | GIS を有効にした CI での Phase 1A のテストの実行 | §4.3 |
| U-14 | 既存の回帰テスト全体 | §4.3。実行していない |
| U-15 | 名前の正規化の参照先が監査記録の区分の文書であること | §2 の 1。正本としての位置付けは未確認 |

## 8. Deferred（Phase 1B 以降に回したもの）

| 事項 | 回した先 |
| --- | --- |
| タイル番号の計算、Range Resolver、区域ポリゴンでの絞り込み（T-RNG-01〜08、T-MAT-03、T-EXT-13） | Phase 1B |
| 通信予算（回数の事前判定・受信バイトの事後検知）、タイルの6状態、探索の状態の算出（T-ACQ-01〜24） | Phase 1B |
| 中断と再開（予算を戻さない、`RunState` の検証） | Phase 1B（F-03 を含む） |
| `RATE_STOPPED` と取得の状態の整合 | Phase 1B（F-02） |
| 管理コマンドと、その入出力の制限・dry-run（T-SAF-03・07〜09・11・12） | Phase 1B |
| 404 のタイル数の出力 | Phase 1B（取得の処理が持つ情報のため） |
| F-01 の結合の確認（取得の処理が作る探索の状態との結合） | Phase 1B |
| Phase 1A のファイルの修正（必要になった場合） | 母艦が個別に承認したものだけ（`PHASE_1A_MODIFICATION_IN_1B = ALLOW_EXPLICITLY_APPROVED_1A_CHANGES`） |
| 受信バイトの厳密な制御、Online Pilot | 別設計・別承認 |

## 9. Prohibited（行っていないこと）

実データの取得、外部への HTTP、外部への問い合わせ、実際の地理データ・区域データ、実データの永続保存、依存の追加、Google 専用の既存コード（`crawl_tiles`・`CrawlTile`・`PlaceCache`・Geocoding）の変更・転用、Candidate Master・Candidate ID・Production Candidate Linkage、Seed、Import、本番 DB、Model・Migration、API・UI、Concierge・Compass・Recommendation、Mobile、Identity・Gate・Batch の契約、ドライブ、正本文書、stash、Render Shell、Phase 1B の実装、PR のマージ。
