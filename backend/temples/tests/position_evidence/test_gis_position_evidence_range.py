"""Range Resolver を GeoDjango の幾何（管理コマンドの GeosRegion）で確かめるテスト。

ファイル名が test_gis_ で始まるので、GIS を無効にした実行（DISABLE_GIS_FOR_TESTS=1）では
収集されない。GIS を有効にした CI（backend-integration）でだけ動く。

このファイルは幾何のライブラリを直接読み込まない（Phase 1A の T-SAF-14 がテストファイルの
先頭の文字列を調べるため）。幾何は管理コマンドの make_geos_region から使う。
ID は Phase 1B の合成テストの表の ID。
"""

from __future__ import annotations

import io
import json

from django.core.management import call_command

from temples.management.commands import position_evidence_offline as cmd
from temples.position_evidence.acquisition import (
    PLAN_SOURCE_RANGE,
    FakeTransport,
    RequestBudget,
    TilePlan,
    TransportResponse,
    assemble_evidence,
    run_acquisition,
)
from temples.position_evidence.adapters import SYNTHETIC_TEST_PROFILE, GeoJsonAnnoAdapter
from temples.position_evidence.evidence import SourceMetadata
from temples.position_evidence.extraction import extract_shrine_features
from temples.position_evidence.matching import MatchLabel, MatchTarget, SearchStatus, match_target
from temples.position_evidence.range_resolver import (
    RANGE_EMPTY,
    RANGE_INVALID,
    RANGE_OK,
    RANGE_OUT_OF_BOUNDS,
    RANGE_TOO_LARGE,
    filter_features_in_range,
    region_feature_filter,
    resolve_range,
)
from temples.position_evidence.tiles import TileKey

A = TileKey(15, 29172, 13466)
B = TileKey(15, 29173, 13466)
C = TileKey(15, 29174, 13466)
D = TileKey(15, 29172, 13467)
B_SOUTH = TileKey(15, 29173, 13467)
ADAPTER = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")
RECT_AB = (
    "POLYGON ((140.495 30.497, 140.512 30.497, 140.512 30.504, 140.495 30.504, 140.495 30.497))"
)


def _region(wkt, srid=4326):
    return cmd.make_geos_region(wkt, srid)


def _features(synth, specs):
    items = [synth.feature(fid=fid, text=text, lon=lon, lat=lat) for fid, text, lon, lat in specs]
    parsed = ADAPTER.parse(synth.body(items), tile_key=str(A))
    return list(extract_shrine_features(parsed.features, SYNTHETIC_TEST_PROFILE).features)


def test_T_RNG_01_two_by_two_tiles_in_order():
    region = _region(
        "POLYGON ((140.500 30.490, 140.510 30.490, 140.510 30.500, 140.500 30.500, 140.500 30.490))"
    )
    result = resolve_range(region, zoom=15, max_tiles=4)
    assert result.status == RANGE_OK
    assert result.tiles == (A, D, B, B_SOUTH)


def test_T_RNG_03_latitude_out_of_bounds():
    region = _region("POLYGON ((140.0 85.0, 140.1 85.0, 140.1 86.0, 140.0 86.0, 140.0 85.0))")
    assert resolve_range(region, zoom=15, max_tiles=10).status == RANGE_OUT_OF_BOUNDS


def test_T_RNG_04_bbox_over_limit():
    region = _region(
        "POLYGON ((140.500 30.490, 140.520 30.490, 140.520 30.510, 140.500 30.510, 140.500 30.490))"
    )
    result = resolve_range(region, zoom=15, max_tiles=4)
    assert result.status == RANGE_TOO_LARGE
    assert result.bbox_tile_count == 9


def test_T_RNG_05_invalid_regions():
    bowtie = "POLYGON ((140.50 30.49, 140.51 30.50, 140.51 30.49, 140.50 30.50, 140.50 30.49))"
    assert resolve_range(_region(bowtie), zoom=15, max_tiles=10).status == RANGE_INVALID
    assert resolve_range(_region(RECT_AB, None), zoom=15, max_tiles=10).status == RANGE_INVALID
    assert resolve_range(_region(RECT_AB, 3857), zoom=15, max_tiles=10).status == RANGE_INVALID
    assert resolve_range(_region("POLYGON EMPTY"), zoom=15, max_tiles=10).status == RANGE_EMPTY


def test_T_RNG_06_vertex_order_does_not_change_tiles():
    reversed_ring = (
        "POLYGON ((140.495 30.497, 140.495 30.504, 140.512 30.504, 140.512 30.497, 140.495 30.497))"
    )
    first = resolve_range(_region(RECT_AB), zoom=15, max_tiles=10)
    second = resolve_range(_region(reversed_ring), zoom=15, max_tiles=10)
    assert first.tiles == second.tiles == (A, B)


def test_T_RNG_07_point_on_region_boundary_is_inside(synth):
    features = _features(synth, [("syn-g-1", "合成神社", 140.495, 30.5)])
    assert len(filter_features_in_range(features, _region(RECT_AB))) == 1


def test_T_RNG_08_point_just_outside_is_excluded(synth):
    features = _features(synth, [("syn-g-1", "合成神社", 140.4949, 30.5)])
    assert filter_features_in_range(features, _region(RECT_AB)) == []


def test_T_MAT_03_same_name_outside_region_is_not_matched(synth):
    features = _features(
        synth,
        [("syn-g-1", "合成神社", 140.4949, 30.5), ("syn-g-2", "合成別社", 140.51, 30.5)],
    )
    inside = filter_features_in_range(features, _region(RECT_AB))
    match = match_target(
        MatchTarget("synthetic-001", "合成神社"),
        inside,
        search_status=SearchStatus.COMPLETE,
        search_scope="syn-scope",
    )
    assert match.label is MatchLabel.NONE


def test_GIS_01_multipolygon():
    region = _region(
        "MULTIPOLYGON (((140.495 30.499, 140.497 30.499, 140.497 30.501, 140.495 30.501, "
        "140.495 30.499)), ((140.520 30.499, 140.522 30.499, 140.522 30.501, 140.520 30.501, "
        "140.520 30.499)))"
    )
    result = resolve_range(region, zoom=15, max_tiles=10)
    assert result.status == RANGE_OK
    assert result.tiles == (A, C)


def test_GIS_02_huge_region_is_rejected_before_enumeration():
    region = _region("POLYGON ((122 20, 154 20, 154 46, 122 46, 122 20))")
    calls = []
    original = region.intersects_bounds

    def counting(*args):
        calls.append(args)
        return original(*args)

    region.intersects_bounds = counting  # type: ignore[method-assign]
    result = resolve_range(region, zoom=15, max_tiles=100)
    assert result.status == RANGE_TOO_LARGE
    assert calls == []


def test_GIS_03_tile_touching_only_at_edge_is_included():
    east = 140.504150390625  # B の西端（ズーム15で正確に表せる値）
    region = _region(
        f"POLYGON ((140.500 30.499, {east} 30.499, {east} 30.501, 140.500 30.501, 140.500 30.499))"
    )
    assert resolve_range(region, zoom=15, max_tiles=10).tiles == (A, B)


def test_GIS_04_thin_region_selects_fewer_tiles_than_bbox():
    region = _region(
        "POLYGON ((140.494 30.487, 140.4945 30.487, 140.525 30.514, 140.5245 30.514, 140.494 30.487))"
    )
    result = resolve_range(region, zoom=15, max_tiles=20)
    assert result.status == RANGE_OK
    assert len(result.tiles) < result.bbox_tile_count
    assert list(result.tiles) == sorted(result.tiles)


def test_GIS_05_longitude_180_is_out_of_bounds():
    region = _region("POLYGON ((179.9 0, 180 0, 180 1, 179.9 1, 179.9 0))")
    assert resolve_range(region, zoom=15, max_tiles=10).status == RANGE_OUT_OF_BOUNDS


def test_GIS_06_command_region_scenario():
    out = io.StringIO()
    call_command("position_evidence_offline", "--scenario", "pe1b_scenario_region.json", stdout=out)
    record = json.loads(out.getvalue())["evidence"]
    assert record["acquisition"]["plan_source"] == PLAN_SOURCE_RANGE
    assert record["acquisition"]["tiles_planned"] == 2
    assert record["match"]["label"] == "EXACT"


def test_F01I_08_region_plan_end_to_end(synth):
    region = _region(RECT_AB)
    result = resolve_range(region, zoom=15, max_tiles=10)
    plan = TilePlan.create(
        "syn-scope-region", result.tiles, plan_source=PLAN_SOURCE_RANGE, region_wkt=region.wkt()
    )
    inside = synth.body([synth.feature(fid="syn-g-1", text="合成神社", lon=140.5, lat=30.5)])
    outside = synth.body([synth.feature(fid="syn-g-2", text="合成神社", lon=140.513, lat=30.5)])
    transport = FakeTransport(
        {str(A): [TransportResponse(200, inside)], str(B): [TransportResponse(200, outside)]}
    )
    outcome = run_acquisition(
        run_id="syn-run-region",
        created_at="2026-01-01T00:00:00Z",
        adapter=ADAPTER,
        target=MatchTarget("synthetic-001", "合成神社"),
        plan=plan,
        budget=RequestBudget(
            max_http_requests=10, max_bytes=1_000_000, max_retries_total=1, max_tiles=10
        ),
        transport=transport,
    )
    source = SourceMetadata(
        "syn-source", True, "syn-v1", "2026-01-01T00:00:00Z", None, "合成データ"
    )
    match, record = assemble_evidence(
        outcome.state, ADAPTER, source, feature_filter=region_feature_filter(region)
    )
    # 区域の外の同名の地物は除かれるので、区域内の1件だけで EXACT
    assert match.label is MatchLabel.EXACT
    assert match.feature_ids == ("syn-g-1",)
    assert record["search_scope"] == plan.search_scope
