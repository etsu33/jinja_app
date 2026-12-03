"""Phase 1B の取得の制御・再開・タイルの計算・F-01 の結合のテスト（GIS を使わない）。

テスト名の ID は Phase 1B の合成テストの表（G_phase1b_synthetic_test_matrix.csv）の ID。
RNGF-xx は、幾何のライブラリを使わない区域（矩形の偽物）で Range Resolver の論理を確かめる追加のテスト。
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from temples.position_evidence import acquisition as acq
from temples.position_evidence.acquisition import (
    REQUIRED_RETENTION_FOR_RESUME,
    BudgetLedger,
    FakeTransport,
    RequestBudget,
    RunRejection,
    RunStateStore,
    StateWriteError,
    StopReason,
    TilePlan,
    TileRecord,
    TileState,
    TransportConnectionError,
    TransportResponse,
    TransportTimeout,
    assemble_evidence,
    attach_acquisition_summary,
    canonical_json,
    parse_result_from_dict,
    parse_result_to_dict,
    resume_acquisition,
    run_acquisition,
    sha256_hex,
)
from temples.position_evidence.adapters import (
    GSI_ANNO_PROFILE_UNVERIFIED,
    SYNTHETIC_TEST_PROFILE,
    FieldProfile,
    GeoJsonAnnoAdapter,
    ProfileNotVerified,
)
from temples.position_evidence.evidence import RetentionPolicy, SourceMetadata
from temples.position_evidence.matching import MatchLabel, MatchTarget, SearchStatus
from temples.position_evidence.range_resolver import (
    RANGE_EMPTY,
    RANGE_INVALID,
    RANGE_OK,
    RANGE_OUT_OF_BOUNDS,
    RANGE_TOO_LARGE,
    resolve_range,
)
from temples.position_evidence.tiles import (
    TileError,
    TileKey,
    lonlat_to_tile,
    tile_bounds,
)

A = TileKey(15, 29172, 13466)
B = TileKey(15, 29173, 13466)
C = TileKey(15, 29174, 13466)
D = TileKey(15, 29172, 13467)
E = TileKey(15, 29175, 13466)  # A・B・C と同じ行で、計画の順が A < B < C < E になる
ADAPTER = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")
TARGET = MatchTarget("synthetic-001", "合成神社", ("合成宮",))
SOURCE = SourceMetadata(
    source_id="syn-source",
    is_synthetic=True,
    data_version="syn-v1",
    retrieved_at="2026-01-01T00:00:00Z",
    url=None,
    attribution="合成データ",
)
FULL_RETENTION = RetentionPolicy(allowed=frozenset(REQUIRED_RETENTION_FOR_RESUME))
CREATED = "2026-01-01T00:00:00Z"


def _budget(**overrides) -> RequestBudget:
    values = dict(max_http_requests=10, max_bytes=1_000_000, max_retries_total=2, max_tiles=10)
    values.update(overrides)
    return RequestBudget(**values)


def _plan(*tiles: TileKey) -> TilePlan:
    return TilePlan.create("syn-scope", tiles)


@pytest.fixture
def bodies(synth):
    """タイルごとの合成の本文。"""
    return {
        "shrine": synth.body(
            [synth.feature(fid="syn-b-001", text="合成神社", lon=140.5, lat=30.5)]
        ),
        "other": synth.body(
            [synth.feature(fid="syn-b-002", text="合成別社", lon=140.51, lat=30.5)]
        ),
        "nonshrine": synth.body(
            [
                synth.feature(
                    fid="syn-b-003", text="合成の注記", cls="syn_other", lon=140.52, lat=30.5
                )
            ]
        ),
        "broken": b'{"type": "FeatureCollection", "features": [',
        "empty": b"",
        "invalid_feature": synth.body([{"type": "Feature", "geometry": None, "properties": {}}]),
        "bad_coord_shrine": synth.body(
            [synth.feature(fid="syn-b-004", text="合成社", coordinates=[200.0, 30.5])]
        ),
        "nan_shrine": (
            b'{"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": '
            b'{"type": "Point", "coordinates": [NaN, 30.5]}, "properties": {"syn_class": '
            b'"syn_shrine", "syn_fid": "syn-b-005", "syn_text": "x", "syn_anchor": "syn_feature"}}]}'
        ),
    }


def ok(body: bytes) -> TransportResponse:
    return TransportResponse(200, body)


def _run(script, tiles, *, budget=None, store=None, retention=None, run_id="syn-run-1", **kw):
    transport = FakeTransport({str(k): v for k, v in script.items()})
    outcome = run_acquisition(
        run_id=run_id,
        created_at=CREATED,
        adapter=ADAPTER,
        target=TARGET,
        plan=_plan(*tiles),
        budget=budget or _budget(),
        transport=transport,
        retention=retention,
        state_store=store,
        **kw,
    )
    return outcome, transport


def _resume(
    script, tiles, *, store, budget=None, run_id="syn-run-1", adapter=ADAPTER, target=TARGET
):
    transport = FakeTransport({str(k): v for k, v in script.items()})
    outcome = resume_acquisition(
        run_id=run_id,
        adapter=adapter,
        target=target,
        plan=_plan(*tiles),
        budget=budget or _budget(),
        transport=transport,
        retention=FULL_RETENTION,
        state_store=store,
    )
    return outcome, transport


def _states(outcome) -> dict[str, str]:
    return {key: rec.state.value for key, rec in outcome.state.tiles.items()}


# ---- タイルの計算 ----


def test_TILE_01_only_zoom_15_is_allowed():
    for zoom in (14, 16):
        with pytest.raises(TileError):
            lonlat_to_tile(140.5, 30.5, zoom)
        with pytest.raises(TileError):
            TileKey(zoom, 0, 0)


@pytest.mark.parametrize(
    "lon,lat",
    [(180.0, 30.0), (140.0, 85.06), (140.0, -85.0511287798), (float("nan"), 30.0), (True, 30.0)],
)
def test_TILE_02_lonlat_out_of_range_is_rejected(lon, lat):
    with pytest.raises(TileError):
        lonlat_to_tile(lon, lat, 15)


def test_TILE_03_round_trip_of_north_west_corner():
    for tile in (A, B, C, D, TileKey(15, 0, 0), TileKey(15, 32767, 32767)):
        west, _south, _east, north = tile_bounds(tile)
        if north > 85.0511287798:
            north = 85.0511287798
        assert lonlat_to_tile(west, north, 15) == tile


def test_TILE_04_string_form():
    assert str(A) == "15/29172/13466"
    assert TileKey.from_string("15/29172/13466") == A
    for bad in ("15/29172", "15/-1/0", "x/y/z", "15/32768/0", 15):
        with pytest.raises(TileError):
            TileKey.from_string(bad)  # type: ignore[arg-type]


def test_T_RNG_02_tile_boundary_is_west_and_north_inclusive():
    west_b, south_b, _east_b, north_b = tile_bounds(B)
    # 経度の境界（ズーム15で正確に表せる値）は東側のタイル（その線を西端とするタイル）に属する
    assert lonlat_to_tile(west_b, 30.5, 15) == B
    # 北端の緯度は、そのタイルに属する（往復で確かめる）
    assert lonlat_to_tile(140.51, north_b, 15).y == B.y
    # 南端の緯度は、南のタイルに属する
    assert lonlat_to_tile(140.51, south_b, 15).y == B.y + 1


def test_T_EXT_13_point_on_tile_edge_is_assigned_to_one_tile():
    west_b = tile_bounds(B)[0]
    assert lonlat_to_tile(west_b, 30.5, 15) == B
    assert lonlat_to_tile(west_b - 1e-6, 30.5, 15) == A


# ---- Range Resolver の論理（矩形の偽物の区域。幾何のライブラリを使わない）----


class FakeRect:
    """矩形の区域の偽物（RegionLike）。交差の判定の回数を数える。"""

    def __init__(
        self,
        west,
        south,
        east,
        north,
        *,
        srid=4326,
        geom_type="Polygon",
        empty=False,
        valid=True,
        deny=(),
    ):
        self.box = (west, south, east, north)
        self._srid, self._type, self._empty, self._valid = srid, geom_type, empty, valid
        self.deny = set(deny)
        self.intersect_calls = 0

    @property
    def srid(self):
        return self._srid

    @property
    def geom_type(self):
        return self._type

    def is_empty(self):
        return self._empty

    def is_valid(self):
        return self._valid

    def extent(self):
        return self.box

    def intersects_bounds(self, west, south, east, north):
        self.intersect_calls += 1
        w, s, e, n = self.box
        hit = not (east < w or west > e or north < s or south > n)
        return hit and (round(west, 9), round(north, 9)) not in self.deny

    def covers_lonlat(self, lon, lat):
        w, s, e, n = self.box
        return w <= lon <= e and s <= lat <= n

    def wkt(self):
        return "FAKE(%s)" % (self.box,)


def test_RNGF_01_bbox_precheck_rejects_before_enumeration():
    region = FakeRect(122.0, 20.0, 154.0, 46.0)
    result = resolve_range(region, zoom=15, max_tiles=100)
    assert result.status == RANGE_TOO_LARGE
    assert result.bbox_tile_count > 100
    assert region.intersect_calls == 0


def test_RNGF_02_only_intersecting_tiles_in_order():
    region = FakeRect(140.495, 30.490, 140.512, 30.504)
    deny = {(round(tile_bounds(D)[0], 9), round(tile_bounds(D)[3], 9))}
    region.deny = deny
    result = resolve_range(region, zoom=15, max_tiles=4)
    assert result.status == RANGE_OK
    assert result.bbox_tile_count == 4
    assert result.tiles == (A, B, TileKey(15, 29173, 13467))


@pytest.mark.parametrize(
    "kwargs,status",
    [
        ({"srid": None}, RANGE_INVALID),
        ({"srid": 3857}, RANGE_INVALID),
        ({"geom_type": "LineString"}, RANGE_INVALID),
        ({"empty": True}, RANGE_EMPTY),
        ({"valid": False}, RANGE_INVALID),
    ],
)
def test_RNGF_03_region_validation(kwargs, status):
    region = FakeRect(140.495, 30.497, 140.512, 30.504, **kwargs)
    assert resolve_range(region, zoom=15, max_tiles=10).status == status


@pytest.mark.parametrize("box", [(179.9, 0.0, 180.0, 1.0), (140.0, 85.0, 140.1, 86.0)])
def test_RNGF_04_extent_out_of_bounds(box):
    assert resolve_range(FakeRect(*box), zoom=15, max_tiles=10).status == RANGE_OUT_OF_BOUNDS


# ---- 取得の制御（F-02）----

_RATE_HEADERS = TransportResponse(429, b"", retry_after="120")


def _scenarios(b):
    """成果物 B の状態遷移表のシナリオ：(名前, 応答, タイル, 予算, 期待するタイルの状態, 停止, 呼び出し回数)。"""
    return [
        (
            "S04",
            {A: [ok(b["shrine"])]},
            (A, B),
            _budget(max_http_requests=1),
            {A: "FETCHED_OK", B: "NOT_ATTEMPTED"},
            StopReason.BUDGET_EXHAUSTED,
            1,
        ),
        (
            "S05",
            {A: [ok(b["shrine"])]},
            (A,),
            _budget(),
            {A: "FETCHED_OK"},
            StopReason.COMPLETED,
            1,
        ),
        (
            "S06",
            {A: [ok(b["broken"])], B: [ok(b["other"])]},
            (A, B),
            _budget(),
            {A: "PARSE_FAILED", B: "FETCHED_OK"},
            StopReason.COMPLETED,
            2,
        ),
        (
            "S07",
            {A: [ok(b["shrine"])]},
            (A, B),
            _budget(max_bytes=10),
            {A: "BUDGET_EXCEEDED_AFTER_RECEIPT", B: "NOT_ATTEMPTED"},
            StopReason.BUDGET_EXHAUSTED,
            1,
        ),
        (
            "S08",
            {A: [ok(b["shrine"])]},
            (A, B),
            _budget(max_bytes=len(b["shrine"])),
            {A: "FETCHED_OK", B: "NOT_ATTEMPTED"},
            StopReason.BUDGET_EXHAUSTED,
            1,
        ),
        (
            "S09",
            {A: [TransportResponse(404)], B: [ok(b["other"])]},
            (A, B),
            _budget(),
            {A: "HTTP_404", B: "FETCHED_OK"},
            StopReason.COMPLETED,
            2,
        ),
        (
            "S10",
            {A: [_RATE_HEADERS]},
            (A, B),
            _budget(),
            {A: "HTTP_ERROR", B: "NOT_ATTEMPTED"},
            StopReason.RATE_STOPPED,
            1,
        ),
        (
            "S10b",
            {A: [TransportResponse(503)]},
            (A, B),
            _budget(),
            {A: "HTTP_ERROR", B: "NOT_ATTEMPTED"},
            StopReason.RATE_STOPPED,
            1,
        ),
        (
            "S11",
            {A: [TransportResponse(500)]},
            (A, B),
            _budget(),
            {A: "HTTP_ERROR", B: "NOT_ATTEMPTED"},
            StopReason.SERVER_ERROR,
            1,
        ),
        (
            "S12",
            {A: [TransportResponse(403)]},
            (A, B),
            _budget(),
            {A: "HTTP_ERROR", B: "NOT_ATTEMPTED"},
            StopReason.UNEXPECTED_HTTP_STATUS,
            1,
        ),
        (
            "S13",
            {A: [TransportTimeout(), ok(b["shrine"])]},
            (A,),
            _budget(),
            {A: "FETCHED_OK"},
            StopReason.COMPLETED,
            2,
        ),
        (
            "S14a",
            {A: [TransportTimeout(), TransportConnectionError()]},
            (A, B),
            _budget(),
            {A: "INTERRUPTED", B: "NOT_ATTEMPTED"},
            StopReason.TRANSPORT_ERROR,
            2,
        ),
        (
            "S14b",
            {A: [TransportTimeout()]},
            (A, B),
            _budget(max_http_requests=1),
            {A: "INTERRUPTED", B: "NOT_ATTEMPTED"},
            StopReason.BUDGET_EXHAUSTED,
            1,
        ),
    ]


def test_F02_01_state_transition_table(bodies):
    for name, script, tiles, budget, expected, stop, calls in _scenarios(bodies):
        outcome, transport = _run(script, tiles, budget=budget)
        assert _states(outcome) == {str(k): v for k, v in expected.items()}, name
        assert outcome.state.stop_reason is stop, name
        assert acq._stop_state_consistent(stop, outcome.state.tiles.values()), name
        assert len(transport.calls) == calls == outcome.state.ledger.http_requests, name


def test_F02_02_no_send_after_stop(bodies):
    for name, script, tiles, budget, _expected, _stop, _calls in _scenarios(bodies):
        outcome, transport = _run(script, tiles, budget=budget)
        stopped_tiles = [
            k for k, v in outcome.state.tiles.items() if v.state is TileState.NOT_ATTEMPTED
        ]
        assert not set(stopped_tiles) & set(transport.calls), name


def test_F02_03_server_error(bodies):
    outcome, _ = _run({A: [TransportResponse(502)]}, (A,))
    assert outcome.state.stop_reason is StopReason.SERVER_ERROR
    assert outcome.state.tiles[str(A)].http_status == 502


@pytest.mark.parametrize("status", [403, 410, 302, 204, 304])
def test_F02_04_unexpected_http_status(status):
    outcome, transport = _run({A: [TransportResponse(status)]}, (A, B))
    assert outcome.state.tiles[str(A)].state is TileState.HTTP_ERROR
    assert outcome.state.stop_reason is StopReason.UNEXPECTED_HTTP_STATUS
    assert transport.calls == [str(A)]


def test_F02_05_empty_body_is_parse_failed(bodies):
    outcome, _ = _run({A: [ok(bodies["empty"])], B: [ok(bodies["other"])]}, (A, B))
    assert outcome.state.tiles[str(A)].state is TileState.PARSE_FAILED
    assert outcome.state.stop_reason is StopReason.COMPLETED


def test_F02_06_empty_plan_is_rejected_before_run():
    with pytest.raises(RunRejection) as exc:
        TilePlan.create("syn-scope", [])
    assert exc.value.code == acq.EMPTY_PLAN


def test_F02_07_plan_larger_than_tile_budget_is_rejected():
    transport = FakeTransport({})
    with pytest.raises(RunRejection) as exc:
        run_acquisition(
            run_id="syn-run-1",
            created_at=CREATED,
            adapter=ADAPTER,
            target=TARGET,
            plan=_plan(A, B, C),
            budget=_budget(max_tiles=2),
            transport=transport,
        )
    assert exc.value.code == acq.PLAN_TOO_LARGE
    assert transport.calls == []


def test_F02_08_unverified_profile_is_rejected_before_any_call():
    with pytest.raises(ProfileNotVerified):
        GeoJsonAnnoAdapter(GSI_ANNO_PROFILE_UNVERIFIED, source_id="gsi")


def test_F02_09_budget_exhausted_before_retry(bodies):
    outcome, transport = _run(
        {A: [TransportTimeout(), ok(bodies["shrine"])]}, (A,), budget=_budget(max_http_requests=1)
    )
    assert outcome.state.tiles[str(A)].state is TileState.INTERRUPTED
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert len(transport.calls) == 1


def test_F02_10_completed_run_can_still_be_incomplete_search(bodies):
    outcome, _ = _run({A: [ok(bodies["broken"])], B: [ok(bodies["shrine"])]}, (A, B))
    assert outcome.state.stop_reason is StopReason.COMPLETED
    match, _record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.search_status is SearchStatus.INCOMPLETE
    assert match.label is MatchLabel.SEARCH_INCOMPLETE


def test_F02_11_ledger_invariants_hold_in_every_scenario(bodies):
    for name, script, tiles, budget, _e, _s, _c in _scenarios(bodies):
        outcome, _ = _run(script, tiles, budget=budget)
        assert outcome.state.ledger.invariant_violations(budget) == [], name


class _FailingStore(RunStateStore):
    def __init__(self, directory, fail_after):
        super().__init__(directory)
        self.writes = 0
        self.fail_after = fail_after

    def append(self, state):
        self.writes += 1
        if self.writes > self.fail_after:
            raise StateWriteError("合成の書き込み失敗")
        super().append(state)


def test_F02_12_state_write_failure_stops_without_sending(bodies, tmp_path):
    store = _FailingStore(tmp_path, fail_after=3)  # 開始・A の予約・A の結果 まで書ける
    outcome, transport = _run(
        {A: [ok(bodies["shrine"])], B: [ok(bodies["other"])]},
        (A, B),
        store=store,
        retention=FULL_RETENTION,
    )
    assert outcome.state.stop_reason is StopReason.STATE_INVALID
    assert transport.calls == [str(A)]
    assert outcome.state.tiles[str(B)].state is TileState.NOT_ATTEMPTED


# ---- 予算（T-ACQ）----


def test_T_ACQ_01_http_request_budget(bodies):
    script = {k: [ok(bodies["nonshrine"])] for k in (A, B, C, E)}
    outcome, transport = _run(
        script, (A, B, C, E), budget=_budget(max_http_requests=3, max_tiles=4)
    )
    assert len(transport.calls) == 3
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert outcome.state.tiles[str(E)].state is TileState.NOT_ATTEMPTED


def test_T_ACQ_02_bytes_exceeded_after_receipt(synth):
    small = synth.body([])
    big = synth.body([synth.feature(fid=f"syn-x-{i}", text="合成神社") for i in range(10)])
    limit = len(small) + len(big) - 1
    script = {A: [ok(small)], B: [ok(big)], C: [ok(small)]}
    outcome, transport = _run(script, (A, B, C), budget=_budget(max_bytes=limit))
    assert outcome.state.tiles[str(B)].state is TileState.BUDGET_EXCEEDED_AFTER_RECEIPT
    assert outcome.state.tiles[str(B)].parse_result is None
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert str(C) not in transport.calls
    assert outcome.state.ledger.bytes_received == len(small) + len(big)


def test_T_ACQ_03_retry_budget(bodies):
    outcome, transport = _run(
        {A: [TransportTimeout(), TransportTimeout()]}, (A,), budget=_budget(max_retries_total=1)
    )
    assert outcome.state.ledger.retries == 1
    assert outcome.state.tiles[str(A)].state is TileState.INTERRUPTED
    assert outcome.state.stop_reason is StopReason.TRANSPORT_ERROR


def test_T_ACQ_04_ledger_breakdown(bodies):
    script = {k: [ok(bodies["nonshrine"])] for k in (A, B, C)}
    outcome, _ = _run(script, (A, B, C))
    ledger = outcome.state.ledger
    assert (ledger.tile_get, ledger.retry, ledger.http_requests) == (3, 0, 3)
    assert (ledger.range_get, ledger.index_get) == (0, 0)
    assert ledger.invariant_violations(_budget()) == []


def test_T_ACQ_05_partial_404(bodies):
    outcome, _ = _run({A: [TransportResponse(404)], B: [ok(bodies["other"])]}, (A, B))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert outcome.state.tiles[str(A)].state is TileState.HTTP_404
    assert match.search_status is SearchStatus.COMPLETE_WITH_404
    assert record["acquisition"]["tiles_404"] == 1


@pytest.mark.parametrize("status", [429, 503])
def test_T_ACQ_06_07_rate_limit_stops_without_waiting(bodies, status):
    sleeps = []
    response = TransportResponse(status, b"", retry_after="120")
    outcome, transport = _run(
        {A: [ok(bodies["shrine"])], B: [response]}, (A, B, C), sleep=sleeps.append
    )
    rec = outcome.state.tiles[str(B)]
    assert rec.state is TileState.HTTP_ERROR and rec.http_status == status
    assert rec.retry_after_raw == "120"
    assert outcome.state.stop_reason is StopReason.RATE_STOPPED
    assert transport.calls == [str(A), str(B)]
    assert sleeps == []


def test_T_ACQ_08_timeout_then_success(bodies):
    outcome, _ = _run({A: [TransportTimeout(), ok(bodies["shrine"])]}, (A,))
    assert outcome.state.tiles[str(A)].state is TileState.FETCHED_OK
    assert (outcome.state.ledger.retries, outcome.state.ledger.http_requests) == (1, 2)


def test_T_ACQ_10_duplicate_tiles_are_fetched_once(bodies):
    plan = TilePlan.create("syn-scope", [A, A, B])
    assert plan.tiles == (A, B)
    transport = FakeTransport({str(A): [ok(bodies["shrine"])], str(B): [ok(bodies["other"])]})
    run_acquisition(
        run_id="syn-run-1",
        created_at=CREATED,
        adapter=ADAPTER,
        target=TARGET,
        plan=plan,
        budget=_budget(),
        transport=transport,
    )
    assert transport.calls == [str(A), str(B)]


def test_T_ACQ_11_minimum_interval_uses_injected_clock(bodies):
    sleeps = []
    script = {k: [ok(bodies["nonshrine"])] for k in (A, B, C)}
    _run(script, (A, B, C), min_interval_seconds=1.0, clock=lambda: 0.0, sleep=sleeps.append)
    assert sleeps == [1.0, 1.0]


def test_T_ACQ_12_bytes_exactly_at_limit(bodies):
    script = {A: [ok(bodies["shrine"])], B: [ok(bodies["other"])]}
    outcome, transport = _run(script, (A, B), budget=_budget(max_bytes=len(bodies["shrine"])))
    assert outcome.state.tiles[str(A)].state is TileState.FETCHED_OK
    assert transport.calls == [str(A)]
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED


def test_T_ACQ_13_request_count_is_prechecked(bodies):
    script = {k: [ok(bodies["nonshrine"])] for k in (A, B, C)}
    _outcome, transport = _run(script, (A, B, C), budget=_budget(max_http_requests=2))
    assert len(transport.calls) == 2


def test_T_ACQ_14_all_fetched_no_shrine(bodies):
    script = {k: [ok(bodies["nonshrine"])] for k in (A, B)}
    outcome, _ = _run(script, (A, B))
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert outcome.state.stop_reason is StopReason.COMPLETED
    assert match.search_status is SearchStatus.COMPLETE
    assert match.label is MatchLabel.NO_FEATURE


def test_T_ACQ_15_parse_failure_makes_search_incomplete(bodies):
    outcome, _ = _run({A: [ok(bodies["broken"])], B: [ok(bodies["nonshrine"])]}, (A, B))
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.SEARCH_INCOMPLETE


def test_T_ACQ_16_interrupted(bodies):
    outcome, _ = _run({A: [TransportTimeout(), TransportTimeout()]}, (A, B))
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert outcome.state.stop_reason is StopReason.TRANSPORT_ERROR
    assert outcome.state.tiles[str(B)].state is TileState.NOT_ATTEMPTED
    assert match.search_status is SearchStatus.INCOMPLETE


def test_T_ACQ_17_budget_stop_is_incomplete(bodies):
    script = {k: [ok(bodies["nonshrine"])] for k in (A, B, C, D)}
    outcome, _ = _run(script, (A, B, C, D), budget=_budget(max_http_requests=2))
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert match.label is MatchLabel.SEARCH_INCOMPLETE


def test_T_ACQ_18_rate_stop_is_incomplete(bodies):
    outcome, _ = _run({A: [ok(bodies["nonshrine"])], B: [_RATE_HEADERS]}, (A, B))
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert outcome.state.stop_reason is StopReason.RATE_STOPPED
    assert match.search_status is SearchStatus.INCOMPLETE


def test_T_ACQ_19_all_404(bodies):
    outcome, _ = _run({A: [TransportResponse(404)], B: [TransportResponse(404)]}, (A, B))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.search_status is SearchStatus.COMPLETE_WITH_404
    assert match.label is MatchLabel.SEARCH_INCOMPLETE
    assert record["acquisition"]["tiles_404"] == 2


# ---- 再開（F-03・T-ACQ）----


def _rate_then_resume_setup(bodies, tmp_path, budget=None):
    store = RunStateStore(tmp_path)
    first, _ = _run(
        {A: [ok(bodies["shrine"])], B: [_RATE_HEADERS]},
        (A, B, C),
        budget=budget,
        store=store,
        retention=FULL_RETENTION,
    )
    assert first.state.stop_reason is StopReason.RATE_STOPPED
    return store


def test_T_ACQ_09_F03_02_resume_restores_parsed_results_without_refetch(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    outcome, transport = _resume(
        {B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])]}, (A, B, C), store=store
    )
    assert transport.calls == [str(B), str(C)]  # A は取り直さない
    assert outcome.state.tiles[str(A)].parse_result is not None
    assert outcome.state.ledger.http_requests == 4
    assert outcome.state.sessions == 2
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.EXACT


def test_T_ACQ_20_resume_keeps_cumulative_budget(bodies, tmp_path):
    budget = _budget(max_http_requests=4)
    store = RunStateStore(tmp_path)
    _run(
        {A: [ok(bodies["shrine"])], B: [_RATE_HEADERS]},
        (A, B, C, E),
        budget=budget,
        store=store,
        retention=FULL_RETENTION,
    )
    outcome, transport = _resume(
        {B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])], E: [ok(bodies["nonshrine"])]},
        (A, B, C, E),
        store=store,
        budget=budget,
    )
    assert transport.calls == [str(B), str(C)]
    assert outcome.state.ledger.http_requests == 4
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert outcome.state.tiles[str(E)].state is TileState.NOT_ATTEMPTED


def test_T_ACQ_21_resume_keeps_retry_count(bodies, tmp_path):
    # B1-01：自動の再試行で再試行の予算を使い切ったあと、手動の再開でも取り直せない
    budget = _budget(max_retries_total=1)
    store = RunStateStore(tmp_path)
    _run(
        {A: [TransportTimeout(), ok(bodies["shrine"])], B: [_RATE_HEADERS]},
        (A, B),
        budget=budget,
        store=store,
        retention=FULL_RETENTION,
    )
    outcome, transport = _resume({B: [ok(bodies["other"])]}, (A, B), store=store, budget=budget)
    assert transport.calls == []
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert outcome.state.stop_detail == "MAX_RETRIES"
    assert outcome.state.tiles[str(B)].state is TileState.HTTP_ERROR
    assert outcome.state.ledger.retries == 1


def test_T_ACQ_22_resume_with_different_budget_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path, budget=_budget(max_http_requests=4))
    with pytest.raises(RunRejection) as exc:
        _resume({}, (A, B, C), store=store, budget=_budget(max_http_requests=8))
    assert exc.value.code == acq.RESUME_BUDGET_MISMATCH


def _latest(store_dir: Path, run_id="syn-run-1") -> Path:
    files = sorted(store_dir.glob(f"pe-runstate-{run_id}-*.json"))
    return files[-1]


def _rewrite(path: Path, mutate, *, rehash=True) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    mutate(data)
    if rehash:
        body = {k: v for k, v in data.items() if k != "content_sha256"}
        data["content_sha256"] = sha256_hex(body)
    path.write_text(canonical_json(data).decode("utf-8"), encoding="utf-8")


def _expect_rejection(store, code, **kw):
    with pytest.raises(RunRejection) as exc:
        _resume({}, kw.pop("tiles", (A, B, C)), store=store, **kw)
    assert exc.value.code == code


def test_T_ACQ_23_corrupt_runstate_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _latest(tmp_path).write_text('{"schema_version": ', encoding="utf-8")
    _expect_rejection(store, acq.RESUME_STATE_CORRUPT)


def test_T_ACQ_23b_missing_ledger_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_latest(tmp_path), lambda d: d.pop("ledger"))
    _expect_rejection(store, acq.RESUME_LEDGER_INCONSISTENT)


def test_T_ACQ_24_resume_refetch_targets():
    def rec(state, status=None):
        return TileRecord(
            state=state, attempts=0 if state is TileState.NOT_ATTEMPTED else 1, http_status=status
        )

    eligible = acq._resume_eligible
    assert eligible(rec(TileState.NOT_ATTEMPTED))
    assert eligible(rec(TileState.INTERRUPTED))
    assert eligible(rec(TileState.HTTP_ERROR, 429))
    assert eligible(rec(TileState.HTTP_ERROR, 503))
    assert not eligible(rec(TileState.HTTP_ERROR, 403))
    assert not eligible(rec(TileState.FETCHED_OK, 200))
    assert not eligible(rec(TileState.HTTP_404, 404))
    assert not eligible(rec(TileState.PARSE_FAILED, 200))
    assert not eligible(rec(TileState.BUDGET_EXCEEDED_AFTER_RECEIPT, 200))


def test_F03_01_parse_result_round_trip_keeps_non_finite_coordinates(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    first, _ = _run(
        {A: [ok(bodies["nan_shrine"])], B: [_RATE_HEADERS]},
        (A, B),
        store=store,
        retention=FULL_RETENTION,
    )
    original = first.state.tiles[str(A)].parse_result
    restored = parse_result_from_dict(json.loads(canonical_json(parse_result_to_dict(original))))
    assert canonical_json(parse_result_to_dict(restored)) == canonical_json(
        parse_result_to_dict(original)
    )
    outcome, _ = _resume({B: [ok(bodies["other"])]}, (A, B), store=store)
    again = outcome.state.tiles[str(A)].parse_result
    assert canonical_json(parse_result_to_dict(again)) == canonical_json(
        parse_result_to_dict(original)
    )


def test_F03_03_resumed_result_equals_uninterrupted_result(bodies, tmp_path):
    full, _ = _run(
        {A: [ok(bodies["shrine"])], B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])]},
        (A, B, C),
        run_id="syn-run-full",
    )
    full_match, full_record = assemble_evidence(full.state, ADAPTER, SOURCE)

    store = _rate_then_resume_setup(bodies, tmp_path)
    resumed, _ = _resume(
        {B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])]}, (A, B, C), store=store
    )
    resumed_match, resumed_record = assemble_evidence(resumed.state, ADAPTER, SOURCE)

    assert resumed_match.label is full_match.label
    assert resumed_match.feature_ids == full_match.feature_ids
    assert resumed_match.search_status is full_match.search_status

    def comparable(record):
        data = json.loads(json.dumps(record))
        acquisition = data.pop("acquisition")
        data.pop("search_scope")  # run_id ではなく計画の識別子なので同じ計画なら同じ
        return data, acquisition["tile_state_counts"], acquisition["stop_reason"]

    assert comparable(resumed_record) == comparable(full_record)
    assert resumed_record["search_scope"] == full_record["search_scope"]


class _Crash(Exception):
    """処理の中断を合成するための例外（Transport の例外ではない）。"""


def test_F03_04_lost_pending_attempt_blocks_new_sends(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    with pytest.raises(_Crash):
        _run(
            {A: [ok(bodies["shrine"])], B: [_Crash()]},
            (A, B, C),
            store=store,
            retention=FULL_RETENTION,
        )
    outcome, transport = _resume(
        {B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])]}, (A, B, C), store=store
    )
    rec = outcome.state.tiles[str(B)]
    assert rec.state is TileState.INTERRUPTED
    assert outcome.state.ledger.bytes_uncertain is True
    assert outcome.state.ledger.http_requests == 2  # 予約した試行は使用済みのまま
    # B1-03：受信バイトが分からない実行では、新しい送信を許可しない
    assert transport.calls == []
    assert outcome.state.stop_reason is StopReason.STATE_INVALID
    assert outcome.state.stop_detail == acq.DETAIL_BYTES_UNCERTAIN


def test_F03_05_tampered_state_without_rehash_is_corrupt(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(
        _latest(tmp_path), lambda d: d["tiles"][str(C)].update(state="FETCHED_OK"), rehash=False
    )
    _expect_rejection(store, acq.RESUME_STATE_CORRUPT)


def test_F03_06_missing_parse_result_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_latest(tmp_path), lambda d: d["tiles"][str(A)].update(parse_result=None))
    _expect_rejection(store, acq.RESUME_PARSE_RESULT_INVALID)


def test_F03_07_tile_set_mismatch_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_latest(tmp_path), lambda d: d["tiles"].pop(str(C)))
    _expect_rejection(store, acq.RESUME_TILES_MISMATCH)


def test_F03_08_schema_version_mismatch_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_latest(tmp_path), lambda d: d.update(schema_version="pe-runstate/v0"))
    _expect_rejection(store, acq.RESUME_SCHEMA_MISMATCH)


def test_F03_09_profile_change_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    changed = FieldProfile(
        profile_id=SYNTHETIC_TEST_PROFILE.profile_id,
        verified=True,
        is_synthetic=True,
        class_attr="syn_class",
        shrine_class_values=frozenset({"syn_shrine"}),
        text_attr="syn_text",
        feature_id_attr="syn_fid",
        semantics_attr="syn_anchor",
        semantics_map=SYNTHETIC_TEST_PROFILE.semantics_map,
        comparison_attrs=("syn_class", "syn_text"),
    )
    adapter = GeoJsonAnnoAdapter(changed, source_id="syn-source")
    _expect_rejection(store, acq.RESUME_PROFILE_MISMATCH, adapter=adapter)


def test_F03_10_plan_change_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _expect_rejection(store, acq.RESUME_PLAN_MISMATCH, tiles=(A, B, D))


def test_F03_10b_target_change_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _expect_rejection(
        store, acq.RESUME_TARGET_MISMATCH, target=MatchTarget("synthetic-002", "合成神社")
    )


def test_F03_11_ledger_inconsistency_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)

    def mutate(d):
        d["ledger"]["http_requests"] += 1
        d["ledger"]["tile_get"] += 1

    _rewrite(_latest(tmp_path), mutate)
    _expect_rejection(store, acq.RESUME_LEDGER_INCONSISTENT)


def test_F03_12_sequence_gap_or_duplicate_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    files = sorted(tmp_path.glob("pe-runstate-syn-run-1-*.json"))
    files[1].unlink()
    _expect_rejection(store, acq.RESUME_SEQUENCE_INVALID)


def test_F03_12b_duplicate_sequence_number_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    first = sorted(tmp_path.glob("pe-runstate-syn-run-1-*.json"))[0]
    (tmp_path / "pe-runstate-syn-run-1-1.json").write_bytes(first.read_bytes())
    _expect_rejection(store, acq.RESUME_SEQUENCE_INVALID)


def test_F03_13_default_retention_is_not_resumable(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    outcome, _ = _run({A: [ok(bodies["shrine"])], B: [_RATE_HEADERS]}, (A, B), store=store)
    assert outcome.state.resumable is False
    assert list(tmp_path.iterdir()) == []
    with pytest.raises(RunRejection) as exc:
        resume_acquisition(
            run_id="syn-run-1",
            adapter=ADAPTER,
            target=TARGET,
            plan=_plan(A, B),
            budget=_budget(),
            transport=FakeTransport({}),
            retention=RetentionPolicy(),
            state_store=store,
        )
    assert exc.value.code == acq.RESUME_NOT_SUPPORTED


def test_F03_14_non_synthetic_source_is_never_persisted(bodies, tmp_path):
    real_like = FieldProfile(
        profile_id="test-only-non-synthetic",
        verified=True,
        is_synthetic=False,
        class_attr="syn_class",
        shrine_class_values=frozenset({"syn_shrine"}),
        text_attr="syn_text",
        feature_id_attr="syn_fid",
        semantics_attr="syn_anchor",
        semantics_map=SYNTHETIC_TEST_PROFILE.semantics_map,
    )
    adapter = GeoJsonAnnoAdapter(real_like, source_id="syn-source")
    store = RunStateStore(tmp_path)
    outcome = run_acquisition(
        run_id="syn-run-1",
        created_at=CREATED,
        adapter=adapter,
        target=TARGET,
        plan=_plan(A),
        budget=_budget(),
        transport=FakeTransport({str(A): [ok(bodies["shrine"])]}),
        retention=FULL_RETENTION,
        state_store=store,
    )
    assert outcome.state.resumable is False
    assert list(tmp_path.iterdir()) == []


def test_F03_15_completed_run_has_nothing_to_resume(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    _run({A: [ok(bodies["shrine"])]}, (A,), store=store, retention=FULL_RETENTION)
    outcome, transport = _resume({}, (A,), store=store)
    assert outcome.nothing_to_resume is True
    assert transport.calls == []


def test_F03_16_stop_reason_inconsistent_with_states_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_latest(tmp_path), lambda d: d.update(stop_reason="COMPLETED"))
    _expect_rejection(store, acq.RESUME_STOP_STATE_INCONSISTENT)


def test_F03_17_store_rejects_directory_outside_temp(tmp_path):
    repo_dir = Path(acq.REPO_ROOT) / "backend"
    with pytest.raises(StateWriteError):
        RunStateStore(repo_dir)
    with pytest.raises(StateWriteError):
        RunStateStore(tmp_path / "missing")


def test_F03_18_store_never_overwrites(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    _run({A: [ok(bodies["shrine"])]}, (A,), store=store, retention=FULL_RETENTION)
    with pytest.raises(RunRejection):
        _run({A: [ok(bodies["shrine"])]}, (A,), store=store, retention=FULL_RETENTION)


# ---- F-01 の結合（取得 → 抽出 → 照合 → Evidence）----


def test_F01I_01_all_404_never_negative(bodies):
    outcome, _ = _run({A: [TransportResponse(404)], B: [TransportResponse(404)]}, (A, B))
    _match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert record["match"]["label"] == "SEARCH_INCOMPLETE"
    assert record["match"]["label"] not in ("NONE", "NO_FEATURE")
    assert record["acquisition"]["tiles_404"] == 2


def test_F01I_02_partial_404_with_match_is_provisional(bodies):
    outcome, _ = _run({A: [TransportResponse(404)], B: [ok(bodies["shrine"])]}, (A, B))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.SEARCH_INCOMPLETE
    assert match.provisional_label is MatchLabel.EXACT
    assert record["coverage_complete"] is False


def test_F01I_03_incomplete_with_match_drops_candidates(bodies):
    outcome, _ = _run({A: [ok(bodies["shrine"])], B: [_RATE_HEADERS]}, (A, B))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.SEARCH_INCOMPLETE
    assert record["candidates"] == []


def test_F01I_04_complete_without_shrine_is_no_feature(bodies):
    outcome, _ = _run({A: [ok(bodies["nonshrine"])]}, (A,))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.NO_FEATURE
    assert record["search_scope"] == outcome.state.plan.search_scope


@pytest.mark.parametrize(
    "key,reason",
    [
        ("invalid_feature", acq.DQ_INVALID_FEATURE_IN_TILE),
        ("bad_coord_shrine", acq.DQ_SHRINE_FEATURE_COORD_REJECTED),
    ],
)
def test_F01I_05_conservative_data_quality(bodies, key, reason):
    outcome, _ = _run({A: [ok(bodies[key])], B: [ok(bodies["nonshrine"])]}, (A, B))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert outcome.state.stop_reason is StopReason.COMPLETED
    assert match.search_status is SearchStatus.INCOMPLETE
    assert match.label is MatchLabel.SEARCH_INCOMPLETE
    assert reason in record["acquisition"]["data_quality_incomplete_reasons"]


def test_F01I_06_acquisition_summary_has_no_decision_keys(bodies):
    outcome, _ = _run({A: [ok(bodies["shrine"])]}, (A,))
    _match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    summary = record["acquisition"]
    for key in ("stop_reason", "tile_state_counts", "tiles_404", "ledger", "resumable", "run_id"):
        assert key in summary
    with pytest.raises(ValueError):
        attach_acquisition_summary({"a": 1}, {"hold": True})
    with pytest.raises(ValueError):
        attach_acquisition_summary({"a": 1}, {"primary_source": "x"})


def test_F01I_07_tile_boundary_duplicate_is_merged(synth):
    same = synth.body([synth.feature(fid="syn-b-001", text="合成神社", lon=140.5, lat=30.5)])
    outcome, _ = _run({A: [ok(same)], B: [ok(same)]}, (A, B))
    match, _ = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.EXACT
    assert match.features[0].tile_keys == (str(A), str(B))


def test_F01I_09_source_mismatch_is_rejected(bodies):
    outcome, _ = _run({A: [ok(bodies["shrine"])]}, (A,))
    other = SourceMetadata("syn-other", True, None, None, None, None)
    with pytest.raises(ValueError):
        assemble_evidence(outcome.state, ADAPTER, other)


def test_ledger_round_trip_rejects_unknown_fields():
    ledger = BudgetLedger(tiles_attempted=1, http_requests=1, tile_get=1, bytes_received=5)
    assert BudgetLedger.from_dict(ledger.to_dict()) == ledger
    data = ledger.to_dict()
    data["extra"] = 1
    with pytest.raises(ValueError):
        BudgetLedger.from_dict(data)


# ==== 実装レビューの修正（B1-01〜B1-06）の回帰テスト ====


def test_B101_01_resume_refetch_counts_as_retry(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    outcome, _ = _resume(
        {B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])]}, (A, B, C), store=store
    )
    ledger = outcome.state.ledger
    assert (ledger.tile_get, ledger.tiles_attempted) == (3, 3)
    assert (ledger.retry, ledger.retries) == (1, 1)
    assert ledger.http_requests == ledger.tile_get + ledger.retry == 4
    assert ledger.invariant_violations(_budget()) == []
    assert outcome.state.tiles[str(B)].attempts == 2


def test_B101_02_zero_retry_budget_disables_automatic_retry():
    outcome, transport = _run(
        {A: [TransportTimeout(), TransportTimeout()]}, (A,), budget=_budget(max_retries_total=0)
    )
    assert len(transport.calls) == 1
    assert outcome.state.tiles[str(A)].state is TileState.INTERRUPTED
    assert outcome.state.stop_reason is StopReason.TRANSPORT_ERROR
    assert outcome.state.ledger.retries == 0


def test_B101_03_zero_retry_budget_blocks_manual_resume_refetch(bodies, tmp_path):
    budget = _budget(max_retries_total=0)
    store = _rate_then_resume_setup(bodies, tmp_path, budget=budget)
    outcome, transport = _resume(
        {B: [ok(bodies["other"])], C: [ok(bodies["nonshrine"])]},
        (A, B, C),
        store=store,
        budget=budget,
    )
    assert transport.calls == []
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert outcome.state.stop_detail == "MAX_RETRIES"


def test_B101_05_repeated_manual_resume_cannot_exceed_retry_budget(bodies, tmp_path):
    budget = _budget(max_retries_total=1)
    store = _rate_then_resume_setup(bodies, tmp_path, budget=budget)
    second, t2 = _resume({B: [_RATE_HEADERS]}, (A, B, C), store=store, budget=budget)
    assert t2.calls == [str(B)]
    assert second.state.stop_reason is StopReason.RATE_STOPPED
    third, t3 = _resume({B: [ok(bodies["other"])]}, (A, B, C), store=store, budget=budget)
    assert t3.calls == []
    assert third.state.stop_detail == "MAX_RETRIES"
    assert third.state.ledger.retries == 1


def test_B101_06_ledger_invariants_are_strict():
    budget = _budget()
    bad = BudgetLedger(tiles_attempted=2, http_requests=3, tile_get=3)
    assert "tiles_attempted != tile_get" in bad.invariant_violations(budget)
    good = BudgetLedger(tiles_attempted=3, http_requests=4, tile_get=3, retry=1, retries=1)
    assert good.invariant_violations(budget) == []


def test_B102_01_unknown_bytes_keep_blocking_and_preserve_budget(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    with pytest.raises(_Crash):
        _run(
            {A: [ok(bodies["shrine"])], B: [_Crash()]},
            (A, B, C),
            store=store,
            retention=FULL_RETENTION,
        )
    first, t1 = _resume({B: [ok(bodies["other"])]}, (A, B, C), store=store)
    second, t2 = _resume({B: [ok(bodies["other"])]}, (A, B, C), store=store)
    assert t1.calls == [] and t2.calls == []
    for outcome in (first, second):
        assert outcome.state.stop_reason is StopReason.STATE_INVALID
        assert outcome.state.stop_detail == acq.DETAIL_BYTES_UNCERTAIN
        assert outcome.state.ledger.http_requests == 2
        assert outcome.state.ledger.bytes_uncertain is True
    names = {p.name for p in tmp_path.iterdir()}
    assert all(name.startswith("pe-runstate-syn-run-1-") for name in names)  # 新しい実行を作らない


def test_B103_01_bytes_are_counted_for_404_and_rate_responses():
    body = b"x" * 37
    script = {A: [TransportResponse(404, body)], B: [TransportResponse(503, body)]}
    outcome, _ = _run(script, (A, B))
    assert outcome.state.ledger.bytes_received == 74
    assert outcome.state.tiles[str(A)].bytes == 37
    assert outcome.state.tiles[str(B)].bytes == 37


def test_B103_02_429_counts_bytes(bodies):
    outcome, _ = _run({A: [TransportResponse(429, b"y" * 11, retry_after="5")]}, (A,))
    assert outcome.state.ledger.bytes_received == 11


@pytest.mark.parametrize(
    "status,reason",
    [
        (429, StopReason.RATE_STOPPED),
        (503, StopReason.RATE_STOPPED),
        (500, StopReason.SERVER_ERROR),
        (403, StopReason.UNEXPECTED_HTTP_STATUS),
    ],
)
def test_B103_03_http_stop_and_byte_budget_are_both_kept(status, reason):
    outcome, transport = _run(
        {A: [TransportResponse(status, b"z" * 50)]}, (A, B), budget=_budget(max_bytes=10)
    )
    assert outcome.state.stop_reason is reason
    assert outcome.state.stop_factors == [
        reason.value,
        "BUDGET_EXHAUSTED:BYTES_EXCEEDED_AFTER_RECEIPT",
    ]
    assert outcome.state.tiles[str(A)].state is TileState.HTTP_ERROR
    assert transport.calls == [str(A)]


def test_B103_04_404_over_byte_budget_stops():
    outcome, transport = _run(
        {A: [TransportResponse(404, b"z" * 50)]}, (A, B), budget=_budget(max_bytes=10)
    )
    assert outcome.state.tiles[str(A)].state is TileState.HTTP_404
    assert outcome.state.stop_reason is StopReason.BUDGET_EXHAUSTED
    assert transport.calls == [str(A)]


def test_B103_05_exact_limit_200_is_still_validated_by_parsing(bodies):
    broken = bodies["broken"]
    outcome, _ = _run({A: [ok(broken)]}, (A,), budget=_budget(max_bytes=len(broken)))
    assert outcome.state.tiles[str(A)].state is TileState.PARSE_FAILED
    assert outcome.state.ledger.bytes_received == len(broken)


def test_B103_06_stop_factors_are_saved_and_validated(tmp_path):
    store = RunStateStore(tmp_path)
    _run(
        {A: [TransportResponse(429, b"z" * 50)]},
        (A, B),
        budget=_budget(max_bytes=10),
        store=store,
        retention=FULL_RETENTION,
    )
    data = json.loads(_latest(tmp_path).read_text(encoding="utf-8"))
    assert data["stop_factors"][0] == "RATE_STOPPED"
    _rewrite(_latest(tmp_path), lambda d: d.update(stop_factors=["SERVER_ERROR"]))
    _expect_rejection(
        store, acq.RESUME_STOP_STATE_INCONSISTENT, tiles=(A, B), budget=_budget(max_bytes=10)
    )


@pytest.mark.parametrize(
    "props",
    [
        {"syn_fid": "syn-q-1", "syn_text": "合成神社"},
        {"syn_class": 123, "syn_fid": "syn-q-2", "syn_text": "合成神社"},
        {"syn_class": "", "syn_fid": "syn-q-3", "syn_text": "合成神社"},
    ],
)
def test_B104_01_missing_or_invalid_classification_is_incomplete(synth, bodies, props):
    feature = {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [140.5, 30.5]},
        "properties": props,
    }
    outcome, _ = _run({A: [ok(synth.body([feature]))], B: [ok(bodies["nonshrine"])]}, (A, B))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.search_status is SearchStatus.INCOMPLETE
    assert match.label is MatchLabel.SEARCH_INCOMPLETE
    assert (
        acq.DQ_CLASSIFICATION_MISSING_OR_INVALID
        in record["acquisition"]["data_quality_incomplete_reasons"]
    )


def test_B104_02_valid_non_shrine_class_is_not_a_deficiency(bodies):
    outcome, _ = _run({A: [ok(bodies["nonshrine"])]}, (A,))
    match, record = assemble_evidence(outcome.state, ADAPTER, SOURCE)
    assert match.label is MatchLabel.NO_FEATURE
    assert record["acquisition"]["data_quality_incomplete_reasons"] == []


def _chain_files(tmp_path, run_id="syn-run-1"):
    return sorted(tmp_path.glob(f"pe-runstate-{run_id}-*.json"))


def test_B105_01_broken_middle_snapshot_is_rejected_without_fallback(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    middle = _chain_files(tmp_path)[1]
    _rewrite(middle, lambda d: d.update(created_at="2000-01-01T00:00:00Z"), rehash=False)
    _expect_rejection(store, acq.RESUME_STATE_CORRUPT)


def test_B105_02_decreasing_budget_consumption_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    files = _chain_files(tmp_path)
    previous = json.loads(files[-2].read_text(encoding="utf-8"))
    bumped = dict(previous["ledger"])

    def mutate(d):
        d["ledger"] = dict(bumped, bytes_received=bumped["bytes_received"] + 999)

    _rewrite(files[-2], mutate)
    _expect_rejection(store, acq.RESUME_CHAIN_INCONSISTENT)


def test_B105_03_source_identity_change_in_chain_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_chain_files(tmp_path)[1], lambda d: d["source"].update(source_id="syn-other"))
    _expect_rejection(store, acq.RESUME_CHAIN_INCONSISTENT)


def test_B105_04_tile_identity_change_in_chain_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_chain_files(tmp_path)[1], lambda d: d["tiles"].pop(str(C)))
    _expect_rejection(store, acq.RESUME_TILES_MISMATCH)


def test_B105_05_unrestorable_type_in_chain_is_rejected(bodies, tmp_path):
    store = _rate_then_resume_setup(bodies, tmp_path)
    _rewrite(_chain_files(tmp_path)[0], lambda d: d["tiles"][str(A)].update(attempts="0"))
    _expect_rejection(store, acq.RESUME_TILE_STATE_INVALID)


def test_B105_06_bytes_uncertain_cannot_revert(bodies, tmp_path):
    store = RunStateStore(tmp_path)
    with pytest.raises(_Crash):
        _run(
            {A: [ok(bodies["shrine"])], B: [_Crash()]},
            (A, B),
            store=store,
            retention=FULL_RETENTION,
        )
    _resume({}, (A, B), store=store)
    _rewrite(_chain_files(tmp_path)[-1], lambda d: d["ledger"].update(bytes_uncertain=False))
    _expect_rejection(store, acq.RESUME_CHAIN_INCONSISTENT, tiles=(A, B))


def test_B105_07_file_count_limit(bodies, tmp_path, monkeypatch):
    store = _rate_then_resume_setup(bodies, tmp_path)
    count = len(_chain_files(tmp_path))
    monkeypatch.setattr(acq, "MAX_STATE_FILES", count - 1)
    _expect_rejection(store, acq.RESUME_STATE_LIMIT_EXCEEDED)


def test_B105_08_file_size_and_total_limits(bodies, tmp_path, monkeypatch):
    store = _rate_then_resume_setup(bodies, tmp_path)
    sizes = [p.stat().st_size for p in _chain_files(tmp_path)]
    monkeypatch.setattr(acq, "MAX_STATE_FILE_BYTES", max(sizes) - 1)
    _expect_rejection(store, acq.RESUME_STATE_LIMIT_EXCEEDED)
    monkeypatch.setattr(acq, "MAX_STATE_FILE_BYTES", max(sizes))
    monkeypatch.setattr(acq, "MAX_STATE_TOTAL_BYTES", sum(sizes) - 1)
    _expect_rejection(store, acq.RESUME_STATE_LIMIT_EXCEEDED)


def test_B105_09_append_stops_at_limits(bodies, tmp_path, monkeypatch):
    monkeypatch.setattr(acq, "MAX_STATE_FILES", 2)
    store = RunStateStore(tmp_path)
    outcome, transport = _run(
        {A: [ok(bodies["shrine"])], B: [ok(bodies["other"])]},
        (A, B),
        store=store,
        retention=FULL_RETENTION,
    )
    assert outcome.state.stop_reason is StopReason.STATE_INVALID
    assert len(_chain_files(tmp_path)) == 2
    assert transport.calls == [str(A)]


def test_B106_01_longitude_boundary_and_neighbours():
    import math

    west_b = tile_bounds(B)[0]
    assert lonlat_to_tile(west_b, 30.5, 15) == B
    assert lonlat_to_tile(math.nextafter(west_b, -math.inf), 30.5, 15) == A
    assert lonlat_to_tile(math.nextafter(west_b, math.inf), 30.5, 15) == B


def test_B106_02_latitude_boundary_and_neighbours():
    import math

    _w, south, _e, north = tile_bounds(B)
    assert lonlat_to_tile(140.51, north, 15).y == B.y
    assert lonlat_to_tile(140.51, math.nextafter(north, math.inf), 15).y == B.y - 1
    assert lonlat_to_tile(140.51, math.nextafter(north, -math.inf), 15).y == B.y
    assert lonlat_to_tile(140.51, south, 15).y == B.y + 1
    assert lonlat_to_tile(140.51, math.nextafter(south, math.inf), 15).y == B.y


def test_B106_03_latitude_limits():
    import math

    from temples.position_evidence.tiles import MAX_LAT, MIN_LAT_EXCLUSIVE

    assert lonlat_to_tile(0.0, MAX_LAT, 15).y == 0
    with pytest.raises(TileError):
        lonlat_to_tile(0.0, math.nextafter(MAX_LAT, math.inf), 15)
    with pytest.raises(TileError):
        lonlat_to_tile(0.0, MIN_LAT_EXCLUSIVE, 15)
    assert lonlat_to_tile(0.0, math.nextafter(MIN_LAT_EXCLUSIVE, 0.0), 15).y == 32767


def test_B106_04_valid_tile_index_range():
    import math

    for bad in ((15, 32768, 0), (15, 0, 32768), (15, -1, 0), (15, 0, -1)):
        with pytest.raises(TileError):
            TileKey(*bad)
    assert TileKey(15, 32767, 32767).x == 32767
    assert lonlat_to_tile(-180.0, 0.0, 15).x == 0
    assert lonlat_to_tile(math.nextafter(180.0, 0.0), 0.0, 15).x == 32767


def test_B106_05_bbox_edges_follow_the_same_rules():
    _w, south_b, _e, north_b = tile_bounds(B)
    # 北の端がちょうど行の北端なら、上の行を足さない
    top = resolve_range(FakeRect(140.505, 30.5, 140.51, north_b), zoom=15, max_tiles=10)
    assert {t.y for t in top.tiles} == {B.y}
    # 南の端がちょうど行の南端なら、南の行も含む（辺で接するタイルを含む規則）
    bottom = resolve_range(FakeRect(140.505, south_b, 140.51, 30.5), zoom=15, max_tiles=10)
    assert {t.y for t in bottom.tiles} == {B.y, B.y + 1}


def test_B106_06_region_boundary_inclusion_logic(synth):
    from temples.position_evidence.range_resolver import filter_features_in_range

    region = FakeRect(140.495, 30.497, 140.512, 30.504)
    items = [
        synth.feature(fid="syn-e-1", text="a", lon=140.495, lat=30.5),
        synth.feature(fid="syn-e-2", text="b", lon=140.4949, lat=30.5),
    ]
    parsed = ADAPTER.parse(synth.body(items), tile_key=str(A))
    from temples.position_evidence.extraction import extract_shrine_features

    features = extract_shrine_features(parsed.features, SYNTHETIC_TEST_PROFILE).features
    kept = filter_features_in_range(features, region)
    assert [f.source_feature_id for f in kept] == ["syn-e-1"]
