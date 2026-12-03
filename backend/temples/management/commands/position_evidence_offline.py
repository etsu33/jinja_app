"""合成のシナリオだけを入力にする、位置根拠の取得基盤の管理コマンド（Phase 1B）。

    python manage.py position_evidence_offline --scenario NAME [--dry-run]
        [--output PATH] [--state-dir DIR] [--resume RUN_ID]

- 読めるのは backend/temples/tests/position_evidence/fixtures/ の直下の合成 Fixture だけ。
  1ファイル 1,000,000 バイト、1回の実行で100ファイル、合計 100,000,000 バイトまで。
- 応答は合成（FakeTransport）だけ。外部通信・名前解決・DB を使わない。
- 出力の既定は標準出力。--output・--state-dir は OS の一時ディレクトリの下だけ。
  出力ファイルは存在しないときだけ作る（上書きしない）。
- --dry-run は計画の確認だけで、応答の呼び出しもファイルの書き出しもしない。

区域（WKT）を使うシナリオでは、GeoDjango の幾何（GEOS）で区域を扱う GeosRegion を使う。
GEOS は関数の中で遅れて読み込み、使えない環境では RANGE_RESOLVER_UNAVAILABLE で終わる。
GeosRegion をこのモジュールに置くのは、Phase 1A の安全テストが
temples/position_evidence/ の中の GIS の読み込みを禁じているため（母艦判断 J-07）。
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Optional

from django.core.management.base import BaseCommand, CommandError
from temples.position_evidence.acquisition import (
    PLAN_SOURCE_RANGE,
    REQUIRED_RETENTION_FOR_RESUME,
    FakeTransport,
    RequestBudget,
    RunRejection,
    RunStateStore,
    StateWriteError,
    TilePlan,
    TransportConnectionError,
    TransportResponse,
    TransportTimeout,
    assemble_evidence,
    is_allowed_temp_dir,
    resume_acquisition,
    run_acquisition,
    tiles_from_strings,
)
from temples.position_evidence.adapters import SYNTHETIC_TEST_PROFILE, GeoJsonAnnoAdapter
from temples.position_evidence.evidence import RetentionPolicy, SourceMetadata
from temples.position_evidence.matching import MatchTarget

FIXTURE_DIR = Path(__file__).resolve().parents[2] / "tests" / "position_evidence" / "fixtures"

# 承認済みの上限（母艦判断 2026-12-03：FIXTURE_LIMIT）。Phase 1A の conftest の
# SyntheticFixtureReader と同じ値であることをテスト（CMD-05）で確かめる（J-06）。
APPROVED_MAX_FILE_BYTES = 1_000_000
APPROVED_MAX_FILES = 100
APPROVED_MAX_TOTAL_BYTES = 100_000_000
ALLOWED_SUFFIXES = frozenset({".geojson", ".json"})

SCENARIO_SCHEMA = "pe-offline-scenario/v1"
REQUIRED_SRID = 4326


class FixtureRejected(Exception):
    """合成 Fixture の読み込みを拒否したときの例外。"""


class SafeFixtureReader:
    """合成 Fixture を読む部品（Phase 1A の SyntheticFixtureReader と同じ規則）。

    - base_dir の下の、拡張子 .geojson / .json のファイルだけを読む。
    - 絶対パス・base_dir の外に出るパス・シンボリックリンクを拒否する。
    - 1ファイルの大きさ・読んだファイルの数・合計の大きさに上限を持つ。
      同じファイルの読み直しは数えない。
    """

    def __init__(
        self,
        base_dir: Path,
        *,
        max_file_bytes: int = APPROVED_MAX_FILE_BYTES,
        max_files: int = APPROVED_MAX_FILES,
        max_total_bytes: int = APPROVED_MAX_TOTAL_BYTES,
    ) -> None:
        self.base_dir = Path(base_dir).resolve(strict=True)
        self.max_file_bytes = max_file_bytes
        self.max_files = max_files
        self.max_total_bytes = max_total_bytes
        self._seen: dict[Path, int] = {}

    @property
    def files_read(self) -> int:
        return len(self._seen)

    @property
    def total_bytes(self) -> int:
        return sum(self._seen.values())

    def read(self, name: str) -> bytes:
        if not isinstance(name, str) or not name:
            raise FixtureRejected("Fixture の名前は空でない文字列にしてください")
        relative = Path(name)
        if relative.is_absolute():
            raise FixtureRejected("絶対パスは読めません")
        candidate = self.base_dir / relative
        current = self.base_dir
        for part in relative.parts:
            current = current / part
            if current.is_symlink():
                raise FixtureRejected("シンボリックリンクは読めません")
        try:
            resolved = candidate.resolve(strict=True)
        except FileNotFoundError as exc:
            raise FixtureRejected("Fixture が見つかりません") from exc
        if not resolved.is_relative_to(self.base_dir):
            raise FixtureRejected("Fixture のディレクトリの外は読めません")
        if not resolved.is_file():
            raise FixtureRejected("通常のファイルだけを読めます")
        if resolved.suffix not in ALLOWED_SUFFIXES:
            raise FixtureRejected("拡張子は .geojson か .json だけです")
        size = resolved.stat().st_size
        if size > self.max_file_bytes:
            raise FixtureRejected("1ファイルの上限を超えています")
        if resolved not in self._seen:
            if len(self._seen) + 1 > self.max_files:
                raise FixtureRejected("1回の実行で読めるファイル数の上限を超えています")
            if self.total_bytes + size > self.max_total_bytes:
                raise FixtureRejected("合計の大きさの上限を超えています")
        data = resolved.read_bytes()
        if len(data) != size:
            raise FixtureRejected("読み込み中にファイルが変わりました")
        self._seen[resolved] = size
        return data


class RangeResolverUnavailable(Exception):
    """区域を扱う幾何のライブラリが使えないときの例外。"""


class GeosRegion:
    """GeoDjango の幾何で区域を扱う（range_resolver.RegionLike を満たす）。"""

    def __init__(self, geometry: Any, point_cls: Any, polygon_cls: Any) -> None:
        self._geometry = geometry
        self._point = point_cls
        self._polygon = polygon_cls

    @property
    def srid(self) -> Optional[int]:
        return self._geometry.srid

    @property
    def geom_type(self) -> str:
        return self._geometry.geom_type

    def is_empty(self) -> bool:
        return bool(self._geometry.empty)

    def is_valid(self) -> bool:
        return bool(self._geometry.valid)

    def extent(self) -> tuple[float, float, float, float]:
        west, south, east, north = self._geometry.extent
        return float(west), float(south), float(east), float(north)

    def intersects_bounds(self, west: float, south: float, east: float, north: float) -> bool:
        box = self._polygon.from_bbox((west, south, east, north))
        box.srid = self._geometry.srid
        return bool(self._geometry.intersects(box))

    def covers_lonlat(self, lon: float, lat: float) -> bool:
        return bool(self._geometry.covers(self._point(lon, lat, srid=self._geometry.srid)))

    def wkt(self) -> str:
        return str(self._geometry.wkt)


def load_geos() -> tuple[Any, Any, Any]:
    """GEOS を遅れて読み込む。使えなければ RangeResolverUnavailable。"""
    try:
        from django.contrib.gis import geos  # 遅れて読み込む（GIS のない環境に配慮）

        geos.geos_version()
    except Exception as exc:  # GEOS のライブラリがない環境では様々な例外になる
        raise RangeResolverUnavailable(str(exc)) from exc
    return geos.GEOSGeometry, geos.Point, geos.Polygon


def make_geos_region(wkt: str, srid: Optional[int] = REQUIRED_SRID) -> GeosRegion:
    """WKT から GeosRegion を作る。WKT が読めなければ ValueError。"""
    geometry_cls, point_cls, polygon_cls = load_geos()
    try:
        geometry = geometry_cls(wkt, srid=srid)
    except Exception as exc:
        raise ValueError(f"区域の WKT を読めません: {exc}") from exc
    return GeosRegion(geometry, point_cls, polygon_cls)


def _require(mapping: Any, key: str, kind: type | tuple[type, ...]) -> Any:
    if not isinstance(mapping, dict) or key not in mapping:
        raise CommandError(f"SCENARIO_INVALID: {key} がありません")
    value = mapping[key]
    if not isinstance(value, kind) or isinstance(value, bool) and kind is not bool:
        raise CommandError(f"SCENARIO_INVALID: {key} の型が違います")
    return value


def _check_output_path(raw: str) -> Path:
    path = Path(raw)
    if path.exists() or path.is_symlink():
        raise CommandError("OUTPUT_EXISTS: 出力先が既にあります（上書きしません）")
    if not path.parent.is_dir() or not is_allowed_temp_dir(path.parent):
        raise CommandError("OUTPUT_NOT_ALLOWED: 出力先は OS の一時ディレクトリの下だけです")
    return path


class Command(BaseCommand):
    help = "合成のシナリオで位置根拠の取得基盤を動かす（Offline・合成データだけ）"
    requires_system_checks: list[str] = []
    requires_migrations_checks = False

    def add_arguments(self, parser) -> None:
        parser.add_argument("--scenario", required=True, help="fixtures/ の直下の manifest の名前")
        parser.add_argument("--dry-run", action="store_true", help="計画の確認だけ")
        parser.add_argument("--output", help="出力ファイル（一時ディレクトリの下・新規だけ）")
        parser.add_argument("--state-dir", help="実行状態の保存先（一時ディレクトリの下）")
        parser.add_argument("--resume", metavar="RUN_ID", help="保存した実行を再開する")

    def handle(self, *args: Any, **options: Any) -> None:
        output = _check_output_path(options["output"]) if options.get("output") else None
        store = None
        if options.get("state_dir"):
            try:
                store = RunStateStore(Path(options["state_dir"]))
            except StateWriteError as exc:
                raise CommandError(f"STATE_DIR_NOT_ALLOWED: {exc}") from exc

        reader = SafeFixtureReader(FIXTURE_DIR)
        scenario = self._read_json(reader, options["scenario"])
        if scenario.get("syn_schema") != SCENARIO_SCHEMA:
            raise CommandError("SCENARIO_INVALID: syn_schema が違います")

        run_id = _require(scenario, "syn_run_id", str)
        budget = self._budget(scenario)
        region = None
        plan = self._plan(scenario, budget)
        if isinstance(plan, tuple):
            plan, region = plan

        if options.get("dry_run"):
            self._write(
                {
                    "dry_run": True,
                    "run_id": run_id,
                    "plan": plan.to_dict(),
                    "search_scope": plan.search_scope,
                    "budget": budget.to_dict(),
                },
                None,
            )
            return

        transport = FakeTransport(self._responses(reader, scenario))
        source_id = _require(scenario, "syn_source_id", str)
        adapter = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id=source_id)
        target_data = _require(scenario, "syn_target", dict)
        target = MatchTarget(
            _require(target_data, "syn_target_ref", str),
            _require(target_data, "syn_official_name", str),
            tuple(_require(target_data, "syn_aliases", list)),
        )
        retention = (
            RetentionPolicy(allowed=frozenset(REQUIRED_RETENTION_FOR_RESUME))
            if store is not None
            else RetentionPolicy()
        )
        interval = scenario.get("syn_min_interval_seconds", 0)
        try:
            if options.get("resume"):
                if options["resume"] != run_id:
                    raise CommandError("RESUME_RUN_ID_MISMATCH: シナリオの syn_run_id と違います")
                outcome = resume_acquisition(
                    run_id=run_id,
                    adapter=adapter,
                    target=target,
                    plan=plan,
                    budget=budget,
                    transport=transport,
                    retention=retention,
                    state_store=store,
                    min_interval_seconds=interval,
                )
            else:
                outcome = run_acquisition(
                    run_id=run_id,
                    created_at=_require(scenario, "syn_created_at", str),
                    adapter=adapter,
                    target=target,
                    plan=plan,
                    budget=budget,
                    transport=transport,
                    retention=retention,
                    state_store=store,
                    min_interval_seconds=interval,
                )
        except RunRejection as exc:
            raise CommandError(f"{exc.code}: {exc.detail}") from exc

        meta = _require(scenario, "syn_source_metadata", dict)
        source = SourceMetadata(
            source_id=source_id,
            is_synthetic=True,
            data_version=meta.get("syn_data_version"),
            retrieved_at=meta.get("syn_retrieved_at"),
            url=None,
            attribution=meta.get("syn_attribution"),
        )
        feature_filter = None
        if region is not None:
            from temples.position_evidence.range_resolver import region_feature_filter

            feature_filter = region_feature_filter(region)
        _match, record = assemble_evidence(
            outcome.state, adapter, source, feature_filter=feature_filter
        )
        self._write(
            {
                "evidence": record,
                "transport_calls": outcome.transport_calls,
                "nothing_to_resume": outcome.nothing_to_resume,
            },
            output,
        )

    # ---- 入力 ----

    def _read_json(self, reader: SafeFixtureReader, name: str) -> dict[str, Any]:
        try:
            data = json.loads(reader.read(name).decode("utf-8"))
        except FixtureRejected as exc:
            raise CommandError(f"FIXTURE_REJECTED: {exc}") from exc
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise CommandError("SCENARIO_INVALID: JSON として読めません") from exc
        if not isinstance(data, dict):
            raise CommandError("SCENARIO_INVALID: シナリオはオブジェクトにしてください")
        return data

    def _budget(self, scenario: dict[str, Any]) -> RequestBudget:
        data = _require(scenario, "syn_budget", dict)
        try:
            return RequestBudget(
                max_http_requests=_require(data, "syn_max_http_requests", int),
                max_bytes=_require(data, "syn_max_bytes", int),
                max_retries_total=_require(data, "syn_max_retries_total", int),
                max_tiles=_require(data, "syn_max_tiles", int),
            )
        except ValueError as exc:
            raise CommandError(f"SCENARIO_INVALID: {exc}") from exc

    def _plan(self, scenario: dict[str, Any], budget: RequestBudget) -> Any:
        scope_id = _require(scenario, "syn_scope_id", str)
        has_tiles = "syn_plan_tiles" in scenario
        has_region = "syn_plan_region_wkt" in scenario
        if has_tiles == has_region:
            raise CommandError(
                "SCENARIO_INVALID: syn_plan_tiles か syn_plan_region_wkt のどちらか1つ"
            )
        try:
            if has_tiles:
                tiles = tiles_from_strings(_require(scenario, "syn_plan_tiles", list))
                return TilePlan.create(scope_id, tiles)
            return self._plan_from_region(scenario, scope_id, budget)
        except RunRejection as exc:
            raise CommandError(f"{exc.code}: {exc.detail}") from exc

    def _plan_from_region(
        self, scenario: dict[str, Any], scope_id: str, budget: RequestBudget
    ) -> tuple[TilePlan, GeosRegion]:
        wkt = _require(scenario, "syn_plan_region_wkt", str)
        srid = scenario.get("syn_region_srid", REQUIRED_SRID)
        zoom = _require(scenario, "syn_zoom", int)
        try:
            region = make_geos_region(wkt, srid)
        except RangeResolverUnavailable as exc:
            raise CommandError(f"RANGE_RESOLVER_UNAVAILABLE: {exc}") from exc
        except ValueError as exc:
            raise CommandError(f"RANGE_INVALID: {exc}") from exc
        from temples.position_evidence.range_resolver import RANGE_OK, resolve_range

        result = resolve_range(region, zoom=zoom, max_tiles=budget.max_tiles)
        if result.status != RANGE_OK:
            raise CommandError(f"{result.status}: {result.reason}")
        plan = TilePlan.create(
            scope_id, result.tiles, plan_source=PLAN_SOURCE_RANGE, region_wkt=region.wkt()
        )
        return plan, region

    def _responses(self, reader: SafeFixtureReader, scenario: dict[str, Any]) -> dict[str, list]:
        script: dict[str, list] = {}
        for entry in _require(scenario, "syn_responses", list):
            tile = _require(entry, "syn_tile", str)
            if tile in script:
                raise CommandError(f"SCENARIO_INVALID: {tile} の応答が重複しています")
            outcomes: list[Any] = []
            for item in _require(entry, "syn_outcomes", list):
                if not isinstance(item, dict):
                    raise CommandError("SCENARIO_INVALID: syn_outcomes の要素の型が違います")
                if item.get("syn_timeout") is True:
                    outcomes.append(TransportTimeout())
                elif item.get("syn_connection_error") is True:
                    outcomes.append(TransportConnectionError())
                else:
                    status = _require(item, "syn_status", int)
                    body = b""
                    if "syn_body_fixture" in item:
                        try:
                            body = reader.read(_require(item, "syn_body_fixture", str))
                        except FixtureRejected as exc:
                            raise CommandError(f"FIXTURE_REJECTED: {exc}") from exc
                    outcomes.append(TransportResponse(status, body, item.get("syn_retry_after")))
            script[tile] = outcomes
        return script

    # ---- 出力 ----

    def _write(self, payload: dict[str, Any], output: Optional[Path]) -> None:
        text = json.dumps(payload, ensure_ascii=False, sort_keys=True, indent=2)
        if output is None:
            self.stdout.write(text)
            return
        try:
            with open(output, "x", encoding="utf-8") as handle:
                handle.write(text + "\n")
        except OSError as exc:
            raise CommandError(f"OUTPUT_WRITE_FAILED: {exc}") from exc
