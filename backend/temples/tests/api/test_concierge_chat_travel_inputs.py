# -*- coding: utf-8 -*-
"""/api/concierge/chat/ の travel モードの入力（興味 interest・地域 region）の契約テスト。

- 地域：住所の先頭がその都道府県の候補だけ残す。0件でも他の県で埋めない。地域なしは絞らない
- 興味：対応表の特徴語を相談文の語に足して、並べ替えの語（request_ids）にする
- 知らない値は 400（クォータを使う前）
- travel でない相談は今までどおり（interest・region を送っても何もしない）
正本：ドライブ「海外市場向け推薦機能拡張 指示書 v1.1」4章①②・「興味の対応表」（2026-11-29）
"""

import json

import pytest

URL = "/api/concierge/chat/"
BASE = {"lat": 35.68, "lng": 139.76, "mode": "travel", "language": "en"}
CANDIDATES = [
    {"id": 1, "name": "東京の神社", "address": "東京都千代田区1"},
    {"id": 2, "name": "京都の神社", "address": "京都府京都市1"},
    {"id": 3, "name": "住所なし", "address": ""},
]


@pytest.fixture
def capture(monkeypatch):
    calls = []
    # 候補づくり（適格性の関門を含む）は別のテストの範囲なので、できあがった候補を返す。
    monkeypatch.setattr(
        "temples.api_views_concierge._build_chat_candidates_pipeline",
        lambda **kwargs: ([dict(c) for c in CANDIDATES], 0, len(CANDIDATES), len(CANDIDATES)),
    )

    def fake(**kwargs):
        calls.append(kwargs)
        return {"recommendations": [dict(c) for c in kwargs["candidates"]]}

    monkeypatch.setattr("temples.api_views_concierge.build_chat_recommendations", fake)
    return calls


def _post(client, payload):
    return client.post(URL, data=json.dumps({**BASE, **payload}), content_type="application/json")


@pytest.mark.django_db
def test_region_keeps_only_that_prefecture(client, capture):
    r = _post(client, {"query": "history", "region": "Tokyo"})
    assert r.status_code == 200
    assert [c["name"] for c in capture[-1]["candidates"]] == ["東京の神社"]
    assert capture[-1]["travel_include_all_candidates"] is True
    region = r.json()["feature_words_en"]["region"]
    assert region == {"id": "tokyo", "label": "Tokyo", "status": "ok", "candidate_count": 1}


@pytest.mark.django_db
def test_region_with_no_shrines_returns_zero_without_filling(client, capture):
    r = _post(client, {"query": "history", "region": "Hokkaido"})
    assert r.status_code == 200
    assert capture[-1]["candidates"] == []
    assert r.json()["data"]["recommendations"] == []
    assert r.json()["feature_words_en"]["region"]["status"] == "no_candidates"


@pytest.mark.django_db
def test_without_region_nothing_is_filtered(client, capture):
    r = _post(client, {"query": "history"})
    assert r.status_code == 200
    assert len(capture[-1]["candidates"]) == len(CANDIDATES)
    assert capture[-1]["travel_include_all_candidates"] is False
    assert r.json()["feature_words_en"]["region"] is None


@pytest.mark.django_db
def test_interest_words_are_added_to_request_ids(client, capture):
    r = _post(client, {"query": "somewhere quiet", "interest": "goshuin_charms"})
    assert r.status_code == 200
    payload = r.json()["feature_words_en"]
    assert payload["interest"] == "goshuin_charms"
    assert payload["ids"] == ["F_QUIET"]
    assert payload["request_ids"] == ["F_QUIET", "F_GOSHUIN", "F_CHARM"]
    assert capture[-1]["travel_request_feature_ids"] == ["F_QUIET", "F_GOSHUIN", "F_CHARM"]


@pytest.mark.django_db
def test_interest_without_text_uses_the_label_as_query(client, capture):
    r = _post(client, {"query": "", "interest": "japanese_history", "region": "Tokyo"})
    assert r.status_code == 200
    assert capture[-1]["query"] == "Japanese History"
    assert capture[-1]["travel_request_feature_ids"] == [
        "C_OLDEST", "ST_SHOGUN", "ST_SAMURAI", "ST_SCHOLAR", "ST_ANCIENT", "ST_IMPERIAL",
    ]


@pytest.mark.django_db
def test_no_text_and_no_interest_is_still_required(client, capture):
    r = _post(client, {"query": "", "region": "Tokyo"})
    assert r.status_code == 400
    assert not capture


@pytest.mark.django_db
@pytest.mark.parametrize(
    "extra,code",
    [({"region": "Hakone"}, "invalid_region"), ({"interest": "sumo"}, "invalid_interest")],
)
def test_unknown_values_are_rejected_before_recommending(client, capture, extra, code):
    r = _post(client, {"query": "history", **extra})
    assert r.status_code == 400
    assert r.json()["code"] == code
    assert not capture


@pytest.mark.django_db
def test_non_travel_requests_ignore_region_and_interest(client, capture):
    r = client.post(
        URL,
        data=json.dumps(
            {"lat": 35.68, "lng": 139.76, "query": "仕事", "region": "Hokkaido", "interest": "sumo"}
        ),
        content_type="application/json",
    )
    assert r.status_code == 200
    assert len(capture[-1]["candidates"]) == len(CANDIDATES)
    assert capture[-1]["travel_request_feature_ids"] is None
    assert "feature_words_en" not in r.json()
