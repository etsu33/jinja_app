"""タイル番号の計算（Phase 1B 設計 A-2）。標準ライブラリだけを使う純粋な関数。

- ズームは 15 だけ（ALLOWED_ZOOMS）。
- 経度は -180 以上 180 未満、緯度は -85.0511287798 より大きく 85.0511287798 以下。
- 計算は標準の Web メルカトルのタイル式。
- タイルの西端と北端を含み、東端と南端を含まない（B1-06：決定的な境界の規則）。
- 経度は、浮動小数点の値をそのまま分数（fractions.Fraction）にして計算するので、
  境界ちょうどの値も、その直前・直後の値も、正確に割り当てられる。
- 緯度は、近似で求めた行を、tile_bounds と同じ式の境界の緯度と比べて確定する。
  このため lonlat_to_tile と tile_bounds の結果は必ず一致する。
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from fractions import Fraction
from typing import Any

ALLOWED_ZOOMS = frozenset({15})
MIN_LON = -180.0
MAX_LON_EXCLUSIVE = 180.0
MAX_LAT = 85.0511287798
MIN_LAT_EXCLUSIVE = -85.0511287798
_TILE_PATTERN = re.compile(r"^(\d+)/(\d+)/(\d+)$")


class TileError(ValueError):
    """タイルの値・座標が範囲の外のときの例外。"""


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


@dataclass(frozen=True, order=True)
class TileKey:
    """タイルの番号。並び順は (z, x, y) の昇順。"""

    z: int
    x: int
    y: int

    def __post_init__(self) -> None:
        if not (_is_int(self.z) and _is_int(self.x) and _is_int(self.y)):
            raise TileError("z・x・y は整数にしてください")
        if self.z not in ALLOWED_ZOOMS:
            raise TileError(f"ズーム {self.z} は使えません（使えるのは {sorted(ALLOWED_ZOOMS)}）")
        n = 1 << self.z
        if not (0 <= self.x < n and 0 <= self.y < n):
            raise TileError("x・y がズームの範囲の外です")

    def __str__(self) -> str:
        return f"{self.z}/{self.x}/{self.y}"

    @classmethod
    def from_string(cls, value: str) -> "TileKey":
        """ "z/x/y" の文字列から戻す。形が違えば TileError。"""
        if not isinstance(value, str):
            raise TileError("タイルの文字列ではありません")
        match = _TILE_PATTERN.match(value)
        if match is None:
            raise TileError(f"タイルの文字列の形が違います: {value!r}")
        z, x, y = (int(part) for part in match.groups())
        return cls(z, x, y)


def check_lonlat(lon: Any, lat: Any) -> None:
    """経度・緯度が使える範囲にあるかを確かめる。だめなら TileError。"""
    if not (_is_number(lon) and _is_number(lat)):
        raise TileError("経度・緯度は数値にしてください")
    if not (math.isfinite(lon) and math.isfinite(lat)):
        raise TileError("経度・緯度は有限の値にしてください")
    if not (MIN_LON <= lon < MAX_LON_EXCLUSIVE):
        raise TileError("経度は -180 以上 180 未満にしてください")
    if not (MIN_LAT_EXCLUSIVE < lat <= MAX_LAT):
        raise TileError("緯度は Web メルカトルの範囲にしてください")


def check_zoom(zoom: Any) -> None:
    if not _is_int(zoom) or zoom not in ALLOWED_ZOOMS:
        raise TileError(f"ズーム {zoom!r} は使えません（使えるのは {sorted(ALLOWED_ZOOMS)}）")


def lonlat_to_tile(lon: float, lat: float, zoom: int) -> TileKey:
    """経度・緯度を含むタイルを返す（西端・北端を含む）。"""
    check_zoom(zoom)
    check_lonlat(lon, lat)
    n = 1 << zoom
    x = math.floor((Fraction(lon) + 180) * n / 360)
    x = min(max(x, 0), n - 1)
    y_float = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * n
    y = min(max(math.floor(y_float), 0), n - 1)
    # 北端を含み、南端を含まない：row_north(y+1) < lat <= row_north(y)
    while y > 0 and lat > _row_north(y, n):
        y -= 1
    while y < n - 1 and lat <= _row_north(y + 1, n):
        y += 1
    return TileKey(zoom, x, y)


def _row_north(y: int, n: int) -> float:
    """行 y の北端の緯度（tile_bounds と同じ式）。"""
    return math.degrees(math.atan(math.sinh(math.pi * (1.0 - 2.0 * y / n))))


def tile_bounds(tile: TileKey) -> tuple[float, float, float, float]:
    """タイルの (西, 南, 東, 北) の経度・緯度を返す。"""
    n = 1 << tile.z
    west = float(Fraction(tile.x * 360, n) - 180)
    east = float(Fraction((tile.x + 1) * 360, n) - 180)
    return west, _row_north(tile.y + 1, n), east, _row_north(tile.y, n)
