"""対象の神社と地物の照合（r3 §E-5、受け入れ条件 F-01）。

返すのは「照合ラベル」だけ。EXACT・CANDIDATE は G1 PASS ではなく、
Production Linkage も作らない。同一の神社かどうかの確定は母艦が行う。

正規化は、既存の住所の構造化の決まり（Stage 1）のうち文字表記に関わるものだけを使う：
NFKC、dash 異体字の統一（ー は変えない）、前後の空白の除去、連続する空白の整理。
「神社」の削除・旧字の変換・別称の推測・部分一致・距離だけの一致はしない。

探索の状態（SearchStatus）は既定値なしの必須引数。探索が完了していないとき、
「見つからなかった」という否定の結果を返さない。
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from enum import Enum
from typing import Iterable, Optional, Sequence

from .extraction import ShrineFeature, feature_sort_key


class SearchStatus(str, Enum):
    """探索の状態（呼び出し側が渡す。Phase 1A では取得の処理を持たない）。"""

    COMPLETE = "COMPLETE"  # 探索範囲のデータをすべて取得・解析できた
    COMPLETE_WITH_404 = "COMPLETE_WITH_404"  # 一部が 404（404 の意味は UNVERIFIED）
    INCOMPLETE = "INCOMPLETE"  # 解析失敗・中断・予算超過・停止などで未完了


class MatchLabel(str, Enum):
    """照合ラベル。同定の確定ではない。"""

    EXACT = "EXACT"  # 正式名と1件だけ一致し、別称でほかの地物に一致しない
    CANDIDATE = "CANDIDATE"  # 正式名の一致はなく、別称と1件だけ一致
    AMBIGUOUS = "AMBIGUOUS"  # 正式名・別称で一致する地物が合わせて2件以上
    NONE = "NONE"  # 探索範囲に神社の地物はあるが、名前が一致しない
    NO_FEATURE = "NO_FEATURE"  # 探索範囲に神社の地物が0件
    SEARCH_INCOMPLETE = "SEARCH_INCOMPLETE"  # 探索が完了していないため結論を出さない


# 既存の Stage 1 が統一の対象とする dash 異体字（ー U+30FC は含めない）
_DASH_VARIANTS = "－‐‑‒–—―−"
_DASH_TABLE = str.maketrans({ch: "-" for ch in _DASH_VARIANTS})
_SPACES = re.compile(r"\s+")


def normalize_name(value: str) -> str:
    """名前の表記だけを正規化する（Stage 1 の文字表記の部分）。"""
    text = unicodedata.normalize("NFKC", value)
    text = text.translate(_DASH_TABLE)
    text = _SPACES.sub(" ", text).strip()
    return text


@dataclass(frozen=True)
class MatchTarget:
    """照合する対象の神社（Phase 1A では合成の対象だけ）。"""

    target_ref: str
    official_name: str
    aliases: tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if not isinstance(self.target_ref, str) or not self.target_ref:
            raise ValueError("target_ref は空でない文字列にしてください")
        if not isinstance(self.official_name, str) or not self.official_name.strip():
            raise ValueError("official_name は空でない文字列にしてください")


@dataclass(frozen=True)
class MatchResult:
    """照合の結果。

    Attributes:
        target_ref: 対象の参照。
        label: 照合ラベル。
        features: 一致した地物（label が EXACT・CANDIDATE・AMBIGUOUS のとき）。
            探索が COMPLETE_WITH_404 のときは「暫定の候補」としてだけ残す。
        provisional_label: 探索が COMPLETE_WITH_404 で一致があったときの暫定ラベル。
            それ以外は None。
        coverage_complete: 探索範囲をすべて取得できたか（COMPLETE のときだけ True）。
        reason: 判定の理由。
        search_status: 呼び出し側が渡した探索の状態。
        search_scope: 呼び出し側が渡した探索の範囲の識別子。
    """

    target_ref: str
    label: MatchLabel
    features: tuple[ShrineFeature, ...]
    provisional_label: Optional[MatchLabel]
    coverage_complete: bool
    reason: str
    search_status: SearchStatus
    search_scope: str

    @property
    def feature_ids(self) -> tuple[Optional[str], ...]:
        return tuple(f.source_feature_id for f in self.features)


def match_target(
    target: MatchTarget,
    features: Iterable[ShrineFeature],
    *,
    search_status: SearchStatus,
    search_scope: str,
) -> MatchResult:
    """対象の神社と、探索範囲の中の神社の地物を照合する。

    Args:
        target: 対象の神社。
        features: 呼び出し側で探索範囲に絞り込み済みの神社の地物（Phase 1A）。
        search_status: 探索の状態。既定値はない（必ず渡す）。
        search_scope: 探索の範囲の識別子。空にできない。
    """
    if not isinstance(search_status, SearchStatus):
        raise TypeError("search_status は SearchStatus で渡してください")
    if not isinstance(search_scope, str) or not search_scope.strip():
        raise ValueError("search_scope は空でない文字列にしてください")
    if not isinstance(target, MatchTarget):
        raise TypeError("target は MatchTarget で渡してください")

    def result(
        label: MatchLabel,
        reason: str,
        matched: Sequence[ShrineFeature] = (),
        provisional: Optional[MatchLabel] = None,
    ) -> MatchResult:
        return MatchResult(
            target_ref=target.target_ref,
            label=label,
            features=tuple(matched),
            provisional_label=provisional,
            coverage_complete=search_status is SearchStatus.COMPLETE,
            reason=reason,
            search_status=search_status,
            search_scope=search_scope,
        )

    if search_status is SearchStatus.INCOMPLETE:
        return result(MatchLabel.SEARCH_INCOMPLETE, "SEARCH_NOT_COMPLETED")

    feature_list = list(features)
    label, matched = _label_by_name(target, feature_list)

    if search_status is SearchStatus.COMPLETE_WITH_404:
        if label in (MatchLabel.NONE, MatchLabel.NO_FEATURE):
            # 取得できなかったタイルがあるので、否定の結果を出さない
            return result(MatchLabel.SEARCH_INCOMPLETE, "NO_MATCH_BUT_COVERAGE_HAS_404")
        return result(
            MatchLabel.SEARCH_INCOMPLETE,
            "PROVISIONAL_MATCH_COVERAGE_HAS_404",
            matched,
            provisional=label,
        )

    reasons = {
        MatchLabel.EXACT: "OFFICIAL_NAME_UNIQUE_MATCH",
        MatchLabel.CANDIDATE: "ALIAS_UNIQUE_MATCH",
        MatchLabel.AMBIGUOUS: "MULTIPLE_MATCHES",
        MatchLabel.NONE: "NO_NAME_MATCH_IN_SEARCHED_SCOPE",
        MatchLabel.NO_FEATURE: "NO_SHRINE_FEATURE_IN_SEARCHED_SCOPE",
    }
    return result(label, reasons[label], matched)


def _label_by_name(
    target: MatchTarget, features: list[ShrineFeature]
) -> tuple[MatchLabel, list[ShrineFeature]]:
    """名前だけで照合ラベルを決める（探索の状態は見ない）。"""
    if not features:
        return MatchLabel.NO_FEATURE, []

    official = normalize_name(target.official_name)
    aliases = {normalize_name(a) for a in target.aliases if isinstance(a, str) and a.strip()}
    aliases.discard(official)

    official_hits: list[int] = []
    alias_hits: list[int] = []
    for position, feature in enumerate(features):
        if feature.text is None:
            continue
        name = normalize_name(feature.text)
        if name == official:
            official_hits.append(position)
        elif name in aliases:
            alias_hits.append(position)

    hit_positions = sorted(set(official_hits) | set(alias_hits))
    matched = sorted((features[p] for p in hit_positions), key=feature_sort_key)
    if not hit_positions:
        return MatchLabel.NONE, []
    if len(hit_positions) >= 2:
        return MatchLabel.AMBIGUOUS, matched
    if official_hits:
        return MatchLabel.EXACT, matched
    return MatchLabel.CANDIDATE, matched
