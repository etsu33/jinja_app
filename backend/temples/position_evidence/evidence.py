"""G2 の個別評価に出す材料の記録（r3 §E-6）。

この記録は「材料」までで、判定を含まない。
- position_status・gate_result・pass・hold などの判定のキーを持たない。
- primary の位置の取得元を自動で決めない。
- 書き出し（DB・ドライブ・ファイル）をしない。辞書を返すだけ。

合成データからの記録は evidence_kind="SYNTHETIC_TEST" として、実データと区別する。
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Mapping, Optional

from .extraction import PointSemantics, ShrineFeature
from .matching import MatchLabel, MatchResult, MatchTarget

# 記録に入れてはいけないキー（判定を表すもの）
FORBIDDEN_OUTPUT_KEYS = frozenset({"position_status", "gate_result", "pass", "hold"})

EVIDENCE_KIND_SYNTHETIC = "SYNTHETIC_TEST"
EVIDENCE_KIND_SOURCE = "SOURCE"

# 利用条件の状態（r3 §E-6）。Phase 1A の既定は、個別回答の適用範囲が未確認の状態。
TERMS_INDIVIDUAL_RESPONSE_PENDING = "INDIVIDUAL_RESPONSE_PENDING"
TERMS_PUBLIC_TERMS_ONLY = "PUBLIC_TERMS_ONLY"
TERMS_NOT_APPLICABLE_SYNTHETIC = "NOT_APPLICABLE_SYNTHETIC"

DECISION_SCOPE = "MATERIAL_FOR_INDIVIDUAL_REVIEW_ONLY"
RECORD_SCHEMA_VERSION = "position-evidence-record/phase1a-v1"


class RetentionCategory(str, Enum):
    """保存対象の区分（r3 §E-6、GSI-R02）。"""

    RAW_TILE = "RAW_TILE"
    EXTRACTED_COORDINATE = "EXTRACTED_COORDINATE"
    FEATURE_ID = "FEATURE_ID"
    ATTRIBUTES = "ATTRIBUTES"
    URL_AND_TIMESTAMP = "URL_AND_TIMESTAMP"
    HASH_AND_HTTP_METADATA = "HASH_AND_HTTP_METADATA"
    POSITION_EVIDENCE_RECORD = "POSITION_EVIDENCE_RECORD"


@dataclass(frozen=True)
class RetentionPolicy:
    """区分ごとに保存してよいかを持つ。既定はすべて保存しない（GSI-3）。

    Phase 1A は保存の処理を持たない。この方針は判定に使うだけ。
    """

    allowed: frozenset[RetentionCategory] = field(default_factory=frozenset)

    def allows(self, category: RetentionCategory) -> bool:
        return category in self.allowed


@dataclass(frozen=True)
class SourceMetadata:
    """取得元の情報（呼び出し側が渡す。時刻も呼び出し側が決めて決定性を保つ）。"""

    source_id: str
    is_synthetic: bool
    data_version: Optional[str]
    retrieved_at: Optional[str]
    url: Optional[str]
    attribution: Optional[str]
    terms_status: str = TERMS_INDIVIDUAL_RESPONSE_PENDING


def _feature_record(feature: ShrineFeature) -> dict[str, Any]:
    return {
        "source_feature_id": feature.source_feature_id,
        "coordinate_raw": [feature.coordinate_raw[0], feature.coordinate_raw[1]],
        "point_semantics": feature.point_semantics.value,
        "position_evidence_eligible_by_semantics": (
            feature.point_semantics is PointSemantics.FEATURE_LOCATION
        ),
        "text": feature.text,
        "tile_keys": list(feature.tile_keys),
        "warnings": list(feature.warnings),
        "hold_candidate_reasons": list(feature.hold_candidate_reasons),
    }


def build_evidence_record(
    target: MatchTarget,
    match: MatchResult,
    source: SourceMetadata,
    *,
    extraction_warnings: tuple[str, ...] = (),
) -> dict[str, Any]:
    """照合の結果から、G2 の個別評価に出す材料の記録を作る。

    - 一致した地物は "candidates" に並べる。探索が COMPLETE_WITH_404 のときは
      暫定の候補（provisional）として残し、coverage_complete を False にする。
    - 判定のキーは入れない。primary の位置の取得元は決めない。
    """
    if match.target_ref != target.target_ref:
        raise ValueError("target と match の target_ref が一致しません")
    if not isinstance(source, SourceMetadata):
        raise TypeError("source は SourceMetadata で渡してください")

    candidates = [_feature_record(f) for f in match.features]
    hold_reasons: set[str] = set()
    for feature in match.features:
        hold_reasons.update(feature.hold_candidate_reasons)
    if match.label is MatchLabel.AMBIGUOUS:
        hold_reasons.add("MATCH_AMBIGUOUS")
    if match.label is MatchLabel.SEARCH_INCOMPLETE:
        hold_reasons.add("SEARCH_INCOMPLETE")

    terms_status = TERMS_NOT_APPLICABLE_SYNTHETIC if source.is_synthetic else source.terms_status
    record: dict[str, Any] = {
        "record_schema_version": RECORD_SCHEMA_VERSION,
        "evidence_kind": EVIDENCE_KIND_SYNTHETIC if source.is_synthetic else EVIDENCE_KIND_SOURCE,
        "decision_scope": DECISION_SCOPE,
        "target_ref": target.target_ref,
        "source": {
            "source_id": source.source_id,
            "data_version": source.data_version,
            "retrieved_at": source.retrieved_at,
            "url": source.url,
            "attribution": source.attribution,
            "terms_status": terms_status,
        },
        "match": {
            "label": match.label.value,
            "provisional_label": (
                match.provisional_label.value if match.provisional_label else None
            ),
            "candidates_are_provisional": match.provisional_label is not None,
            "reason": match.reason,
        },
        "search_status": match.search_status.value,
        "search_scope": match.search_scope,
        "coverage_complete": match.coverage_complete,
        "result_scope_note": "SEARCHED_SCOPE_ONLY",
        "candidates": candidates,
        "hold_candidate_reasons": sorted(hold_reasons),
        "warnings": sorted(set(extraction_warnings)),
    }
    assert_no_forbidden_keys(record)
    return record


def assert_no_forbidden_keys(value: Any, path: str = "") -> None:
    """判定のキーが入っていないことを、入れ子まで確かめる。入っていれば ValueError。"""
    if isinstance(value, Mapping):
        for key, child in value.items():
            if isinstance(key, str) and key.lower() in FORBIDDEN_OUTPUT_KEYS:
                raise ValueError(f"判定のキーは出力できません: {path}{key}")
            assert_no_forbidden_keys(child, f"{path}{key}.")
    elif isinstance(value, (list, tuple)):
        for i, child in enumerate(value):
            assert_no_forbidden_keys(child, f"{path}[{i}].")
