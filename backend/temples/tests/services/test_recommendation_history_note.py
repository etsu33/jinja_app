"""recommendation_reason_v4_detail.history_note の契約テスト。

docs/core/recommendation-reason-contract.md「history_note」に従う。
"""

from __future__ import annotations

import pytest

from temples.services.concierge_chat import (
    _attach_recommendation_reason_quality,
    _build_score_v3_candidate_profile,
)
from temples.services.recommendation_reason_v4 import build_history_note

CONTENT = "検証神社は古くからこの地にあったという由緒を持つ。"
HEDGED = "検証神社は古くからこの地にあったという由緒を持つと伝えられています。"


def _history(content=CONTENT, *, history_type="founding", confidence="high", sort_order=0):
    return {
        "history_type": history_type,
        "title": "検証用由緒",
        "content": content,
        "sort_order": sort_order,
        "confidence": confidence,
    }


def _rec(histories=(), *, deities=(), **overrides):
    return {
        "shrine_id": 900,
        "name": "検証神社",
        "knowledge_deities": list(deities),
        "knowledge_histories": list(histories),
        **overrides,
    }


def _note(rec):
    return build_history_note(_build_score_v3_candidate_profile(rec))


def _detail(rec):
    _attach_recommendation_reason_quality(recs={"recommendations": [rec]}, interpretation_profile={})
    return rec["recommendation_reason_v4_detail"]


@pytest.mark.parametrize(
    ("history_type", "confidence", "expected"),
    [
        ("founding", "high", CONTENT),
        ("founding", "", CONTENT),
        ("founding", "medium", HEDGED),
        ("tradition", "high", HEDGED),
        ("tradition", "", HEDGED),
        ("tradition", "medium", HEDGED),
    ],
)
def test_text_follows_reason_strength(history_type, confidence, expected):
    note = _note(_rec([_history(history_type=history_type, confidence=confidence)]))
    assert note == {"history_type": history_type, "text": expected}


def test_already_hedged_tradition_is_not_hedged_twice():
    note = _note(_rec([_history("この地で祀られてきたと伝えられている。", history_type="tradition")]))
    assert note == {"history_type": "tradition", "text": "この地で祀られてきたと伝えられている。"}


@pytest.mark.parametrize("history_type", ["founding", "tradition"])
def test_low_confidence_is_excluded(history_type):
    assert _note(_rec([_history(history_type=history_type, confidence="low")])) is None


def test_legacy_description_is_excluded():
    rec = _rec(description="出典の確認が無い説明文。")
    assert _build_score_v3_candidate_profile(rec)["shrine_history"] == "出典の確認が無い説明文。"
    assert _note(rec) is None


def test_no_history_returns_none():
    assert _note(_rec()) is None
    assert build_history_note(None) is None


def test_uses_the_same_history_as_fact():
    rec = _rec([_history("2番目。", sort_order=1), _history("1番目。", history_type="historical_event")])
    detail = _detail(rec)
    assert detail["history_note"] == {"history_type": "historical_event", "text": "1番目。"}
    assert detail["fact"]["shrine_history"] == "1番目。"


def test_note_is_present_with_deity_and_leaves_reason_unchanged():
    """祭神があっても由緒を返し、推薦理由の文へは混ぜない。"""
    rec = _rec(
        [_history(history_type="tradition")],
        deities=[{"display_name": "天照大御神", "sort_order": 0, "confidence": "high"}],
    )
    detail = _detail(rec)
    assert detail["fact"]["deity"] == "天照大御神"
    assert detail["history_note"] == {"history_type": "tradition", "text": HEDGED}
    assert "由緒を持つ" not in detail["reason_text"]
    assert detail["reason_text"] == rec["recommendation_reason_v4"]
    assert "history_note" not in detail["fact"]
