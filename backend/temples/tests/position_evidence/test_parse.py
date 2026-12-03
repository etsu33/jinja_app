"""解析（GeoJsonAnnoAdapter）のテスト。テスト名の T-xxx は合成テストの表の ID。"""

from __future__ import annotations

from temples.position_evidence.adapters import (
    PARSE_ERROR,
    PARSE_OK,
    SCHEMA_ERROR,
    SYNTHETIC_TEST_PROFILE,
    GeoJsonAnnoAdapter,
)
from temples.position_evidence.extraction import extract_shrine_features
from temples.position_evidence.matching import (
    MatchLabel,
    MatchTarget,
    SearchStatus,
    match_target,
)


def _adapter() -> GeoJsonAnnoAdapter:
    return GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")


def test_T_PRS_01_valid_feature_collection(synthetic_fixtures):
    result = _adapter().parse(synthetic_fixtures.read("valid_points.geojson"), tile_key="t-1")

    assert result.status == PARSE_OK
    assert len(result.features) == 3
    assert [f.index for f in result.features] == [0, 1, 2]
    assert all(f.geometry_type == "Point" for f in result.features)
    assert all(f.tile_key == "t-1" for f in result.features)
    assert all(f.source_id == "syn-source" for f in result.features)
    # 座標は配信されたまま（変換しない）
    assert result.features[0].coordinates == [140.501, 30.501]


def test_T_PRS_02_broken_json_is_parse_error_and_search_is_incomplete(synthetic_fixtures):
    result = _adapter().parse(synthetic_fixtures.read("broken.geojson"))

    assert result.status == PARSE_ERROR
    assert result.features == ()
    # 解析できないタイルがある探索は未完了として扱う（状態の付与は Phase 1B の取得側）。
    # 未完了なら「地物なし」と判定しない。
    match = match_target(
        MatchTarget("synthetic-001", "合成神社"),
        [],
        search_status=SearchStatus.INCOMPLETE,
        search_scope="syn-scope-1",
    )
    assert match.label is MatchLabel.SEARCH_INCOMPLETE


def test_T_PRS_02b_non_utf8_body_is_parse_error():
    result = _adapter().parse(b"\xff\xfe\x00")
    assert result.status == PARSE_ERROR


def test_T_PRS_03_not_feature_collection_is_schema_error(synthetic_fixtures):
    result = _adapter().parse(synthetic_fixtures.read("not_collection.geojson"))

    assert result.status == SCHEMA_ERROR
    assert result.features == ()


def test_T_PRS_03b_features_not_list_is_schema_error():
    result = _adapter().parse(b'{"type": "FeatureCollection", "features": {}}')
    assert result.status == SCHEMA_ERROR


def test_T_PRS_04_missing_attributes_parse_but_are_not_shrines(synthetic_fixtures):
    result = _adapter().parse(synthetic_fixtures.read("missing_props.geojson"))

    assert result.status == PARSE_OK
    assert len(result.features) == 3  # RawFeature は作る
    extracted = extract_shrine_features(result.features, SYNTHETIC_TEST_PROFILE)
    assert extracted.features == ()  # 分類の属性がないので神社と判定しない
    assert extracted.not_shrine_count == 3


def test_T_PRS_05_non_point_geometries_are_only_counted(synthetic_fixtures):
    result = _adapter().parse(synthetic_fixtures.read("mixed_geometry.geojson"))

    assert result.status == PARSE_OK
    assert len(result.features) == 1
    assert result.non_point_count == 2
    assert result.invalid_feature_count == 0


def test_T_PRS_05b_malformed_feature_is_counted_and_others_continue(synth):
    body = synth.body(
        [
            {"type": "Feature", "geometry": None, "properties": {}},
            "not-an-object",
            synth.feature(fid="syn-f-1"),
        ]
    )
    result = _adapter().parse(body)

    assert result.status == PARSE_OK
    assert len(result.features) == 1
    assert result.invalid_feature_count == 2
    assert result.warnings == ("GEOMETRY_INVALID@0", "FEATURE_NOT_OBJECT@1")
