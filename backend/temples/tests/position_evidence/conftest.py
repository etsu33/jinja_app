"""Position Evidence Phase 1A のテスト共通部品。

- 外部通信と名前解決を、このディレクトリのすべてのテストで止める（autouse）。
- 合成 Fixture を読む部品（承認済みの上限：1ファイル 1,000,000 バイト、
  1回の実行で 100 ファイル、合計 100,000,000 バイト）。
- 合成の GeoJSON を組み立てる部品（属性名はすべて syn_ で始まる）。

合成の座標は、海上の矩形（経度 140.5 付近・緯度 30.5 付近）の架空の値だけを使う。
実在の神社の座標・記録は使わない。

このファイルは GIS のモジュールを import しない（既存の収集規則で外されないため）。
"""

from __future__ import annotations

import json
import socket
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Optional

import pytest

FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures"

# 承認済みの上限（母艦判断 2026-12-03：FIXTURE_LIMIT）
APPROVED_MAX_FILE_BYTES = 1_000_000
APPROVED_MAX_FILES = 100
APPROVED_MAX_TOTAL_BYTES = 100_000_000
ALLOWED_SUFFIXES = frozenset({".geojson", ".json"})

# 合成の座標の基準（海上の架空の点）
SYN_LON = 140.5
SYN_LAT = 30.5


class NetworkBlocked(RuntimeError):
    """テスト中に外部通信・名前解決をしようとしたときの例外。"""


class FixtureRejected(Exception):
    """合成 Fixture の読み込みを拒否したときの例外。"""


def _blocked(*_args: Any, **_kwargs: Any) -> Any:
    raise NetworkBlocked("Position Evidence のテストでは外部通信・名前解決をしません")


# ---- 親の conftest（backend/temples/tests/conftest.py）の DB を使う autouse fixture を、
# このディレクトリの中だけで無効にする ----
# 親の conftest には、すべてのテストで DB を使う autouse fixture がある
# （_ensure_shrine_coords(db)・_ensure_shrine_exists(db)・_reset_shrine_id_sequence）。
# Phase 1A のテストは DB を使わない決まりなので、同じ名前の fixture で上書きする。
# pytest は、近い conftest の同名 fixture を優先する。親の conftest は変更しない。


@pytest.fixture(autouse=True)
def _ensure_shrine_coords() -> None:
    """親の同名 fixture（DB を使う）を、このディレクトリでは何もしないものにする。"""


@pytest.fixture(autouse=True)
def _ensure_shrine_exists() -> None:
    """親の同名 fixture（DB に Shrine を作る）を、このディレクトリでは何もしないものにする。"""


@pytest.fixture(autouse=True)
def _reset_shrine_id_sequence() -> None:
    """親の同名 fixture（DB のシーケンスを操作する）を、このディレクトリでは何もしないものにする。"""


@pytest.fixture(autouse=True)
def _block_network(monkeypatch: pytest.MonkeyPatch) -> None:
    """外部への接続と名前解決を止める。"""
    monkeypatch.setattr(socket.socket, "connect", _blocked)
    monkeypatch.setattr(socket.socket, "connect_ex", _blocked)
    monkeypatch.setattr(socket, "create_connection", _blocked)
    monkeypatch.setattr(socket, "getaddrinfo", _blocked)
    monkeypatch.setattr(socket, "gethostbyname", _blocked)
    monkeypatch.setattr(socket, "gethostbyname_ex", _blocked)


class SyntheticFixtureReader:
    """合成 Fixture を読む部品。汎用のファイル読み込みには使わない。

    - base_dir の下にある、拡張子 .geojson / .json のファイルだけを読む。
    - 絶対パス・base_dir の外に出るパス・シンボリックリンクを拒否する。
    - 1ファイルの大きさ、読んだファイルの数、合計の大きさに上限を持つ。
      同じファイルを2回読んでも、数と合計は1回分として数える。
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
        # パスの途中を含めて、シンボリックリンクを拒否する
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


@pytest.fixture(scope="session")
def synthetic_fixtures() -> SyntheticFixtureReader:
    """この実行で共有する合成 Fixture の読み込み部品（承認済みの上限）。"""
    return SyntheticFixtureReader(FIXTURE_DIR)


@pytest.fixture
def fixture_reader_class() -> type[SyntheticFixtureReader]:
    return SyntheticFixtureReader


def _feature(
    *,
    fid: Optional[str] = "syn-f-001",
    text: Optional[str] = "合成神社",
    cls: Optional[str] = "syn_shrine",
    anchor: Optional[str] = "syn_feature",
    lon: Any = SYN_LON,
    lat: Any = SYN_LAT,
    coordinates: Any = None,
    extra: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """合成の Point Feature を1件作る。None の属性は入れない。"""
    props: dict[str, Any] = {}
    if cls is not None:
        props["syn_class"] = cls
    if fid is not None:
        props["syn_fid"] = fid
    if text is not None:
        props["syn_text"] = text
    if anchor is not None:
        props["syn_anchor"] = anchor
    if extra:
        props.update(extra)
    coords = coordinates if coordinates is not None else [lon, lat]
    return {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": coords},
        "properties": props,
    }


def _body(features: list[dict[str, Any]]) -> bytes:
    """Feature の一覧から FeatureCollection の本文（bytes）を作る。"""
    return json.dumps(
        {"type": "FeatureCollection", "features": features}, ensure_ascii=False
    ).encode("utf-8")


@pytest.fixture
def synth() -> SimpleNamespace:
    """合成の GeoJSON を組み立てる部品。"""
    return SimpleNamespace(feature=_feature, body=_body, lon=SYN_LON, lat=SYN_LAT)
