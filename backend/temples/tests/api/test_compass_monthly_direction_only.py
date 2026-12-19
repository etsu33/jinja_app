"""Synthetic API regressions for the direction-only Monthly cutover."""
import json
from unittest.mock import patch

import pytest
from temples.domain.need_tags import NEED_TAGS
from temples.models import Shrine
from temples.services.compass_direction_only_core import get_compass_direction_only_candidates
from temples.tests.support.recommendation_eligibility import attach_usable_deity_fact

pytestmark = pytest.mark.django_db
URL = "/api/compass/recommendations/"
ORIGIN = {"lat": 30.5, "lng": 140.5}
DIRECTION = {"referenceDirections": ["北"], "calculationMethod": "annual_monthly_kyusei_v1"}


def shrine(name, offset, *, eligible=True):
    item = Shrine(name_jp=name, address="合成住所", latitude=30.5 + offset, longitude=140.5)
    Shrine.objects.bulk_create([item])
    if eligible:
        attach_usable_deity_fact(item, display_name="合成祭神")
    return item


def request(client, **extra):
    data = {"origin": ORIGIN, "birthdate": "1990-01-01", "target_date": "2026-09-15", **extra}
    return client.post(URL, data=json.dumps(data), content_type="application/json")


def test_mrank_01_to_06_membership_order_distance_and_truncation(client):
    far = shrine("合成遠", 0.08)
    middle = shrine("合成中", 0.04)
    tie1 = shrine("合成同距離一", 0.02)
    tie2 = shrine("合成同距離二", 0.02)
    nearest = shrine("合成近", 0.01)
    expected = [nearest.pk, tie1.pk, tie2.pk, middle.pk, far.pk]
    core = get_compass_direction_only_candidates(origin=ORIGIN, direction_context=DIRECTION)
    assert [x["shrine_id"] for x in core.candidates] == expected
    distances = [x["distance_m"] for x in core.candidates]
    assert distances == sorted(distances) and distances[1] == distances[2]
    print("synthetic direction-only IDs/distances:", list(zip(expected, distances)))
    assert core.candidates[1]["shrine_id"] < core.candidates[2]["shrine_id"]
    assert len(NEED_TAGS) == 15
    with patch("temples.api_views_compass.build_compass_direction_runtime", return_value=DIRECTION):
        for purpose in [None, *sorted(NEED_TAGS)]:
            response = request(client, **({} if purpose is None else {"purpose": purpose}))
            assert response.status_code == 200
            body = response.json()
            assert body["purpose"] == purpose
            assert [x["shrine_id"] for x in body["recommendations"]] == expected[:3]
            assert [x["distance_m"] for x in body["recommendations"]] == distances[:3]
            assert body["distance_candidate_count"] == 5
            assert all("reason" not in x and "reason_facts" not in x and "breakdown" not in x for x in body["recommendations"])
            assert all(x.get("shrine_facts") for x in body["recommendations"])


@pytest.mark.parametrize("value", [None, "", "  "])
def test_mrank_12_empty_legacy_purpose_is_accepted(client, value):
    with patch("temples.api_views_compass.build_compass_direction_runtime", return_value=DIRECTION):
        response = request(client, purpose=value)
    assert response.status_code == 200 and response.json()["purpose"] is None


def test_mrank_08_10_ineligible_and_off_direction_not_supplemented(client):
    shrine("合成根拠なし", 0.02, eligible=False)
    shrine("合成逆方向", -0.02)
    with patch("temples.api_views_compass.build_compass_direction_runtime", return_value=DIRECTION):
        body = request(client).json()
    assert body["state"] == "direction_zero_candidates"
    assert body["recommendations"] == []


def test_mrank_04_legacy_purpose_score_does_not_override_distance(client):
    from temples.services.compass_recommendation_orchestrator import get_compass_recommendations

    near = shrine("合成学問神社", 0.02)
    far = shrine("合成仕事神社", 0.08)
    Shrine.objects.filter(pk=near.pk).update(goriyaku="学問成就")
    Shrine.objects.filter(pk=far.pk).update(goriyaku="仕事運祈願")
    old = get_compass_recommendations(purpose="career", origin=ORIGIN, direction_context=DIRECTION)
    assert old.recommendations[0]["shrine_id"] == far.pk
    with patch("temples.api_views_compass.build_compass_direction_runtime", return_value=DIRECTION):
        result = request(client, purpose="career").json()
    assert [x["shrine_id"] for x in result["recommendations"]] == [near.pk, far.pk]
    assert result["recommendations"][0]["distance_m"] < result["recommendations"][1]["distance_m"]
