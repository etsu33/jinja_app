"""照合と探索の状態のテスト。T-xxx は合成テストの表の ID、F01-xx は受け入れ条件 F-01。"""

from __future__ import annotations

import pytest

from temples.position_evidence.adapters import SYNTHETIC_TEST_PROFILE, GeoJsonAnnoAdapter
from temples.position_evidence.evidence import SourceMetadata, build_evidence_record
from temples.position_evidence.extraction import extract_shrine_features
from temples.position_evidence.matching import (
    MatchLabel,
    MatchTarget,
    SearchStatus,
    match_target,
    normalize_name,
)

SCOPE = "syn-scope-1"
TARGET = MatchTarget("synthetic-001", "合成神社", aliases=("合成宮",))
NEGATIVE_LABELS = {MatchLabel.NONE, MatchLabel.NO_FEATURE}
NONEXISTENCE_KEYS = {"exists", "nonexistent", "absent", "not_in_dataset", "missing_from_dataset"}


def _features(synth, specs):
    """(地物ID, 文字) の一覧から、抽出済みの神社の地物を作る（座標は少しずつずらす）。"""
    items = [
        synth.feature(fid=fid, text=text, lon=synth.lon + i * 0.001, lat=synth.lat)
        for i, (fid, text) in enumerate(specs)
    ]
    adapter = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")
    parsed = adapter.parse(synth.body(items), tile_key="t-1")
    return list(extract_shrine_features(parsed.features, SYNTHETIC_TEST_PROFILE).features)


def _match(features, status=SearchStatus.COMPLETE, target=TARGET):
    return match_target(target, features, search_status=status, search_scope=SCOPE)


def _all_keys(value):
    if isinstance(value, dict):
        for key, child in value.items():
            yield key
            yield from _all_keys(child)
    elif isinstance(value, list):
        for child in value:
            yield from _all_keys(child)


def _record(match):
    source = SourceMetadata(
        source_id="syn-source",
        is_synthetic=True,
        data_version="syn-v1",
        retrieved_at="2026-01-01T00:00:00Z",
        url=None,
        attribution="合成データ",
    )
    return build_evidence_record(TARGET, match, source)


def test_T_MAT_01_exact_match(synth):
    result = _match(_features(synth, [("syn-f-1", "合成神社"), ("syn-f-2", "合成別社")]))

    assert result.label is MatchLabel.EXACT
    assert result.feature_ids == ("syn-f-1",)
    assert result.coverage_complete is True


def test_T_MAT_02_notation_difference_only(synth):
    target = MatchTarget("synthetic-002", "ＳＹＮ 合成神社")
    features = _features(synth, [("syn-f-1", "  SYN　　合成神社 ")])

    assert normalize_name("ＳＹＮ 合成神社") == normalize_name("  SYN　　合成神社 ")
    assert _match(features, target=target).label is MatchLabel.EXACT


def test_T_MAT_02b_dash_variants_are_unified_but_prolonged_mark_is_kept():
    assert normalize_name("合成−神社") == normalize_name("合成-神社")
    assert normalize_name("合成－神社") == normalize_name("合成-神社")
    assert normalize_name("合成ー神社") != normalize_name("合成-神社")


def test_T_MAT_02c_interior_space_is_not_removed(synth):
    # Stage 1 は連続する空白を整理するだけで、語の間の空白を消さない
    features = _features(synth, [("syn-f-1", "合成 神社")])
    assert _match(features).label is MatchLabel.NONE


def test_T_MAT_04_multiple_official_name_matches_are_ambiguous(synth):
    result = _match(_features(synth, [("syn-f-1", "合成神社"), ("syn-f-2", "合成神社")]))

    assert result.label is MatchLabel.AMBIGUOUS
    assert result.feature_ids == ("syn-f-1", "syn-f-2")


def test_T_MAT_05_no_match_and_no_partial_match(synth):
    target = MatchTarget("synthetic-003", "合成八幡")
    result = _match(_features(synth, [("syn-f-1", "合成八幡宮")]), target=target)

    assert result.label is MatchLabel.NONE
    assert result.features == ()


def test_T_MAT_06_no_shrine_feature(synth):
    result = _match([])
    assert result.label is MatchLabel.NO_FEATURE


def test_T_MAT_07_official_and_alias_conflict_is_ambiguous(synth):
    result = _match(_features(synth, [("syn-f-A", "合成神社"), ("syn-f-B", "合成宮")]))

    assert result.label is MatchLabel.AMBIGUOUS  # 正式名を優先しない
    assert set(result.feature_ids) == {"syn-f-A", "syn-f-B"}


def test_T_MAT_07b_single_alias_match_is_candidate(synth):
    result = _match(_features(synth, [("syn-f-B", "合成宮")]))
    assert result.label is MatchLabel.CANDIDATE


def test_T_MAT_08_same_feature_matching_official_and_alias_counts_once(synth):
    target = MatchTarget("synthetic-004", "合成神社", aliases=("合成神社", "合成 神社 "))
    result = _match(_features(synth, [("syn-f-1", "合成神社")]), target=target)

    assert result.label is MatchLabel.EXACT
    assert result.feature_ids == ("syn-f-1",)


def test_T_MAT_09_no_feature_means_searched_scope_only(synth):
    result = _match([])
    record = _record(result)

    assert result.label is MatchLabel.NO_FEATURE
    assert result.search_scope == SCOPE
    assert result.search_status is SearchStatus.COMPLETE
    assert record["search_scope"] == SCOPE
    assert record["search_status"] == "COMPLETE"
    assert record["result_scope_note"] == "SEARCHED_SCOPE_ONLY"
    assert not NONEXISTENCE_KEYS & set(_all_keys(record))


def test_T_MAT_10_none_means_searched_scope_only(synth):
    result = _match(_features(synth, [("syn-f-1", "合成別社")]))
    record = _record(result)

    assert result.label is MatchLabel.NONE
    assert record["search_scope"] == SCOPE
    assert record["match"]["reason"] == "NO_NAME_MATCH_IN_SEARCHED_SCOPE"
    assert not NONEXISTENCE_KEYS & set(_all_keys(record))


def test_T_MAT_11_incomplete_search_is_never_no_feature(synth):
    result = _match([], status=SearchStatus.INCOMPLETE)

    assert result.label is MatchLabel.SEARCH_INCOMPLETE
    assert result.coverage_complete is False


# ---- 受け入れ条件 F-01（探索の完了と照合の結果を分ける）----


def test_F01_01_search_status_is_mandatory(synth):
    with pytest.raises(TypeError):
        match_target(TARGET, [], search_scope=SCOPE)  # type: ignore[call-arg]


@pytest.mark.parametrize("status", ["COMPLETE", None, 1])
def test_F01_02_search_status_must_be_enum(status):
    with pytest.raises(TypeError):
        match_target(TARGET, [], search_status=status, search_scope=SCOPE)  # type: ignore[arg-type]


@pytest.mark.parametrize("scope", ["", "   ", None])
def test_F01_03_search_scope_is_mandatory(scope):
    with pytest.raises((TypeError, ValueError)):
        match_target(TARGET, [], search_status=SearchStatus.COMPLETE, search_scope=scope)  # type: ignore[arg-type]


def test_F01_04_complete_with_404_without_match_is_incomplete(synth):
    result = _match(_features(synth, [("syn-f-1", "合成別社")]), SearchStatus.COMPLETE_WITH_404)

    assert result.label is MatchLabel.SEARCH_INCOMPLETE
    assert result.provisional_label is None
    assert result.features == ()


def test_F01_05_complete_with_404_without_features_is_incomplete():
    result = _match([], SearchStatus.COMPLETE_WITH_404)

    assert result.label is MatchLabel.SEARCH_INCOMPLETE
    assert result.reason == "NO_MATCH_BUT_COVERAGE_HAS_404"


def test_F01_06_complete_with_404_keeps_only_provisional_candidates(synth):
    result = _match(_features(synth, [("syn-f-1", "合成神社")]), SearchStatus.COMPLETE_WITH_404)

    assert result.label is MatchLabel.SEARCH_INCOMPLETE
    assert result.provisional_label is MatchLabel.EXACT
    assert result.feature_ids == ("syn-f-1",)
    assert result.coverage_complete is False


def test_F01_07_evidence_marks_provisional_candidates_and_incomplete_coverage(synth):
    result = _match(_features(synth, [("syn-f-1", "合成神社")]), SearchStatus.COMPLETE_WITH_404)
    record = _record(result)

    assert record["match"]["label"] == "SEARCH_INCOMPLETE"
    assert record["match"]["provisional_label"] == "EXACT"
    assert record["match"]["candidates_are_provisional"] is True
    assert record["coverage_complete"] is False
    assert "SEARCH_INCOMPLETE" in record["hold_candidate_reasons"]
    assert len(record["candidates"]) == 1


def test_F01_08_incomplete_search_drops_candidates(synth):
    result = _match(_features(synth, [("syn-f-1", "合成神社")]), SearchStatus.INCOMPLETE)

    assert result.label is MatchLabel.SEARCH_INCOMPLETE
    assert result.features == ()
    assert result.provisional_label is None


@pytest.mark.parametrize("status", [SearchStatus.INCOMPLETE, SearchStatus.COMPLETE_WITH_404])
@pytest.mark.parametrize(
    "specs",
    [
        [],
        [("syn-f-1", "合成別社")],
        [("syn-f-1", "合成神社")],
        [("a", "合成神社"), ("b", "合成宮")],
    ],
)
def test_F01_09_never_negative_when_coverage_is_not_complete(synth, status, specs):
    result = _match(_features(synth, specs), status)

    assert result.label not in NEGATIVE_LABELS
    assert result.coverage_complete is False


def test_F01_10_complete_search_reports_complete_coverage(synth):
    assert _match([]).coverage_complete is True
