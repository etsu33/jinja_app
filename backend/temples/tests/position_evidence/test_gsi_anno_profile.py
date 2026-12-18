"""experimental_anno profile: synthetic, offline regression tests."""
import pytest

from temples.position_evidence.adapters import (
    GSI_ANNO_PROFILE_UNVERIFIED as OLD,
    GSI_EXPERIMENTAL_ANNO_PROFILE_V1 as PROFILE,
    SYNTHETIC_TEST_PROFILE,
    ProfileNotVerified,
    RawFeature,
    require_verified,
)
from temples.position_evidence.evidence import SourceMetadata, build_evidence_record
from temples.position_evidence.extraction import (
    COORDINATE_REFERENCE_UNVERIFIED as CRS,
    DUPLICATE_SUSPECT, FEATURE_ID_MISSING, POINT_SEMANTICS_UNDETERMINED,
    TEXT_ANCHOR_NOT_POSITION_EVIDENCE, PointSemantics, extract_shrine_features,
)
from temples.position_evidence.matching import MatchTarget, SearchStatus, match_target

MISSING = object()


def raw(value=MISSING, **extra):
    props = {"annoCtg": "建物（神社）", "knj": "合成神社", **extra}
    if value is not MISSING:
        props["arrng"] = value
    return RawFeature("synthetic", 0, "Point", [140.5, 30.5], props)


def feature(value=MISSING, **extra):
    return extract_shrine_features([raw(value, **extra)], PROFILE).features[0]


def record(value):
    f = feature(value)
    target = MatchTarget("synthetic-001", "合成神社")
    match = match_target(target, [f], search_status=SearchStatus.COMPLETE, search_scope="synthetic")
    source = SourceMetadata(source_id="synthetic", is_synthetic=False, data_version="test", retrieved_at="2026-01-01T00:00:00Z", url=None, attribution="合成")
    return build_evidence_record(target, match, source)


def test_profile_configuration():
    assert require_verified(PROFILE) is PROFILE
    assert not PROFILE.is_synthetic
    assert (PROFILE.profile_id, PROFILE.class_attr, PROFILE.shrine_class_values, PROFILE.text_attr, PROFILE.feature_id_attr, PROFILE.semantics_attr) == ("gsi-experimental-anno-dkgd-spec-v1.1", "annoCtg", frozenset({"建物（神社）"}), "knj", None, "arrng")
    assert dict(PROFILE.semantics_map) == {"1": "TEXT_ANCHOR", "2": "TEXT_ANCHOR", "3": "FEATURE_LOCATION", "4": "FEATURE_LOCATION"}
    assert PROFILE.comparison_attrs == ("annoCtg", "knj", "arrng")
    assert PROFILE.semantics_accept_int and not PROFILE.coordinate_reference_verified


@pytest.mark.parametrize("classification", ["建物（寺院）", "建物（その他）", "建物(神社)", None])
def test_classification(classification):
    result = extract_shrine_features([raw(3, annoCtg=classification), raw(3)], PROFILE)
    assert len(result.features) == 1 and result.not_shrine_count == 1


@pytest.mark.parametrize("value,expected", [(1, PointSemantics.TEXT_ANCHOR), (2, PointSemantics.TEXT_ANCHOR), (3, PointSemantics.FEATURE_LOCATION), (4, PointSemantics.FEATURE_LOCATION), ("1", PointSemantics.TEXT_ANCHOR), ("2", PointSemantics.TEXT_ANCHOR), ("3", PointSemantics.FEATURE_LOCATION), ("4", PointSemantics.FEATURE_LOCATION)])
def test_valid_semantics_and_crs(value, expected):
    f = feature(value, charG="合成")
    assert f.point_semantics is expected
    assert f.position_evidence_eligible_by_semantics is (expected is PointSemantics.FEATURE_LOCATION)
    assert (TEXT_ANCHOR_NOT_POSITION_EVIDENCE in f.warnings) is (expected is PointSemantics.TEXT_ANCHOR)
    assert CRS in f.warnings and CRS in f.hold_candidate_reasons
    assert f.coordinate_raw == (140.5, 30.5)
    r = record(value)
    assert CRS in r["hold_candidate_reasons"]
    assert r["candidates"][0]["position_evidence_eligible_by_semantics"] is (expected is PointSemantics.FEATURE_LOCATION)
    assert r["decision_scope"] == "MATERIAL_FOR_INDIVIDUAL_REVIEW_ONLY"
    def keys(value):
        if isinstance(value, dict):
            return set(value).union(*(keys(v) for v in value.values()))
        if isinstance(value, list):
            return set().union(*(keys(v) for v in value))
        return set()
    assert not {"position_status", "gate_result", "pass", "hold"} & keys(r)


@pytest.mark.parametrize("value", [True, False, 1.0, 3.0, 3.5, float("nan"), " 3", "3 ", "03", "3.0", "３", "三", "", MISSING, None, 0, 5, -1, [3], {"v": 3}])
def test_invalid_semantics(value):
    f = feature(value)
    assert f.point_semantics is PointSemantics.UNDETERMINED
    assert POINT_SEMANTICS_UNDETERMINED in f.hold_candidate_reasons
    assert CRS in f.hold_candidate_reasons
    assert CRS in record(value)["hold_candidate_reasons"]


def test_missing_id_duplicates():
    result = extract_shrine_features([raw(3), raw(3)], PROFILE)
    assert len(result.features) == 2
    for f in result.features:
        assert f.source_feature_id is None
        assert FEATURE_ID_MISSING in f.warnings and DUPLICATE_SUSPECT in f.hold_candidate_reasons


def test_existing_profiles_preserved():
    assert not SYNTHETIC_TEST_PROFILE.semantics_accept_int
    assert SYNTHETIC_TEST_PROFILE.coordinate_reference_verified
    f = extract_shrine_features([RawFeature("synthetic", 0, "Point", [140.5, 30.5], {"syn_class": "syn_shrine", "syn_anchor": 3})], SYNTHETIC_TEST_PROFILE).features[0]
    assert f.point_semantics is PointSemantics.UNDETERMINED and CRS not in f.warnings
    assert not OLD.semantics_accept_int and OLD.coordinate_reference_verified
    assert OLD.profile_id == "gsi-experimental-anno-unverified" and not OLD.verified and not OLD.is_synthetic
    assert OLD.class_attr is OLD.text_attr is OLD.feature_id_attr is OLD.semantics_attr is None
    assert not OLD.shrine_class_values and not OLD.semantics_map and not OLD.comparison_attrs
    with pytest.raises(ProfileNotVerified):
        extract_shrine_features([], OLD)


def test_missing_classification():
    item = RawFeature("synthetic", 0, "Point", [140.5, 30.5], {"knj": "合成神社", "arrng": 3})
    assert extract_shrine_features([item], PROFILE).not_shrine_count == 1
