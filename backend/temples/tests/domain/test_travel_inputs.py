# -*- coding: utf-8 -*-
"""英語版（travel）の入力：興味の6択と地域（都道府県）のテスト。

正本はドライブ「海外市場向け推薦機能拡張 指示書 v1.1」の4章①② と「興味の対応表」タブ。
temples/domain/travel_inputs.py はその写し。
"""

import pytest

from temples.domain.feature_words_en import FEATURE_WORDS
from temples.domain.travel_inputs import (
    TRAVEL_INTERESTS,
    TRAVEL_REGIONS,
    filter_candidates_by_region,
    merge_request_feature_ids,
    resolve_travel_interest,
    resolve_travel_region,
)

VOCAB = {w.id for w in FEATURE_WORDS}


def test_interest_ids_and_labels_match_the_drive_table():
    assert [(i.id, i.label) for i in TRAVEL_INTERESTS] == [
        ("japanese_history", "Japanese History"),
        ("mythology_legends", "Mythology & Legends"),
        ("sacred_nature", "Sacred Nature"),
        ("architecture_treasures", "Architecture & Treasures"),
        ("goshuin_charms", "Goshuin & Charms"),
        ("rituals_performances", "Rituals & Performances"),
    ]


def test_every_interest_word_exists_in_the_vocabulary():
    for interest in TRAVEL_INTERESTS:
        assert interest.word_ids, interest.id
        assert set(interest.word_ids) <= VOCAB, interest.id


def test_decided_placements_2026_11_29():
    by_id = {i.id: set(i.word_ids) for i in TRAVEL_INTERESTS}
    assert "F_FESTIVAL" in by_id["rituals_performances"]
    assert {"S_VIEW", "S_POND"} <= by_id["sacred_nature"]
    assert "ST_SYNCRETISM" in by_id["mythology_legends"]


def test_words_left_out_of_every_interest():
    used = {w for i in TRAVEL_INTERESTS for w in i.word_ids}
    left_out = {
        "S_STEPS", "ST_POP_CULTURE", "F_PHOTO", "F_HIKE", "F_URBAN_OASIS",
        "F_DOG", "F_CAFE", "F_QUIET", "S_FLOWERS", "S_AUTUMN",
    }
    assert used.isdisjoint(left_out)
    assert used | left_out == VOCAB


@pytest.mark.parametrize("value", ["japanese_history", " Japanese_History "])
def test_resolve_interest(value):
    assert resolve_travel_interest(value).id == "japanese_history"


@pytest.mark.parametrize("value", [None, "", "sumo", 3, "Japanese History"])
def test_resolve_interest_rejects_unknown(value):
    assert resolve_travel_interest(value) is None


def test_merge_keeps_vocabulary_order_and_dedupes():
    goshuin = resolve_travel_interest("goshuin_charms")
    assert merge_request_feature_ids(["F_QUIET", "F_GOSHUIN"], goshuin) == [
        "F_QUIET",
        "F_GOSHUIN",
        "F_CHARM",
    ]
    assert merge_request_feature_ids(["F_QUIET"], None) == ["F_QUIET"]


def test_there_are_47_prefectures():
    assert len(TRAVEL_REGIONS) == 47
    assert len({r.address_prefix for r in TRAVEL_REGIONS}) == 47


@pytest.mark.parametrize(
    "value,expected",
    [
        ("Tokyo", "東京都"),
        ("tokyo", "東京都"),
        ("Tokyo Prefecture", "東京都"),
        ("東京都", "東京都"),
        ("Kyoto", "京都府"),
        ("Hokkaido", "北海道"),
        ("Kanagawa", "神奈川県"),
        ("Kanagawa-ken", "神奈川県"),
    ],
)
def test_resolve_region(value, expected):
    assert resolve_travel_region(value).address_prefix == expected


@pytest.mark.parametrize("value", [None, "", "Hakone", "Atlantis", "東京", 13])
def test_resolve_region_rejects_unknown(value):
    # エリア（Hakone など）は扱わない（2026-11-29）
    assert resolve_travel_region(value) is None


def test_filter_by_region_uses_address_prefix_only():
    kyoto = resolve_travel_region("Kyoto")
    candidates = [
        {"name": "A", "address": "京都府京都市伏見区"},
        {"name": "B", "address": "東京都千代田区"},
        # 「京都」で始まっても東京都の住所は外れる（東京都の中の「京都」を拾わない）
        {"name": "C", "address": "東京都京都区"},
        {"name": "D", "address": ""},
        {"name": "E"},
    ]
    assert [c["name"] for c in filter_candidates_by_region(candidates, kyoto)] == ["A"]
