"""取得元ごとの違いを閉じ込める層（r3 §E-2）。

- FieldProfile：属性名と意味の対応表。取得元の配信仕様に依存する部分はここだけに置く。
- SourceAdapter：本文（bytes）を RawFeature の一覧に変える最小のインターフェース。
- GeoJsonAnnoAdapter：GeoJSON の FeatureCollection を解析する実装。

国土地理院の配信属性（属性名・分類コード・地物ID・点の意味の判別方法）は
公式仕様で確認できていない（UNVERIFIED）。このため GSI_ANNO_PROFILE_UNVERIFIED は
中身を空にしてあり、使おうとすると ProfileNotVerified になる。

このモジュールは外部通信をしない。HTTP クライアントも持たない。
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import Any, Mapping, Optional

# 解析結果の状態
PARSE_OK = "OK"
PARSE_ERROR = "PARSE_ERROR"  # JSON として読めない
SCHEMA_ERROR = "SCHEMA_ERROR"  # JSON だが FeatureCollection の形でない

# 点の意味の名前（extraction.PointSemantics の値と一致させる）
SEMANTICS_FEATURE_LOCATION = "FEATURE_LOCATION"
SEMANTICS_TEXT_ANCHOR = "TEXT_ANCHOR"
_ALLOWED_SEMANTICS_NAMES = frozenset({SEMANTICS_FEATURE_LOCATION, SEMANTICS_TEXT_ANCHOR})


class ProfileNotVerified(Exception):
    """公式仕様で確認できていない Field Profile を使おうとしたときの例外。"""


@dataclass(frozen=True)
class FieldProfile:
    """属性名と意味の対応表。

    Attributes:
        profile_id: Profile の識別子。
        verified: 中身が確認済みかどうか。False の Profile は使えない。
        is_synthetic: 合成データ用かどうか（出力で実データと区別するため）。
        class_attr: 地物の分類を表す属性名。
        shrine_class_values: 神社とみなす分類の値。
        text_attr: 注記の文字（名前）を表す属性名。
        feature_id_attr: 地物IDを表す属性名。
        semantics_attr: 点の意味を判別する属性名。
        semantics_map: semantics_attr の値 → 点の意味の名前
            （"FEATURE_LOCATION" または "TEXT_ANCHOR"）。
            ここにない値は、点の意味が確定できない（UNDETERMINED）として扱う。
        comparison_attrs: 重複をまとめるときに一致を確かめる属性名。
    """

    profile_id: str
    verified: bool
    is_synthetic: bool
    class_attr: Optional[str]
    shrine_class_values: frozenset[str]
    text_attr: Optional[str]
    feature_id_attr: Optional[str]
    semantics_attr: Optional[str]
    semantics_map: Mapping[str, str] = field(default_factory=lambda: MappingProxyType({}))
    comparison_attrs: tuple[str, ...] = ()

    def __post_init__(self) -> None:
        for name in self.semantics_map.values():
            if name not in _ALLOWED_SEMANTICS_NAMES:
                raise ValueError(f"semantics_map に使えない点の意味の名前があります: {name!r}")


def require_verified(profile: FieldProfile) -> FieldProfile:
    """確認済みの Profile だけを通す。未確認なら ProfileNotVerified を投げる。"""
    if not profile.verified:
        raise ProfileNotVerified(
            f"Field Profile '{profile.profile_id}' は公式仕様で確認できていないため使えません"
        )
    return profile


# 合成テスト用の Profile。属性名はすべて架空（syn_ で始まる）。
SYNTHETIC_TEST_PROFILE = FieldProfile(
    profile_id="synthetic-test-v1",
    verified=True,
    is_synthetic=True,
    class_attr="syn_class",
    shrine_class_values=frozenset({"syn_shrine"}),
    text_attr="syn_text",
    feature_id_attr="syn_fid",
    semantics_attr="syn_anchor",
    semantics_map=MappingProxyType(
        {
            "syn_feature": SEMANTICS_FEATURE_LOCATION,
            "syn_label": SEMANTICS_TEXT_ANCHOR,
        }
    ),
    comparison_attrs=("syn_class", "syn_text", "syn_anchor"),
)

# 国土地理院の注記タイル用の Profile。配信属性が UNVERIFIED のため、中身は空のまま。
# 属性名・分類コード・判別規則を推測で入れてはいけない（r3 §B、GSI-R07）。
GSI_ANNO_PROFILE_UNVERIFIED = FieldProfile(
    profile_id="gsi-experimental-anno-unverified",
    verified=False,
    is_synthetic=False,
    class_attr=None,
    shrine_class_values=frozenset(),
    text_attr=None,
    feature_id_attr=None,
    semantics_attr=None,
    semantics_map=MappingProxyType({}),
    comparison_attrs=(),
)


@dataclass(frozen=True)
class RawFeature:
    """解析しただけの地物。座標・属性は配信されたままの値を持つ（変換しない）。

    Attributes:
        source_id: 取得元の識別子。
        index: 本文の中での並び順（0 から）。
        geometry_type: geometry の type（例："Point"）。
        coordinates: geometry の coordinates をそのまま持つ。
        properties: properties の写し（読み取り専用）。
        tile_key: 呼び出し側が渡すタイルの識別子（Phase 1A では任意の文字列）。
    """

    source_id: str
    index: int
    geometry_type: str
    coordinates: Any
    properties: Mapping[str, Any]
    tile_key: Optional[str] = None


@dataclass(frozen=True)
class ParseResult:
    """1つの本文の解析結果。"""

    status: str
    features: tuple[RawFeature, ...] = ()
    non_point_count: int = 0
    invalid_feature_count: int = 0
    warnings: tuple[str, ...] = ()


class SourceAdapter(ABC):
    """取得元ごとの解析の入口。通信は持たない（Phase 1A）。"""

    source_id: str

    def __init__(self, profile: FieldProfile) -> None:
        self.profile = require_verified(profile)

    @property
    def is_synthetic(self) -> bool:
        return self.profile.is_synthetic

    @abstractmethod
    def parse(self, body: bytes, *, tile_key: Optional[str] = None) -> ParseResult:
        """本文を解析して ParseResult を返す。"""


class GeoJsonAnnoAdapter(SourceAdapter):
    """GeoJSON の FeatureCollection を解析する Adapter。

    - 点（Point）だけを RawFeature にする。点以外は数えるだけ。
    - 形の崩れた Feature は数えて warnings に残し、ほかの Feature の解析は続ける。
    - 本文全体が JSON として読めなければ PARSE_ERROR、
      FeatureCollection の形でなければ SCHEMA_ERROR を返す（地物は0件）。
    """

    def __init__(self, profile: FieldProfile, *, source_id: str) -> None:
        super().__init__(profile)
        if not isinstance(source_id, str) or not source_id:
            raise ValueError("source_id は空でない文字列にしてください")
        self.source_id = source_id

    def parse(self, body: bytes, *, tile_key: Optional[str] = None) -> ParseResult:
        if not isinstance(body, (bytes, bytearray)):
            raise TypeError("body は bytes にしてください")
        try:
            data = json.loads(bytes(body).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return ParseResult(status=PARSE_ERROR, warnings=("BODY_NOT_JSON",))

        if not isinstance(data, dict) or data.get("type") != "FeatureCollection":
            return ParseResult(status=SCHEMA_ERROR, warnings=("NOT_FEATURE_COLLECTION",))
        raw_features = data.get("features")
        if not isinstance(raw_features, list):
            return ParseResult(status=SCHEMA_ERROR, warnings=("FEATURES_NOT_LIST",))

        features: list[RawFeature] = []
        non_point = 0
        invalid = 0
        warnings: list[str] = []
        for index, item in enumerate(raw_features):
            parsed = self._parse_feature(index, item, tile_key)
            if parsed == "NON_POINT":
                non_point += 1
            elif isinstance(parsed, str):
                invalid += 1
                warnings.append(f"{parsed}@{index}")
            else:
                features.append(parsed)

        return ParseResult(
            status=PARSE_OK,
            features=tuple(features),
            non_point_count=non_point,
            invalid_feature_count=invalid,
            warnings=tuple(warnings),
        )

    def _parse_feature(self, index: int, item: Any, tile_key: Optional[str]) -> RawFeature | str:
        """1件の Feature を解析する。解析できない理由は文字列で返す。"""
        if not isinstance(item, dict) or item.get("type") != "Feature":
            return "FEATURE_NOT_OBJECT"
        geometry = item.get("geometry")
        if not isinstance(geometry, dict) or not isinstance(geometry.get("type"), str):
            return "GEOMETRY_INVALID"
        if geometry["type"] != "Point":
            return "NON_POINT"
        if "coordinates" not in geometry:
            return "COORDINATES_MISSING"
        properties = item.get("properties")
        if properties is None:
            properties = {}
        if not isinstance(properties, dict):
            return "PROPERTIES_NOT_OBJECT"
        return RawFeature(
            source_id=self.source_id,
            index=index,
            geometry_type="Point",
            coordinates=geometry["coordinates"],
            properties=MappingProxyType(dict(properties)),
            tile_key=tile_key,
        )
