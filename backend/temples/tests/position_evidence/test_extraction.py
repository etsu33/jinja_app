"""地物の抽出のテスト。テスト名の T-xxx は合成テストの表の ID。"""

from __future__ import annotations

import pytest

from temples.position_evidence.adapters import SYNTHETIC_TEST_PROFILE, GeoJsonAnnoAdapter
from temples.position_evidence.extraction import (
    COORD_INVALID,
    COORD_ORDER_SUSPECT,
    COORD_OUT_OF_RANGE,
    DUPLICATE_SUSPECT,
    FEATURE_ATTRIBUTE_CONFLICT,
    FEATURE_ID_CONFLICT,
    FEATURE_ID_MISSING,
    POINT_SEMANTICS_UNDETERMINED,
    TEXT_ANCHOR_NOT_POSITION_EVIDENCE,
    PointSemantics,
    extract_shrine_features,
)


def _extract(*bodies: tuple[bytes, str]):
    """(本文, タイルの識別子) の組をまとめて解析・抽出する。"""
    adapter = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")
    raws = []
    for body, tile in bodies:
        parsed = adapter.parse(body, tile_key=tile)
        raws.extend(parsed.features)
    return extract_shrine_features(raws, SYNTHETIC_TEST_PROFILE)


def test_T_EXT_01_non_shrine_features_are_excluded(synthetic_fixtures):
    result = _extract((synthetic_fixtures.read("non_shrine.geojson"), "t-1"))

    assert result.features == ()
    assert result.not_shrine_count == 1


def test_T_EXT_02_out_of_range_coordinates_are_rejected(synth):
    result = _extract((synth.body([synth.feature(lon=200.0, lat=-95.0)]), "t-1"))

    assert result.features == ()
    assert [r.reason for r in result.rejected] == [COORD_OUT_OF_RANGE]


def test_T_EXT_03_swapped_coordinates_are_rejected_not_corrected(synth):
    # 緯度・経度の順で入っている合成の点（入れ替えると判定用の矩形に収まる）
    result = _extract((synth.body([synth.feature(lon=synth.lat, lat=synth.lon)]), "t-1"))

    assert result.features == ()  # 自動で入れ替えない
    assert [r.reason for r in result.rejected] == [COORD_ORDER_SUSPECT]


def test_T_EXT_04_same_feature_on_tile_boundary_is_merged(synth):
    feature = synth.feature(fid="syn-f-100")
    result = _extract((synth.body([feature]), "t-1"), (synth.body([feature]), "t-2"))

    assert len(result.features) == 1
    assert result.features[0].tile_keys == ("t-1", "t-2")
    assert result.features[0].hold_candidate_reasons == ()


def test_T_EXT_05_same_id_different_coordinates_is_conflict(synth):
    a = synth.feature(fid="syn-f-200", lon=synth.lon, lat=synth.lat)
    b = synth.feature(fid="syn-f-200", lon=synth.lon + 0.001, lat=synth.lat)
    result = _extract((synth.body([a]), "t-1"), (synth.body([b]), "t-2"))

    assert len(result.features) == 2  # まとめない
    for feature in result.features:
        assert FEATURE_ID_CONFLICT in feature.warnings
        assert FEATURE_ID_CONFLICT in feature.hold_candidate_reasons


def test_T_EXT_06_missing_feature_id(synth):
    result = _extract((synth.body([synth.feature(fid=None)]), "t-1"))

    assert len(result.features) == 1
    feature = result.features[0]
    assert feature.source_feature_id is None
    assert FEATURE_ID_MISSING in feature.warnings


def test_T_EXT_06b_non_string_feature_id_is_treated_as_missing(synth):
    feature = synth.feature(fid=None, extra={"syn_fid": 12345})
    result = _extract((synth.body([feature]), "t-1"))

    assert result.features[0].source_feature_id is None
    assert FEATURE_ID_MISSING in result.features[0].warnings


def test_T_EXT_07_feature_location_semantics(synth):
    result = _extract((synth.body([synth.feature(anchor="syn_feature")]), "t-1"))

    feature = result.features[0]
    assert feature.point_semantics is PointSemantics.FEATURE_LOCATION
    assert feature.position_evidence_eligible_by_semantics is True
    assert feature.hold_candidate_reasons == ()


def test_T_EXT_08_text_anchor_is_not_position_evidence(synth):
    result = _extract((synth.body([synth.feature(anchor="syn_label")]), "t-1"))

    feature = result.features[0]
    assert feature.point_semantics is PointSemantics.TEXT_ANCHOR
    assert feature.position_evidence_eligible_by_semantics is False
    assert TEXT_ANCHOR_NOT_POSITION_EVIDENCE in feature.warnings


@pytest.mark.parametrize("anchor", [None, "syn_unknown_value"])
def test_T_EXT_09_missing_or_unknown_semantics_is_undetermined(synth, anchor):
    result = _extract((synth.body([synth.feature(anchor=anchor)]), "t-1"))

    feature = result.features[0]
    assert feature.point_semantics is PointSemantics.UNDETERMINED
    assert feature.position_evidence_eligible_by_semantics is False
    assert POINT_SEMANTICS_UNDETERMINED in feature.hold_candidate_reasons


def test_T_EXT_09b_non_string_semantics_value_is_undetermined(synth):
    feature = synth.feature(anchor=None, extra={"syn_anchor": ["syn_feature"]})
    result = _extract((synth.body([feature]), "t-1"))

    assert result.features[0].point_semantics is PointSemantics.UNDETERMINED


def test_T_EXT_10_same_id_and_coordinates_with_different_attributes(synth):
    a = synth.feature(fid="syn-f-300", text="合成神社")
    b = synth.feature(fid="syn-f-300", text="合成別名社")
    result = _extract((synth.body([a]), "t-1"), (synth.body([b]), "t-2"))

    assert len(result.features) == 2  # まとめない
    for feature in result.features:
        assert FEATURE_ATTRIBUTE_CONFLICT in feature.hold_candidate_reasons
        assert FEATURE_ID_CONFLICT not in feature.warnings


def test_T_EXT_11_missing_id_duplicates_are_not_merged(synth):
    feature = synth.feature(fid=None)
    result = _extract((synth.body([feature]), "t-1"), (synth.body([feature]), "t-2"))

    assert len(result.features) == 2
    for item in result.features:
        assert DUPLICATE_SUSPECT in item.warnings
        assert DUPLICATE_SUSPECT in item.hold_candidate_reasons
        assert item.source_feature_id is None


@pytest.mark.parametrize(
    "raw_coordinates",
    [
        "[NaN, 30.5]",
        "[140.5, Infinity]",
        "[-Infinity, 30.5]",
        '["140.5", 30.5]',
        "[true, 30.5]",
        "[140.5, null]",
        "[140.5, 30.5, 0]",
        "[140.5]",
        '"140.5,30.5"',
        "null",
    ],
)
def test_T_EXT_12_invalid_numeric_coordinates_are_rejected(raw_coordinates):
    body = (
        '{"type": "FeatureCollection", "features": [{"type": "Feature", '
        '"geometry": {"type": "Point", "coordinates": ' + raw_coordinates + "}, "
        '"properties": {"syn_class": "syn_shrine", "syn_fid": "syn-f-400", '
        '"syn_text": "合成神社", "syn_anchor": "syn_feature"}}]}'
    ).encode("utf-8")
    result = _extract((body, "t-1"))

    assert result.features == ()
    assert [r.reason for r in result.rejected] == [COORD_INVALID]


def test_T_EXT_14_identical_features_across_tiles_are_merged_once(synth):
    feature = synth.feature(fid="syn-f-500")
    result = _extract(
        (synth.body([feature]), "t-2"),
        (synth.body([feature]), "t-1"),
        (synth.body([feature]), "t-3"),
    )

    assert len(result.features) == 1
    assert result.features[0].tile_keys == ("t-1", "t-2", "t-3")
    assert result.features[0].warnings == ()
