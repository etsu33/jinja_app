# Position Evidence Offline Foundation — Phase 1B 実装記録

- 区分：監査記録（時点の記録。正本ではない）
- 実施日：2026-12-03（JST）
- 承認：母艦判断 2026-12-03（J-01 = EXTENDED_TILE_AND_STOP_STATES、J-02 = MANUAL_RESUME_WITH_CUMULATIVE_BUDGET_ONLY、J-03 = CONSERVATIVE_DATA_QUALITY、J-04 = BBOX_PRECHECK_LIMIT、J-05 = SHA256_INTEGRITY_CHECK_ONLY、J-06 = ALLOW_LIMITED_DUPLICATION_WITH_PARITY_TESTS、J-07 = NO_PHASE_1A_MODIFICATIONS、J-08 = PRE_MERGE_MANUAL_GIS_CI、J-09 = APPEND_ONLY_SEQUENCE_FILES、J-10 = STORE_PARSED_RESULTS_ONLY、SCOPE = PHASE_1B_OFFLINE_IMPLEMENTATION_ONLY）
- 設計の参照：Phase 1B 設計（`A_phase1b_detailed_design.md`・`B_F-02_state_transition.md`・`C_F-03_runstate_restoration.md`・`F_file_allowlist.md`・`G_phase1b_synthetic_test_matrix.csv`・`I_codex_phase1b_instructions.md`）
- Baseline：origin/develop `3e22ae325d2ad827886b82bbc9eac1b46e48fa71`（PR #3578 のマージ。作業前に `git fetch` で最新を確認。Working Tree の変更なし）
- ブランチ：`feature/position-evidence-offline-1b`（develop 向け。マージしない）
- 作業環境：クラウドの作業環境（Linux、Python 3.13.18、リポジトリの外の仮想環境に `requirements-dev.txt`）。Mac の stash には触れていない
- 修正：2026-12-03 実装レビューの修正（B1-01〜B1-07 の正しい定義）。ブランチ `feature/position-evidence-offline-1b-corrections`、Baseline は PR #3579 のマージ後の develop `f9d99c710c4ae531e20936e3c992e344424968e9`。修正では Phase 1B のファイルだけを変更した

## 1. 要約

Phase 1A の型と関数を変えずに使い、合成のタイル応答だけを相手に、タイルの取得の制御（予算・状態・停止）、実行状態の保存と手動の再開、区域からの取得計画、合成シナリオ専用の管理コマンドを追加した。実装レビューの修正後、GIS を無効にした実行で、Phase 1A の92件を含む233件が通った。GIS を使うテスト（15件）は、作業環境に GDAL・GEOS がないため、GIS の CI を手動実行して確かめる（J-08・B1-07）。

## 2. 追加受入条件 B1-01〜B1-07（実装レビューで示された定義）

最初の実装では、B1-01〜B1-07 の定義が見つからず、承認文書の直後の7条件を順に当てはめていた。この解釈は誤りだった。実装レビューで示された定義に合わせて実装を直し、次の表で対応を確かめた。「結果」は実行した検証だけを PASS とし、未実行のものは PASS と書かない。

| 要件 | 内容 | 実装の場所 | 関数・クラス | テストの ID | 結果 | 残る制約 |
| --- | --- | --- | --- | --- | --- | --- |
| B1-01 | 予算の累積：`tiles_attempted` は1回以上送った異なるタイルの数、`tile_get` は最初の送信、`retry` は同じタイルへの2回目以降のすべての送信（手動の再開を含む）。`http_requests = tile_get + retry`、`tiles_attempted = tile_get`、`retries = retry`。再開しても累積。`max_retries_total = 0` を許し、手動の再開で再試行の上限を越えない | `acquisition.py` | `BudgetLedger.invariant_violations`、`_Runner._precheck`、`_Runner._reserve`、`_rebuild_state`、`_validate_chain` | B101-01・02・03・05・06、T-ACQ-03・08・20・21・22、F03-11、F02-11 | PASS（作業環境・GIS 無効） | 自動の再試行（タイムアウト・接続の失敗）は、全体の予算に加えて1タイルにつき1回まで（r3 の決まり）。手動の再開での取り直しは、全体の再試行の予算だけで制限する |
| B1-02 | 受信バイト数が不明（`bytes_uncertain`）なら、以降の送信をすべて禁止。`STATE_INVALID`／`BYTES_UNCERTAIN`。使用済みの予算を保つ。新しい実行を自動で作らない | `acquisition.py` | `_Runner._precheck`、`resume_acquisition`（予約したまま中断したタイルの扱い） | F03-04、B102-01 | PASS（作業環境・GIS 無効） | 中断は合成（Transport 以外の例外）で再現している。Online での受信バイトの扱いは別設計 |
| B1-03 | 404・429・503 を含むすべての応答の受信バイトを数える。解析の前に予算と HTTP の停止を判定する。HTTP エラーとバイトの予算超過が同時なら両方の要因を残す。上限ちょうどの 200 も解析で検証する | `acquisition.py` | `_Runner._handle_response`、`_Runner.stop`、`RunState.stop_factors`、`_rebuild_state`、`acquisition_summary` | B103-01〜06、T-ACQ-02・12、F02-01 | PASS（作業環境・GIS 無効） | 主の停止理由（`stop_reason`）は HTTP の停止（429・503・5xx・想定外の状態）とし、バイトの予算超過は `stop_factors` の2番目に `BUDGET_EXHAUSTED:BYTES_EXCEEDED_AFTER_RECEIPT` として残す。200・404 の超過は `BUDGET_EXHAUSTED` が主。受信の途中での打ち切りはしない（Offline） |
| B1-04 | 形の崩れた Feature、座標が除外された神社の地物、分類の属性がない・不正な地物をデータ品質の欠けとする。未完了の範囲を `NONE`・`NO_FEATURE` にしない。`RawFeature` と `FieldProfile` を再利用し、Phase 1A は変えない | `acquisition.py` | `derive_search_status`、`_classification_missing_or_invalid`、`assemble_evidence` | B104-01（3件）・02、F01I-01〜05、T-ACQ-14・15・19 | PASS（作業環境・GIS 無効） | 点以外の geometry の Feature は Phase 1A の解析で `RawFeature` にならない（件数だけ）ため、分類の属性は調べない。分類が正しい値の神社以外の地物は欠けにしない |
| B1-05 | 保存した状態のチェーンの全件を検証：ハッシュ、通し番号の連続、版、取得元、タイルの集合、型の復元、予算の使用量が減らないこと。ファイル数・1ファイル・合計の大きさに上限。古い状態へ黙って戻らない。SHA-256 は認証付きの改変防止ではないことを明記 | `acquisition.py` | `RunStateStore.append`・`load_chain`、`_validate_chain`、`_rebuild_state`、`MAX_STATE_FILES`・`MAX_STATE_FILE_BYTES`・`MAX_STATE_TOTAL_BYTES` | B105-01〜09、F03-05〜12・16、T-ACQ-23・23b | PASS（作業環境・GIS 無効） | **SHA-256 は鍵を使わないため、認証付きの改変防止にはならない。** ファイルを書き換えてハッシュを計算し直した場合、ハッシュだけでは検知できない（チェーンの整合の検査で一部は検知できる）。上限の値（1,000ファイル・1ファイル 5,000,000 バイト・合計 100,000,000 バイト）は候補値 |
| B1-06 | タイルの境界、境界の直前・直後の座標、緯度の上限・下限、タイル番号の範囲、区域の境界上の扱いを、決定的な規則で確かめる | `tiles.py`、`range_resolver.py` | `lonlat_to_tile`、`tile_bounds`、`_row_north`、`TileKey`、`bbox_tile_span`、`resolve_range`、`filter_features_in_range` | B106-01〜06、TILE-01〜04、T-RNG-02、T-EXT-13、RNGF-01〜04（GIS 無効）。GIS 有効：T-RNG-01・03〜08、GIS-01〜05、T-MAT-03 | GIS 無効の分は PASS。GIS 有効の分は §5.3 | 経度は分数で正確に計算する。緯度は三角関数の近似のため、`lonlat_to_tile` と `tile_bounds` に同じ式を使うことで一致させている。国土地理院の配信タイルの割り当て規則と同じかは UNVERIFIED（U-3） |
| B1-07 | CI の安全：対象のブランチと SHA を確かめ、隔離されたテスト用 DB と安全な実行条件を確かめ、GIS 無効のテストと承認された GIS 有効の手動 CI を実行する。スキップ・未収集を通過に数えない | （CI の手順） | — | COL-01、COL-02、P1A-01 | §5 | ワークフローは変更しない。GIS 有効の CI は手動実行（`pytest_target` 指定） |

## 3. Implemented（実装したもの）

| ファイル | 実装した内容 |
| --- | --- |
| `backend/temples/position_evidence/tiles.py` | `TileKey`（`"z/x/y"`・`(z, x, y)` の順）、`lonlat_to_tile`、`tile_bounds`、ズーム15だけ、経度・緯度の範囲。標準ライブラリだけ |
| `backend/temples/position_evidence/range_resolver.py` | `RegionLike`（区域のインターフェース）、`resolve_range`（外接矩形のタイル数を掛け算で求め、上限を超えたら列挙しない）、`filter_features_in_range`（境界上を含む）、`region_feature_filter` |
| `backend/temples/position_evidence/acquisition.py` | `TilePlan`、`RequestBudget`、`BudgetLedger`、`TileState`（7状態）、`StopReason`（7つ）、`RunRejection`、`Transport`・`FakeTransport`、`run_acquisition`、`resume_acquisition`、`RunState`、`RunStateStore`（通し番号付きの追記）、`derive_search_status`、`acquisition_summary`、`attach_acquisition_summary`、`assemble_evidence`、Profile のフィンガープリント、`ParseResult` の保存と復元 |
| `backend/temples/management/commands/position_evidence_offline.py` | 合成シナリオ専用の管理コマンド、`SafeFixtureReader`（Phase 1A の読み込み部品と同じ規則・上限）、`GeosRegion`・`make_geos_region`・`load_geos`（GEOS を遅れて読み込む） |

### 設計からの変更（母艦の確認が要る）

1. **GEOS の置き場所：** 設計では `range_resolver.py` が GEOS を読み込む予定だった。しかし、マージ済みの Phase 1A のテスト（F04-02・T-SAF-14）は、`temples/position_evidence/` のすべてのファイルとテストディレクトリのすべてのテストファイルで、GIS のモジュールの読み込みを禁じている。J-07 で Phase 1A のテストは変えないため、`range_resolver.py` は区域のインターフェース（`RegionLike`）だけを使う純粋な処理にし、GEOS を使う `GeosRegion` を許可リスト内の管理コマンドのモジュールに置いた。GIS のテストファイルも幾何を直接読み込まず、`make_geos_region` を使う。結果として、Range Resolver の論理は矩形の偽物の区域（RNGF-01〜04）で GIS のない PR の CI でも確かめられる。設計時点でこの衝突を見落としていた
2. **予算の数え方（実装レビューで修正）：** 最初の実装では、再開での取り直しを `tile_get` に数えていた（`tiles_attempted ≤ tile_get`）。B1-01 に従い、同じタイルへの2回目以降の送信（自動の再試行と手動の再開での取り直し）をすべて `retry` に数えるよう直した。不変条件は `tiles_attempted == tile_get`・`retries == retry`・`http_requests == tile_get + retry`。このため、手動の再開での取り直しも再試行の予算（`max_retries_total`）を使い、`max_retries_total = 0` なら取り直せない。保存の形式の版を `pe-runstate/v2` に上げた（v1 の保存状態は再開できない）
3. **再開後の `COMPLETED`：** 設計 B §4 の対応は1回の実行を前提にしていた。再開では、前回の `HTTP_ERROR`（429・503 以外）や `PARSE_FAILED`・`BUDGET_EXCEEDED_AFTER_RECEIPT` のタイルを取り直さないため、それらが残ったまま `COMPLETED` になりうる。`COMPLETED` の条件を「再開で取り直す対象（未送信・中断・429・503）が残っていない」とした。探索の状態はその場合も `INCOMPLETE` になる
4. **受信バイトが不明なときの停止理由：** B1-02 により送信しない。停止理由は `STATE_INVALID`、詳細は `BYTES_UNCERTAIN` とした（予算を使い切ったわけではないため `BUDGET_EXHAUSTED` にしない）
5. **停止の要因の記録（実装レビューで追加）：** `RunState.stop_factors` を追加し、HTTP の停止とバイトの予算超過が同時に起きた場合に両方を残す（B1-03）
6. **データ品質（実装レビューで追加）：** 分類の属性がない・文字列でない・空の地物を、データ品質の欠け（`DQ_CLASSIFICATION_MISSING_OR_INVALID`）にした（B1-04）
7. **保存状態の検証（実装レビューで追加）：** 再開のとき、最新だけでなく通し番号のすべての状態を検証し、上限を設けた（B1-05）
8. **タイルの境界（実装レビューで修正）：** 最初の実装は、浮動小数点の誤差を吸収するため境界側へ 1e-9 タイルだけ寄せていた。この方法では、境界の直前の座標が隣のタイルに入る。経度は分数で正確に、緯度は `tile_bounds` と同じ式の境界の緯度と比べて決める方法に直した（B1-06）
9. **T-RNG-06 の期待結果：** 設計の表では「同じ plan_sha256」としていたが、`plan_sha256` は区域の WKT のハッシュを含むため、頂点の順番が違う WKT では違う値になる。テストは「同じタイル列」を確かめる
10. **T-ACQ-23 の期待結果：** ハッシュを計算し直さずに壊したファイルは `RESUME_STATE_CORRUPT`、ledger を消してハッシュを計算し直したファイルは `RESUME_LEDGER_INCONSISTENT` とし、両方をテストした

## 4. Tested（テストしたもの）

### 4.1 テストの ID の対応

| ID | テストファイル | テスト関数（収集件数） | 実行の場所 |
| --- | --- | --- | --- |
| T-RNG-01 | `test_gis_position_evidence_range.py` | `test_T_RNG_01_two_by_two_tiles_in_order`（1） | GIS の CI（手動実行） |
| T-RNG-02 | `test_acquisition.py` | `test_T_RNG_02_tile_boundary_is_west_and_north_inclusive`（1） | 作業環境・PR の CI |
| T-RNG-03 | `test_gis_position_evidence_range.py` | `test_T_RNG_03_latitude_out_of_bounds`（1） | GIS の CI（手動実行） |
| T-RNG-04 | `test_gis_position_evidence_range.py` | `test_T_RNG_04_bbox_over_limit`（1） | GIS の CI（手動実行） |
| T-RNG-05 | `test_gis_position_evidence_range.py` | `test_T_RNG_05_invalid_regions`（1） | GIS の CI（手動実行） |
| T-RNG-06 | `test_gis_position_evidence_range.py` | `test_T_RNG_06_vertex_order_does_not_change_tiles`（1） | GIS の CI（手動実行） |
| T-RNG-07 | `test_gis_position_evidence_range.py` | `test_T_RNG_07_point_on_region_boundary_is_inside`（1） | GIS の CI（手動実行） |
| T-RNG-08 | `test_gis_position_evidence_range.py` | `test_T_RNG_08_point_just_outside_is_excluded`（1） | GIS の CI（手動実行） |
| T-MAT-03 | `test_gis_position_evidence_range.py` | `test_T_MAT_03_same_name_outside_region_is_not_matched`（1） | GIS の CI（手動実行） |
| T-EXT-13 | `test_acquisition.py` | `test_T_EXT_13_point_on_tile_edge_is_assigned_to_one_tile`（1） | 作業環境・PR の CI |
| T-ACQ-01 | `test_acquisition.py` | `test_T_ACQ_01_http_request_budget`（1） | 作業環境・PR の CI |
| T-ACQ-02 | `test_acquisition.py` | `test_T_ACQ_02_bytes_exceeded_after_receipt`（1） | 作業環境・PR の CI |
| T-ACQ-03 | `test_acquisition.py` | `test_T_ACQ_03_retry_budget`（1） | 作業環境・PR の CI |
| T-ACQ-04 | `test_acquisition.py` | `test_T_ACQ_04_ledger_breakdown`（1） | 作業環境・PR の CI |
| T-ACQ-05 | `test_acquisition.py` | `test_T_ACQ_05_partial_404`（1） | 作業環境・PR の CI |
| T-ACQ-06 | `test_acquisition.py` | `test_T_ACQ_06_07_rate_limit_stops_without_waiting`（2） | 作業環境・PR の CI |
| T-ACQ-07 | `test_acquisition.py` | `test_T_ACQ_06_07_rate_limit_stops_without_waiting`（2） | 作業環境・PR の CI |
| T-ACQ-08 | `test_acquisition.py` | `test_T_ACQ_08_timeout_then_success`（1） | 作業環境・PR の CI |
| T-ACQ-09 | `test_acquisition.py` | `test_T_ACQ_09_F03_02_resume_restores_parsed_results_without_refetch`（1） | 作業環境・PR の CI |
| T-ACQ-10 | `test_acquisition.py` | `test_T_ACQ_10_duplicate_tiles_are_fetched_once`（1） | 作業環境・PR の CI |
| T-ACQ-11 | `test_acquisition.py` | `test_T_ACQ_11_minimum_interval_uses_injected_clock`（1） | 作業環境・PR の CI |
| T-ACQ-12 | `test_acquisition.py` | `test_T_ACQ_12_bytes_exactly_at_limit`（1） | 作業環境・PR の CI |
| T-ACQ-13 | `test_acquisition.py` | `test_T_ACQ_13_request_count_is_prechecked`（1） | 作業環境・PR の CI |
| T-ACQ-14 | `test_acquisition.py` | `test_T_ACQ_14_all_fetched_no_shrine`（1） | 作業環境・PR の CI |
| T-ACQ-15 | `test_acquisition.py` | `test_T_ACQ_15_parse_failure_makes_search_incomplete`（1） | 作業環境・PR の CI |
| T-ACQ-16 | `test_acquisition.py` | `test_T_ACQ_16_interrupted`（1） | 作業環境・PR の CI |
| T-ACQ-17 | `test_acquisition.py` | `test_T_ACQ_17_budget_stop_is_incomplete`（1） | 作業環境・PR の CI |
| T-ACQ-18 | `test_acquisition.py` | `test_T_ACQ_18_rate_stop_is_incomplete`（1） | 作業環境・PR の CI |
| T-ACQ-19 | `test_acquisition.py` | `test_T_ACQ_19_all_404`（1） | 作業環境・PR の CI |
| T-ACQ-20 | `test_acquisition.py` | `test_T_ACQ_20_resume_keeps_cumulative_budget`（1） | 作業環境・PR の CI |
| T-ACQ-21 | `test_acquisition.py` | `test_T_ACQ_21_resume_keeps_retry_count`（1） | 作業環境・PR の CI |
| T-ACQ-22 | `test_acquisition.py` | `test_T_ACQ_22_resume_with_different_budget_is_rejected`（1） | 作業環境・PR の CI |
| T-ACQ-23 | `test_acquisition.py` | `test_T_ACQ_23_corrupt_runstate_is_rejected`（1）<br>`test_T_ACQ_23b_missing_ledger_is_rejected`（1） | 作業環境・PR の CI |
| T-ACQ-24 | `test_acquisition.py` | `test_T_ACQ_24_resume_refetch_targets`（1） | 作業環境・PR の CI |
| T-SAF-03 | `test_command_offline.py` | `test_T_SAF_03_dry_run_has_no_side_effects`（1） | 作業環境・PR の CI |
| T-SAF-07 | `test_command_offline.py` | `test_T_SAF_07_scenario_outside_fixture_dir_is_rejected`（3） | 作業環境・PR の CI |
| T-SAF-08 | `test_command_offline.py` | `test_T_SAF_08_symlink_is_rejected`（1） | 作業環境・PR の CI |
| T-SAF-09 | `test_command_offline.py` | `test_T_SAF_09_size_count_total_and_suffix_limits`（1） | 作業環境・PR の CI |
| T-SAF-11 | `test_command_offline.py` | `test_T_SAF_11_output_path_restrictions`（2） | 作業環境・PR の CI |
| T-SAF-12 | `test_command_offline.py` | `test_T_SAF_12_existing_output_is_not_overwritten`（1）<br>`test_T_SAF_12b_new_output_file_is_written_once`（1） | 作業環境・PR の CI |
| F02-01 | `test_acquisition.py` | `test_F02_01_state_transition_table`（1） | 作業環境・PR の CI |
| F02-02 | `test_acquisition.py` | `test_F02_02_no_send_after_stop`（1） | 作業環境・PR の CI |
| F02-03 | `test_acquisition.py` | `test_F02_03_server_error`（1） | 作業環境・PR の CI |
| F02-04 | `test_acquisition.py` | `test_F02_04_unexpected_http_status`（5） | 作業環境・PR の CI |
| F02-05 | `test_acquisition.py` | `test_F02_05_empty_body_is_parse_failed`（1） | 作業環境・PR の CI |
| F02-06 | `test_acquisition.py` | `test_F02_06_empty_plan_is_rejected_before_run`（1） | 作業環境・PR の CI |
| F02-07 | `test_acquisition.py` | `test_F02_07_plan_larger_than_tile_budget_is_rejected`（1） | 作業環境・PR の CI |
| F02-08 | `test_acquisition.py` | `test_F02_08_unverified_profile_is_rejected_before_any_call`（1） | 作業環境・PR の CI |
| F02-09 | `test_acquisition.py` | `test_F02_09_budget_exhausted_before_retry`（1） | 作業環境・PR の CI |
| F02-10 | `test_acquisition.py` | `test_F02_10_completed_run_can_still_be_incomplete_search`（1） | 作業環境・PR の CI |
| F02-11 | `test_acquisition.py` | `test_F02_11_ledger_invariants_hold_in_every_scenario`（1） | 作業環境・PR の CI |
| F02-12 | `test_acquisition.py` | `test_F02_12_state_write_failure_stops_without_sending`（1） | 作業環境・PR の CI |
| F03-01 | `test_acquisition.py` | `test_F03_01_parse_result_round_trip_keeps_non_finite_coordinates`（1） | 作業環境・PR の CI |
| F03-02 | `test_acquisition.py` | `test_T_ACQ_09_F03_02_resume_restores_parsed_results_without_refetch`（1） | 作業環境・PR の CI |
| F03-03 | `test_acquisition.py` | `test_F03_03_resumed_result_equals_uninterrupted_result`（1） | 作業環境・PR の CI |
| F03-04 | `test_acquisition.py` | `test_F03_04_lost_pending_attempt_blocks_new_sends`（1） | 作業環境・PR の CI |
| F03-05 | `test_acquisition.py` | `test_F03_05_tampered_state_without_rehash_is_corrupt`（1） | 作業環境・PR の CI |
| F03-06 | `test_acquisition.py` | `test_F03_06_missing_parse_result_is_rejected`（1） | 作業環境・PR の CI |
| F03-07 | `test_acquisition.py` | `test_F03_07_tile_set_mismatch_is_rejected`（1） | 作業環境・PR の CI |
| F03-08 | `test_acquisition.py` | `test_F03_08_schema_version_mismatch_is_rejected`（1） | 作業環境・PR の CI |
| F03-09 | `test_acquisition.py` | `test_F03_09_profile_change_is_rejected`（1） | 作業環境・PR の CI |
| F03-10 | `test_acquisition.py` | `test_F03_10_plan_change_is_rejected`（1）<br>`test_F03_10b_target_change_is_rejected`（1） | 作業環境・PR の CI |
| F03-11 | `test_acquisition.py` | `test_F03_11_ledger_inconsistency_is_rejected`（1） | 作業環境・PR の CI |
| F03-12 | `test_acquisition.py` | `test_F03_12_sequence_gap_or_duplicate_is_rejected`（1）<br>`test_F03_12b_duplicate_sequence_number_is_rejected`（1） | 作業環境・PR の CI |
| F03-13 | `test_acquisition.py` | `test_F03_13_default_retention_is_not_resumable`（1） | 作業環境・PR の CI |
| F03-14 | `test_acquisition.py` | `test_F03_14_non_synthetic_source_is_never_persisted`（1） | 作業環境・PR の CI |
| F03-15 | `test_acquisition.py` | `test_F03_15_completed_run_has_nothing_to_resume`（1） | 作業環境・PR の CI |
| F03-16 | `test_acquisition.py` | `test_F03_16_stop_reason_inconsistent_with_states_is_rejected`（1） | 作業環境・PR の CI |
| F01I-01 | `test_acquisition.py` | `test_F01I_01_all_404_never_negative`（1） | 作業環境・PR の CI |
| F01I-02 | `test_acquisition.py` | `test_F01I_02_partial_404_with_match_is_provisional`（1） | 作業環境・PR の CI |
| F01I-03 | `test_acquisition.py` | `test_F01I_03_incomplete_with_match_drops_candidates`（1） | 作業環境・PR の CI |
| F01I-04 | `test_acquisition.py` | `test_F01I_04_complete_without_shrine_is_no_feature`（1） | 作業環境・PR の CI |
| F01I-05 | `test_acquisition.py` | `test_F01I_05_conservative_data_quality`（2） | 作業環境・PR の CI |
| F01I-06 | `test_acquisition.py` | `test_F01I_06_acquisition_summary_has_no_decision_keys`（1） | 作業環境・PR の CI |
| F01I-07 | `test_acquisition.py` | `test_F01I_07_tile_boundary_duplicate_is_merged`（1） | 作業環境・PR の CI |
| F01I-08 | `test_gis_position_evidence_range.py` | `test_F01I_08_region_plan_end_to_end`（1） | GIS の CI（手動実行） |
| CMD-01 | `test_command_offline.py` | `test_CMD_01_stdout_is_default_and_no_file_is_written`（1） | 作業環境・PR の CI |
| CMD-02 | `test_command_offline.py` | `test_CMD_02_command_uses_no_network_dns_or_db`（1） | 作業環境・PR の CI |
| CMD-03 | `test_command_offline.py` | `test_CMD_03_state_dir_restrictions`（1） | 作業環境・PR の CI |
| CMD-04 | `test_command_offline.py` | `test_CMD_04_resume_through_command`（1）<br>`test_CMD_04b_resume_run_id_must_match_scenario`（1）<br>`test_CMD_04c_resume_without_state_dir_is_not_supported`（1） | 作業環境・PR の CI |
| CMD-05 | `test_command_offline.py` | `test_CMD_05_reader_parity_with_phase1a_reader`（1） | 作業環境・PR の CI |
| CMD-06 | `test_command_offline.py` | `test_CMD_06_region_scenario_without_geometry_library`（1） | 作業環境・PR の CI |
| GIS-01 | `test_gis_position_evidence_range.py` | `test_GIS_01_multipolygon`（1） | GIS の CI（手動実行） |
| GIS-02 | `test_gis_position_evidence_range.py` | `test_GIS_02_huge_region_is_rejected_before_enumeration`（1） | GIS の CI（手動実行） |
| GIS-03 | `test_gis_position_evidence_range.py` | `test_GIS_03_tile_touching_only_at_edge_is_included`（1） | GIS の CI（手動実行） |
| GIS-04 | `test_gis_position_evidence_range.py` | `test_GIS_04_thin_region_selects_fewer_tiles_than_bbox`（1） | GIS の CI（手動実行） |
| GIS-05 | `test_gis_position_evidence_range.py` | `test_GIS_05_longitude_180_is_out_of_bounds`（1） | GIS の CI（手動実行） |
| GIS-06 | `test_gis_position_evidence_range.py` | `test_GIS_06_command_region_scenario`（1） | GIS の CI（手動実行） |
| TILE-01 | `test_acquisition.py` | `test_TILE_01_only_zoom_15_is_allowed`（1） | 作業環境・PR の CI |
| TILE-02 | `test_acquisition.py` | `test_TILE_02_lonlat_out_of_range_is_rejected`（5） | 作業環境・PR の CI |
| TILE-03 | `test_acquisition.py` | `test_TILE_03_round_trip_of_north_west_corner`（1） | 作業環境・PR の CI |
| TILE-04 | `test_acquisition.py` | `test_TILE_04_string_form`（1） | 作業環境・PR の CI |
| COL-01 | （実行の手順） | GIS 無効での収集 | §4 |
| COL-02 | （実行の手順） | GIS 有効での収集 | §4 |
| P1A-01 | （実行の手順） | Phase 1A の92テストの維持 | §4 |
| F01I-09（追加） | `test_acquisition.py` | `test_F01I_09_source_mismatch_is_rejected`（1） | 作業環境・PR の CI |
| F03-17（追加） | `test_acquisition.py` | `test_F03_17_store_rejects_directory_outside_temp`（1） | 作業環境・PR の CI |
| F03-18（追加） | `test_acquisition.py` | `test_F03_18_store_never_overwrites`（1） | 作業環境・PR の CI |
| RNGF-01（追加） | `test_acquisition.py` | `test_RNGF_01_bbox_precheck_rejects_before_enumeration`（1） | 作業環境・PR の CI |
| RNGF-02（追加） | `test_acquisition.py` | `test_RNGF_02_only_intersecting_tiles_in_order`（1） | 作業環境・PR の CI |
| RNGF-03（追加） | `test_acquisition.py` | `test_RNGF_03_region_validation`（5） | 作業環境・PR の CI |
| RNGF-04（追加） | `test_acquisition.py` | `test_RNGF_04_extent_out_of_bounds`（2） | 作業環境・PR の CI |
| B101-01（修正） | `test_acquisition.py` | `test_B101_01_resume_refetch_counts_as_retry`（1） | 作業環境・PR の CI |
| B101-02（修正） | `test_acquisition.py` | `test_B101_02_zero_retry_budget_disables_automatic_retry`（1） | 作業環境・PR の CI |
| B101-03（修正） | `test_acquisition.py` | `test_B101_03_zero_retry_budget_blocks_manual_resume_refetch`（1） | 作業環境・PR の CI |
| B101-05（修正） | `test_acquisition.py` | `test_B101_05_repeated_manual_resume_cannot_exceed_retry_budget`（1） | 作業環境・PR の CI |
| B101-06（修正） | `test_acquisition.py` | `test_B101_06_ledger_invariants_are_strict`（1） | 作業環境・PR の CI |
| B102-01（修正） | `test_acquisition.py` | `test_B102_01_unknown_bytes_keep_blocking_and_preserve_budget`（1） | 作業環境・PR の CI |
| B103-01（修正） | `test_acquisition.py` | `test_B103_01_bytes_are_counted_for_404_and_rate_responses`（1） | 作業環境・PR の CI |
| B103-02（修正） | `test_acquisition.py` | `test_B103_02_429_counts_bytes`（1） | 作業環境・PR の CI |
| B103-03（修正） | `test_acquisition.py` | `test_B103_03_http_stop_and_byte_budget_are_both_kept`（4） | 作業環境・PR の CI |
| B103-04（修正） | `test_acquisition.py` | `test_B103_04_404_over_byte_budget_stops`（1） | 作業環境・PR の CI |
| B103-05（修正） | `test_acquisition.py` | `test_B103_05_exact_limit_200_is_still_validated_by_parsing`（1） | 作業環境・PR の CI |
| B103-06（修正） | `test_acquisition.py` | `test_B103_06_stop_factors_are_saved_and_validated`（1） | 作業環境・PR の CI |
| B104-01（修正） | `test_acquisition.py` | `test_B104_01_missing_or_invalid_classification_is_incomplete`（3） | 作業環境・PR の CI |
| B104-02（修正） | `test_acquisition.py` | `test_B104_02_valid_non_shrine_class_is_not_a_deficiency`（1） | 作業環境・PR の CI |
| B105-01（修正） | `test_acquisition.py` | `test_B105_01_broken_middle_snapshot_is_rejected_without_fallback`（1） | 作業環境・PR の CI |
| B105-02（修正） | `test_acquisition.py` | `test_B105_02_decreasing_budget_consumption_is_rejected`（1） | 作業環境・PR の CI |
| B105-03（修正） | `test_acquisition.py` | `test_B105_03_source_identity_change_in_chain_is_rejected`（1） | 作業環境・PR の CI |
| B105-04（修正） | `test_acquisition.py` | `test_B105_04_tile_identity_change_in_chain_is_rejected`（1） | 作業環境・PR の CI |
| B105-05（修正） | `test_acquisition.py` | `test_B105_05_unrestorable_type_in_chain_is_rejected`（1） | 作業環境・PR の CI |
| B105-06（修正） | `test_acquisition.py` | `test_B105_06_bytes_uncertain_cannot_revert`（1） | 作業環境・PR の CI |
| B105-07（修正） | `test_acquisition.py` | `test_B105_07_file_count_limit`（1） | 作業環境・PR の CI |
| B105-08（修正） | `test_acquisition.py` | `test_B105_08_file_size_and_total_limits`（1） | 作業環境・PR の CI |
| B105-09（修正） | `test_acquisition.py` | `test_B105_09_append_stops_at_limits`（1） | 作業環境・PR の CI |
| B106-01（修正） | `test_acquisition.py` | `test_B106_01_longitude_boundary_and_neighbours`（1） | 作業環境・PR の CI |
| B106-02（修正） | `test_acquisition.py` | `test_B106_02_latitude_boundary_and_neighbours`（1） | 作業環境・PR の CI |
| B106-03（修正） | `test_acquisition.py` | `test_B106_03_latitude_limits`（1） | 作業環境・PR の CI |
| B106-04（修正） | `test_acquisition.py` | `test_B106_04_valid_tile_index_range`（1） | 作業環境・PR の CI |
| B106-05（修正） | `test_acquisition.py` | `test_B106_05_bbox_edges_follow_the_same_rules`（1） | 作業環境・PR の CI |
| B106-06（修正） | `test_acquisition.py` | `test_B106_06_region_boundary_inclusion_logic`（1） | 作業環境・PR の CI |

- 上の表の「追加」は、合成テストの表にない補足のテスト。「修正」は、実装レビューの修正（B1-01〜B1-06）の回帰テスト。T-ACQ-21 は B1-01 に合わせて期待結果を変えた（手動の再開でも再試行の上限を越えない）。ほかに ID のないテスト `test_ledger_round_trip_rejects_unknown_fields` がある。
- COL-01・COL-02・P1A-01 は実行の記録で確かめる（§5）。

### 4.2 回帰の検出の確認（変異テスト）

処理を一時的に壊してテストが失敗することを確かめ、元に戻した（差分なしを確認）。

| 壊した内容 | 失敗したテスト数 |
| --- | ---: |
| 受信バイトが不明でも送信する（B1-02） | 1 |
| 再開で予算と記録を作り直す（B1-01） | 5 |
| 429 を受けても止まらない | 26 |
| データ品質の欠けを無視する（J-03・B1-04） | 2 |
| 保存方針を見ずに保存する | 2 |

実装レビューの修正のあと、修正した規則についても同じ確認をした。

| 壊した内容 | 失敗したテスト数 |
| --- | ---: |
| 再開での取り直しを `tile_get` に数える（修正前の数え方。B1-01） | 6 |
| HTTP の停止と同時のバイトの予算超過を残さない（B1-03） | 4 |
| 分類の属性がない・不正な地物を欠けにしない（B1-04） | 3 |
| チェーンの全件の検証を省く（B1-05） | 5 |
| 境界を 1e-9 タイル寄せる修正前の方法に戻す（B1-06） | 2 |

## 5. テストの実行結果

### 5.1 実行の安全の確認（F-04）

| 確認 | 結果 |
| --- | --- |
| 環境変数 `DATABASE_URL` | 設定なし |
| `.env.local`・`.env.test` | なし |
| テスト時の DB の HOST | `db`（名前解決できない） |
| 外部通信・名前解決 | Phase 1A の conftest が止める（新しいテストファイルにも効く） |
| DB アクセス | pytest-django の既定で拒否。親の conftest の DB を使う autouse fixture は Phase 1A の conftest で無効化済み |

### 5.2 GIS を無効にした実行（作業環境）

コマンド：`cd backend && DISABLE_GIS_FOR_TESTS=1 python -m pytest temples/tests/position_evidence -q --maxfail=0 -p no:cacheprovider`

| 項目 | 件数 |
| --- | ---: |
| collected | 233 |
| passed | 233 |
| failed | 0 |
| skipped | 0 |
| deselected | 0 |

- 内訳：Phase 1A 92件（P1A-01）、`test_acquisition.py` 123件（修正前 89件）、`test_command_offline.py` 18件。
- COL-01：収集されたモジュールは `test_acquisition.py`・`test_command_offline.py`・Phase 1A の4ファイル。`test_gis_position_evidence_range.py` は収集されなかった。
- `ruff check`：問題なし。`black`：新規ファイルに適用済み。`mypy --config-file /dev/null --ignore-missing-imports`（パッケージ）・`--explicit-package-bases`（管理コマンド）：問題なし。

### 5.3 GIS を有効にした実行（COL-02）

作業環境では GDAL・GEOS がないため実行できない。PR の作成後に、`backend-integration` を1B のブランチで `pytest_target=temples/tests/position_evidence` を指定して手動実行し、結果は PR と報告に記録する（この記録の作成時点では未実行）。

参考：Phase 1A のマージ（`3e22ae3`）で develop の `backend-integration`（PostGIS・GIS 有効）が成功し、Phase 1A の92件がすべて通った（全体 9508 passed・5 skipped・0 failed）。

## 6. 変更ファイルの許可リストの確認

| 区分 | 結果 |
| --- | --- |
| 追加したファイル | 許可リストの新規7ファイル、本記録、`fixtures/` の直下の合成 Fixture 7件（`pe1b_*`） |
| 実装レビューの修正で変更したファイル | `backend/temples/position_evidence/acquisition.py`・`tiles.py`、`backend/temples/tests/position_evidence/test_acquisition.py`、本記録（どれも Phase 1B のファイル） |
| 既存ファイルの変更 | 0（Phase 1A のコード・テスト・conftest・監査記録、`backend/conftest.py`・`temples/tests/conftest.py`・`pytest.ini`・ワークフロー・`requirements*.txt` を含む） |
| 依存の追加 | なし |
| 合成 Fixture | 直下に平らに置き、JSON のキーは構造のキーか `syn_` だけ（Phase 1A の T-SAF-10・FR-01 が通る）。`fixtures/` のファイルは計13件 |

## 7. UNVERIFIED Register

| No. | 事項 | 状態 |
| --- | --- | --- |
| U-1 | 93468 の回答原文と適用範囲（GSI-1） | 継続 |
| U-2 | 国土地理院の配信属性（`GSI_ANNO_PROFILE_UNVERIFIED` は空のまま） | 継続 |
| U-3 | 配信タイルの座標系・タイルの割り当ての規則 | 継続（Phase 1B の規則は合成の前提） |
| U-4 | 国土地理院の 404 の意味 | 継続 |
| U-5 | 神社の注記が点以外で来るか（J-03 の前提） | 継続 |
| U-6 | 通信の上限・送信の間隔 | 継続（候補値） |
| U-7 | 測量法の承認の要否（GSI-8） | 継続 |
| U-8 | 区域データの利用規約・測地系・更新時期（GSI-4） | 継続 |
| U-9 | GIS 有効の CI での Phase 1A のテスト | **確認済み**（§5.3 の参考） |
| U-10 | GIS 有効の CI での Phase 1B のテスト | PR の作成後に手動実行で確認する |
| U-11 | 作業環境に GDAL・GEOS を入れられるか | 未確認（J-08 で CI を使うため不要） |
| U-12 | 名前の正規化の参照先の位置付け | 継続 |
| U-13 | B1-01〜B1-07 の定義 | **解消**（実装レビューで定義が示された。§2） |

## 8. Deferred（後に回したもの）

| 事項 | 回した先 |
| --- | --- |
| 実 HTTP クライアント、受信バイトの厳密な制御（`Content-Length`・打ち切り）、URL の組み立て | Online Pilot の別設計・別承認 |
| 実データの実行状態の保存（GSI-3 の解除が要る） | 別承認 |
| 鍵付きの改変検知（HMAC） | 実データを保存する段階で判断（J-05） |
| `GeosRegion` の置き場所の見直し（Phase 1A のテストの検査範囲を狭める変更が要る） | 母艦の判断（§3 の 1） |
| PMTiles・MVT の Adapter | GSI-2・GSI-7 |

## 9. Prohibited（行っていないこと）

実タイルの取得、実区域データ、実ネットワーク処理、外部への問い合わせ、新しい依存、ドライブの変更、本番 DB、Candidate Master・Linkage・Seed・Import、Model・Migration・API・UI、Identity・Gate・Batch の契約、ワークフローの変更、Phase 1A のファイルの変更、Mobile、stash、Render Shell、PR のマージ。
