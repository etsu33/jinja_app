"""神社の地物の抽出（r3 §E-4）。

処理の順番：
1. Field Profile の分類規則で、神社の地物だけを残す。
2. 座標を検査する（変換・補正はしない。異常なら除外して理由を残す）。
3. 点の意味を3つに分ける（地物の位置／文字の表示開始位置／確定できない）。
4. 重複を扱う（ID・座標・比較する属性がすべて一致するときだけまとめる）。

ここで決めないこと：同一の神社かどうか（Identity）、位置の採用（Gate）。
"""

from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass
from enum import Enum
from types import MappingProxyType
from typing import Any, Iterable, Mapping, Optional

from .adapters import FieldProfile, RawFeature, require_verified


class PointSemantics(str, Enum):
    """点の座標が何を指すか。"""

    FEATURE_LOCATION = "FEATURE_LOCATION"  # 地物の位置
    TEXT_ANCHOR = "TEXT_ANCHOR"  # 文字の表示開始位置（位置根拠にしない）
    UNDETERMINED = "UNDETERMINED"  # 配信属性から確定できない（HOLD 候補）


# 警告・HOLD 候補の理由コード
FEATURE_ID_MISSING = "FEATURE_ID_MISSING"
FEATURE_ID_CONFLICT = "FEATURE_ID_CONFLICT"
FEATURE_ATTRIBUTE_CONFLICT = "FEATURE_ATTRIBUTE_CONFLICT"
DUPLICATE_SUSPECT = "DUPLICATE_SUSPECT"
TEXT_MISSING = "TEXT_MISSING"
COORDINATE_REFERENCE_UNVERIFIED = "COORDINATE_REFERENCE_UNVERIFIED"
POINT_SEMANTICS_UNDETERMINED = "POINT_SEMANTICS_UNDETERMINED"
TEXT_ANCHOR_NOT_POSITION_EVIDENCE = "TEXT_ANCHOR_NOT_POSITION_EVIDENCE"

# 除外の理由コード
COORD_INVALID = "COORD_INVALID"
COORD_OUT_OF_RANGE = "COORD_OUT_OF_RANGE"
COORD_ORDER_SUSPECT = "COORD_ORDER_SUSPECT"

# 経度・緯度の取り違えを疑うための、日本付近を大まかに囲む矩形（判定用の候補値）。
# 位置の採用や範囲の絞り込みには使わない。
_ORDER_CHECK_LON = (122.0, 154.0)
_ORDER_CHECK_LAT = (20.0, 46.0)


@dataclass(frozen=True)
class ShrineFeature:
    """抽出した神社の地物。

    Attributes:
        source_id: 取得元の識別子。
        source_feature_id: 地物ID（ないときは None。同一性の根拠には使わない）。
        coordinate_raw: 配信された座標（経度, 緯度）。変換していない。
        point_semantics: 点の意味。
        text: 注記の文字（名前）。ないときは None。
        tile_keys: この地物が現れたタイルの識別子（重複をまとめたときは複数）。
        properties: 属性の写し（読み取り専用）。
        warnings: 警告の理由コード（昇順）。
        hold_candidate_reasons: HOLD 候補の理由コード（昇順）。
    """

    source_id: str
    source_feature_id: Optional[str]
    coordinate_raw: tuple[float, float]
    point_semantics: PointSemantics
    text: Optional[str]
    tile_keys: tuple[str, ...]
    properties: Mapping[str, Any]
    warnings: tuple[str, ...]
    hold_candidate_reasons: tuple[str, ...]

    @property
    def position_evidence_eligible_by_semantics(self) -> bool:
        """点の意味から見て、位置根拠の材料になりうるか（判定ではない）。"""
        return self.point_semantics is PointSemantics.FEATURE_LOCATION


@dataclass(frozen=True)
class RejectedFeature:
    """除外した地物と理由。"""

    source_id: str
    index: int
    tile_key: Optional[str]
    reason: str


@dataclass(frozen=True)
class ExtractionResult:
    """抽出の結果。"""

    features: tuple[ShrineFeature, ...]
    rejected: tuple[RejectedFeature, ...]
    not_shrine_count: int


def _is_number(value: Any) -> bool:
    """bool を除く int・float だけを数値とみなす（文字列の数字は数値にしない）。"""
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def check_coordinate(coordinates: Any) -> tuple[Optional[tuple[float, float]], Optional[str]]:
    """座標を検査する。正しければ (座標, None)、だめなら (None, 理由) を返す。

    変換・補正はしない。経度・緯度の取り違えが疑われても入れ替えない。
    """
    if not isinstance(coordinates, (list, tuple)) or len(coordinates) != 2:
        return None, COORD_INVALID
    lon, lat = coordinates
    if not (_is_number(lon) and _is_number(lat)):
        return None, COORD_INVALID
    if not (math.isfinite(lon) and math.isfinite(lat)):
        return None, COORD_INVALID
    in_japan = _in_box(lon, lat)
    if not in_japan and _in_box(lat, lon):
        return None, COORD_ORDER_SUSPECT
    if not (-180.0 <= lon <= 180.0 and -90.0 <= lat <= 90.0):
        return None, COORD_OUT_OF_RANGE
    return (lon, lat), None


def _in_box(lon: float, lat: float) -> bool:
    return (
        _ORDER_CHECK_LON[0] <= lon <= _ORDER_CHECK_LON[1]
        and _ORDER_CHECK_LAT[0] <= lat <= _ORDER_CHECK_LAT[1]
    )


def _string_or_none(value: Any) -> Optional[str]:
    if isinstance(value, str) and value != "":
        return value
    return None


def _semantics(properties: Mapping[str, Any], profile: FieldProfile) -> PointSemantics:
    """点の意味を決める。規則がない・属性がない・知らない値なら UNDETERMINED。"""
    if profile.semantics_attr is None:
        return PointSemantics.UNDETERMINED
    value = properties.get(profile.semantics_attr)
    if profile.semantics_accept_int and type(value) is int:
        value = str(value)
    if not isinstance(value, str):
        return PointSemantics.UNDETERMINED
    name = profile.semantics_map.get(value)
    if name is None:
        return PointSemantics.UNDETERMINED
    return PointSemantics(name)


def _is_shrine(properties: Mapping[str, Any], profile: FieldProfile) -> bool:
    if profile.class_attr is None:
        return False
    value = properties.get(profile.class_attr)
    return isinstance(value, str) and value in profile.shrine_class_values


@dataclass
class _Draft:
    """重複を扱う前の途中データ。"""

    raw: RawFeature
    feature_id: Optional[str]
    coordinate: tuple[float, float]
    semantics: PointSemantics
    text: Optional[str]
    compare_values: tuple[tuple[str, str], ...]
    tile_keys: set[str]
    warnings: set[str]


def _compare_values(properties: Mapping[str, Any], profile: FieldProfile) -> tuple:
    """比較する属性の値を、順番を固定した組にする（repr で型の違いも区別する）。"""
    return tuple((name, repr(properties.get(name))) for name in profile.comparison_attrs)


def extract_shrine_features(
    raw_features: Iterable[RawFeature], profile: FieldProfile
) -> ExtractionResult:
    """RawFeature の一覧から神社の地物を抽出する。

    出力の並び順は入力の順番に依存しない（地物ID・座標・文字・タイルで並べる）。
    """
    require_verified(profile)

    drafts: list[_Draft] = []
    rejected: list[RejectedFeature] = []
    not_shrine = 0

    for raw in raw_features:
        props = raw.properties
        if not _is_shrine(props, profile):
            not_shrine += 1
            continue
        coordinate, reason = check_coordinate(raw.coordinates)
        if coordinate is None:
            rejected.append(RejectedFeature(raw.source_id, raw.index, raw.tile_key, str(reason)))
            continue
        warnings: set[str] = set()
        if not profile.coordinate_reference_verified:
            warnings.add(COORDINATE_REFERENCE_UNVERIFIED)
        feature_id = (
            _string_or_none(props.get(profile.feature_id_attr)) if profile.feature_id_attr else None
        )
        if feature_id is None:
            warnings.add(FEATURE_ID_MISSING)
        text = _string_or_none(props.get(profile.text_attr)) if profile.text_attr else None
        if text is None:
            warnings.add(TEXT_MISSING)
        drafts.append(
            _Draft(
                raw=raw,
                feature_id=feature_id,
                coordinate=coordinate,
                semantics=_semantics(props, profile),
                text=text,
                compare_values=_compare_values(props, profile),
                tile_keys={raw.tile_key} if raw.tile_key is not None else set(),
                warnings=warnings,
            )
        )

    merged = _merge_identical(drafts)
    _flag_id_conflicts(merged)
    _flag_missing_id_duplicates(merged)

    features = sorted((_to_feature(d) for d in merged), key=feature_sort_key)
    rejected.sort(key=lambda r: (r.source_id, r.tile_key or "", r.index, r.reason))
    return ExtractionResult(
        features=tuple(features), rejected=tuple(rejected), not_shrine_count=not_shrine
    )


def _merge_identical(drafts: list[_Draft]) -> list[_Draft]:
    """地物ID・座標・比較する属性・点の意味・文字がすべて一致するものだけをまとめる。

    ID のない地物はまとめない（ID なしで同一とみなす根拠がないため）。
    """
    merged: list[_Draft] = []
    groups: dict[tuple, list[_Draft]] = defaultdict(list)
    for draft in drafts:
        if draft.feature_id is None:
            merged.append(draft)
            continue
        key = (
            draft.raw.source_id,
            draft.feature_id,
            draft.coordinate,
            draft.compare_values,
            draft.semantics,
            draft.text,
        )
        groups[key].append(draft)
    for group in groups.values():
        # 代表は入力の順番に依存しないように選ぶ（タイル・並び順・属性で最小のもの）
        representative = min(group, key=_draft_order)
        for other in group:
            if other is not representative:
                representative.tile_keys |= other.tile_keys
                representative.warnings |= other.warnings
        merged.append(representative)
    return merged


def _draft_order(draft: _Draft) -> tuple:
    return (
        draft.raw.tile_key or "",
        draft.raw.index,
        tuple(sorted((k, repr(v)) for k, v in draft.raw.properties.items())),
    )


def _flag_id_conflicts(drafts: list[_Draft]) -> None:
    """同じ地物IDで中身が違う記録に印を付ける（まとめずに両方残す）。"""
    groups: dict[tuple[str, str], list[_Draft]] = defaultdict(list)
    for draft in drafts:
        if draft.feature_id is not None:
            groups[(draft.raw.source_id, draft.feature_id)].append(draft)
    for group in groups.values():
        if len(group) < 2:
            continue
        coordinates = {d.coordinate for d in group}
        code = FEATURE_ID_CONFLICT if len(coordinates) > 1 else FEATURE_ATTRIBUTE_CONFLICT
        for draft in group:
            draft.warnings.add(code)


def _flag_missing_id_duplicates(drafts: list[_Draft]) -> None:
    """ID のない地物で、同じ座標・同じ文字のものが複数あれば印を付ける（まとめない）。"""
    groups: dict[tuple, list[_Draft]] = defaultdict(list)
    for draft in drafts:
        if draft.feature_id is None:
            groups[(draft.raw.source_id, draft.coordinate, draft.text)].append(draft)
    for group in groups.values():
        if len(group) > 1:
            for draft in group:
                draft.warnings.add(DUPLICATE_SUSPECT)


_HOLD_CODES = frozenset({FEATURE_ID_CONFLICT, FEATURE_ATTRIBUTE_CONFLICT, DUPLICATE_SUSPECT, COORDINATE_REFERENCE_UNVERIFIED})


def _to_feature(draft: _Draft) -> ShrineFeature:
    warnings = set(draft.warnings)
    hold = {code for code in warnings if code in _HOLD_CODES}
    if draft.semantics is PointSemantics.UNDETERMINED:
        hold.add(POINT_SEMANTICS_UNDETERMINED)
    if draft.semantics is PointSemantics.TEXT_ANCHOR:
        warnings.add(TEXT_ANCHOR_NOT_POSITION_EVIDENCE)
    return ShrineFeature(
        source_id=draft.raw.source_id,
        source_feature_id=draft.feature_id,
        coordinate_raw=draft.coordinate,
        point_semantics=draft.semantics,
        text=draft.text,
        tile_keys=tuple(sorted(draft.tile_keys)),
        properties=MappingProxyType(dict(draft.raw.properties)),
        warnings=tuple(sorted(warnings)),
        hold_candidate_reasons=tuple(sorted(hold)),
    )


def feature_sort_key(feature: ShrineFeature) -> tuple:
    return (
        feature.source_id,
        feature.source_feature_id or "",
        feature.coordinate_raw,
        feature.text or "",
        feature.point_semantics.value,
        feature.tile_keys,
        tuple(sorted((k, repr(v)) for k, v in feature.properties.items())),
    )
