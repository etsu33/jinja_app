"""探索範囲（区域）から取得計画のタイルを決める（Phase 1B 設計 A-3）。

このモジュールは幾何のライブラリを直接読み込まない。区域は RegionLike
（下のインターフェース）として受け取る。

理由：マージ済みの Phase 1A の安全テスト（F04-02・T-SAF-14）は、このパッケージの
すべてのファイルで GIS のモジュールの読み込みを禁じている。母艦判断 J-07 により
Phase 1A のテストは変えないため、GeoDjango の幾何を使う実装（GeosRegion）は
管理コマンドのモジュールに置き、ここではインターフェースだけを使う。

扱うのは合成の Polygon・MultiPolygon だけ。実区域データの読み込み、e-Stat の取得、
住所の Geocoding は持たない。
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Iterable, Optional, Protocol, Sequence

from .extraction import ShrineFeature
from .tiles import (
    MAX_LAT,
    MAX_LON_EXCLUSIVE,
    MIN_LAT_EXCLUSIVE,
    MIN_LON,
    TileKey,
    check_zoom,
    lonlat_to_tile,
    tile_bounds,
)

REQUIRED_SRID = 4326
ALLOWED_GEOM_TYPES = frozenset({"Polygon", "MultiPolygon"})

# 範囲の判定の結果
RANGE_OK = "OK"
RANGE_INVALID = "RANGE_INVALID"
RANGE_EMPTY = "RANGE_EMPTY"
RANGE_OUT_OF_BOUNDS = "RANGE_OUT_OF_BOUNDS"
RANGE_TOO_LARGE = "RANGE_TOO_LARGE"
RANGE_EMPTY_PLAN = "RANGE_EMPTY_PLAN"


class RegionLike(Protocol):
    """区域が持つべき最小のインターフェース（経度・緯度、SRID 4326）。"""

    @property
    def srid(self) -> Optional[int]: ...

    @property
    def geom_type(self) -> str: ...

    def is_empty(self) -> bool: ...

    def is_valid(self) -> bool: ...

    def extent(self) -> tuple[float, float, float, float]:
        """(西, 南, 東, 北)。"""
        ...

    def intersects_bounds(self, west: float, south: float, east: float, north: float) -> bool:
        """区域が矩形と交わるか（辺で接するだけでも True）。"""
        ...

    def covers_lonlat(self, lon: float, lat: float) -> bool:
        """区域が点を覆うか（境界上も True）。"""
        ...

    def wkt(self) -> str: ...


@dataclass(frozen=True)
class RangeResult:
    """範囲の判定の結果。"""

    status: str
    tiles: tuple[TileKey, ...] = ()
    bbox_tile_count: int = 0
    reason: str = ""


def bbox_tile_span(
    extent: tuple[float, float, float, float], zoom: int
) -> tuple[TileKey, TileKey, int]:
    """外接矩形の北西・南東のタイルと、その矩形のタイル数（掛け算）を返す。"""
    west, south, east, north = extent
    north_west = lonlat_to_tile(west, north, zoom)
    south_east = lonlat_to_tile(east, south, zoom)
    count = (south_east.x - north_west.x + 1) * (south_east.y - north_west.y + 1)
    return north_west, south_east, count


def _within_bounds(extent: tuple[float, float, float, float]) -> bool:
    west, south, east, north = extent
    return (
        MIN_LON <= west <= east < MAX_LON_EXCLUSIVE
        and MIN_LAT_EXCLUSIVE < south <= north <= MAX_LAT
    )


def resolve_range(region: RegionLike, *, zoom: int, max_tiles: int) -> RangeResult:
    """区域と交わるタイルを (z, x, y) の昇順で返す。

    外接矩形のタイル数を掛け算で求め、max_tiles を超えたら1枚も列挙せずに止める
    （母艦判断 J-04 = BBOX_PRECHECK_LIMIT）。
    """
    check_zoom(zoom)
    if not isinstance(max_tiles, int) or isinstance(max_tiles, bool) or max_tiles < 1:
        raise ValueError("max_tiles は 1 以上の整数にしてください")
    if region.geom_type not in ALLOWED_GEOM_TYPES:
        return RangeResult(RANGE_INVALID, reason="GEOM_TYPE_NOT_ALLOWED")
    if region.srid != REQUIRED_SRID:
        return RangeResult(RANGE_INVALID, reason="SRID_NOT_4326")
    if region.is_empty():
        return RangeResult(RANGE_EMPTY, reason="REGION_EMPTY")
    if not region.is_valid():
        return RangeResult(RANGE_INVALID, reason="REGION_NOT_VALID")
    extent = region.extent()
    if not _within_bounds(extent):
        return RangeResult(RANGE_OUT_OF_BOUNDS, reason="EXTENT_OUT_OF_BOUNDS")

    north_west, south_east, count = bbox_tile_span(extent, zoom)
    if count > max_tiles:
        return RangeResult(RANGE_TOO_LARGE, bbox_tile_count=count, reason="BBOX_EXCEEDS_MAX_TILES")

    tiles = []
    for x in range(north_west.x, south_east.x + 1):
        for y in range(north_west.y, south_east.y + 1):
            tile = TileKey(zoom, x, y)
            if region.intersects_bounds(*tile_bounds(tile)):
                tiles.append(tile)
    if not tiles:
        return RangeResult(RANGE_EMPTY_PLAN, bbox_tile_count=count, reason="NO_INTERSECTING_TILE")
    return RangeResult(RANGE_OK, tiles=tuple(sorted(tiles)), bbox_tile_count=count)


def filter_features_in_range(
    features: Iterable[ShrineFeature], region: RegionLike
) -> list[ShrineFeature]:
    """区域が覆う（境界上を含む）神社の地物だけを残す。並び順は保つ。"""
    return [f for f in features if region.covers_lonlat(*f.coordinate_raw)]


def region_feature_filter(
    region: RegionLike,
) -> Callable[[Sequence[ShrineFeature]], list[ShrineFeature]]:
    """取得の処理（acquisition.assemble_evidence）に渡す絞り込みの関数を作る。"""

    def _filter(features: Sequence[ShrineFeature]) -> list[ShrineFeature]:
        return filter_features_in_range(features, region)

    return _filter
