"""Offline tests for the pilot manifest and execution preconditions."""
import copy
import datetime
import gzip
import hashlib
import json

import pytest

from temples import gsi_pilot_acquisition as pilot
from temples.position_evidence.acquisition import TilePlan
from temples.position_evidence.tiles import TileKey, lonlat_to_tile


def manifest():
    shrines = []
    union = set()
    for i, (key, (name, aliases)) in enumerate(pilot.SHRINES.items()):
        lon, lat = 140.5 + i * 0.1, 30.5
        center = lonlat_to_tile(lon, lat, 15)
        tiles = sorted(TileKey(15, center.x + x, center.y + y) for x in (-1, 0, 1) for y in (-1, 0, 1))
        union.update(tiles)
        shrines.append({"candidate_id": key, "official_name": name, "aliases": list(aliases),
                        "official_address": "合成住所", "seed": {"lon": lon, "lat": lat,
                        "source": "合成", "source_url": None, "datum": "UNRECORDED",
                        "use": "TILE_SELECTION_ONLY"}, "center_tile": str(center),
                        "tiles": list(map(str, tiles))})
    plan = TilePlan.create("synthetic-run", union)
    return {"schema": "gsi-pilot-acquisition-manifest/v1", "run_id": "synthetic-run",
            "prepared_on": "2026-12-19", "dataset": pilot.DATASET, "zoom": 15,
            "url_template": pilot.URL_TEMPLATE, "profile_id": pilot.PROFILE_ID,
            "tile_rule": pilot.TILE_RULE, "limits": dict(pilot.LIMITS),
            "attribution": pilot.ATTRIBUTION,
            "execution_authorization": {"status": "NOT_GRANTED", "approval_ref": None},
            "shrines": shrines, "tiles": [str(t) for t in plan.tiles], "plan_sha256": plan.plan_sha256}


def encoded(data):
    return json.dumps(data, ensure_ascii=False).encode()


def test_acq_01_valid_manifest_is_deterministic():
    raw = encoded(manifest())
    assert pilot.validate_manifest(raw) == pilot.validate_manifest(raw)


@pytest.mark.parametrize("field", ["schema", "dataset", "zoom", "url_template", "profile_id", "tile_rule", "attribution", "plan_sha256"])
def test_acq_02_changed_constants_are_rejected(field):
    data = manifest()
    data[field] = "unexpected"
    with pytest.raises(pilot.ManifestRejected):
        pilot.validate_manifest(encoded(data))


@pytest.mark.parametrize("value", [True, 36.0, 37])
def test_acq_02_invalid_limits(value):
    data = manifest()
    data["limits"]["max_initial_requests"] = value
    with pytest.raises(pilot.ManifestRejected):
        pilot.validate_manifest(encoded(data))


def test_acq_02_missing_unknown_duplicate_and_tile_changes():
    data = manifest()
    for changed in (dict(data, unexpected=1), {k: v for k, v in data.items() if k != "zoom"}):
        with pytest.raises(pilot.ManifestRejected):
            pilot.validate_manifest(encoded(changed))
    with pytest.raises(pilot.ManifestRejected):
        pilot.validate_manifest(b'{"schema": 1, "schema": 2}')
    data["shrines"][0]["tiles"].pop()
    with pytest.raises(pilot.ManifestRejected):
        pilot.validate_manifest(encoded(data))


@pytest.mark.parametrize("change", ["missing", "duplicate", "extra", "unapproved", "name", "alias", "swapped"])
def test_acq_03_exact_four_identities(change):
    data = manifest()
    shrines = data["shrines"]
    if change == "missing": shrines.pop()
    if change == "duplicate": shrines[-1] = copy.deepcopy(shrines[0])
    if change == "extra": shrines.append(copy.deepcopy(shrines[0]))
    if change == "unapproved": shrines[0]["candidate_id"] = "wave0-029"
    if change == "name": shrines[0]["official_name"] = "合成神社"
    if change == "alias": shrines[-1]["aliases"] = []
    if change == "swapped": shrines[0]["candidate_id"], shrines[1]["candidate_id"] = shrines[1]["candidate_id"], shrines[0]["candidate_id"]
    with pytest.raises(pilot.ManifestRejected):
        pilot.validate_manifest(encoded(data))


def test_acq_06_not_granted_rejected_before_path(tmp_path):
    validated = pilot.validate_manifest(encoded(manifest()))
    with pytest.raises(pilot.ManifestRejected, match="not granted"):
        pilot.validate_execution(validated, str(tmp_path / "manifest.json"), validated.digest, "2026-12-19", today=datetime.date(2026, 12, 19))
    assert list(tmp_path.iterdir()) == []


def test_acq_06_context_and_report_must_both_match(tmp_path, monkeypatch):
    data = manifest()
    data["execution_authorization"] = {"status": "GRANTED", "approval_ref": "synthetic approval"}
    raw = encoded(data)
    path = tmp_path / "manifest.json"
    path.write_bytes(raw)
    report = tmp_path / "PILOT_EXECUTION_READINESS_2026-12-19.md"
    report.write_bytes(b"synthetic readiness")
    validated = pilot.validate_manifest(raw)
    kwargs = {"today": datetime.date(2026, 12, 19)}
    args = (validated, str(path), validated.digest, "2026-12-19")
    with pytest.raises(pilot.ManifestRejected): pilot.validate_execution(*args, **kwargs)
    monkeypatch.setattr(pilot, "APPROVED_CONTEXT_DIR_SHA256", hashlib.sha256(str(tmp_path).encode()).hexdigest())
    with pytest.raises(pilot.ManifestRejected): pilot.validate_execution(*args, **kwargs)
    monkeypatch.setattr(pilot, "APPROVED_READINESS_REPORT_SHA256", hashlib.sha256(report.read_bytes()).hexdigest())
    assert pilot.validate_execution(*args, **kwargs) == tmp_path / "acquisition-run-01"
    (tmp_path / "acquisition-run-01").mkdir()
    with pytest.raises(pilot.ManifestRejected): pilot.validate_execution(*args, **kwargs)


class FakeResponse:
    def __init__(self, status_code=200, chunks=(), headers=None):
        self.status_code = status_code
        self._chunks = list(chunks)
        self.headers = headers or {}
        self.closed = False

    def iter_content(self, chunk_size):
        assert chunk_size <= 65536
        yield from self._chunks

    def close(self):
        self.closed = True


class FakeSession:
    def __init__(self, response):
        self.response = response
        self.calls = []
        self.headers = {}
        self.trust_env = True

    def get(self, url, **kwargs):
        self.calls.append((url, kwargs))
        return self.response


def test_acq_09_10_transport_streams_and_counts_cumulative_bytes(tmp_path):
    journal = pilot.ExecutionJournal(tmp_path / "journal.jsonl")
    session = FakeSession(FakeResponse(chunks=[b"ab", b"c"]))
    transport = pilot.GSIHttpTransport(journal=journal, session=session,
                                       clock=lambda: 0.0, sleep=lambda _: None)
    response = transport.fetch(TileKey(15, 1, 2))
    assert response.body == b"abc"
    assert transport.bytes_received == 3
    assert session.calls[0][1]["stream"] is True
    assert session.calls[0][1]["allow_redirects"] is False
    assert session.calls[0][1]["timeout"] == (10.0, 30.0)
    assert "REQUEST_STARTED" in (tmp_path / "journal.jsonl").read_text()
    assert "REQUEST_FINISHED" in (tmp_path / "journal.jsonl").read_text()


def test_acq_11_gzip_is_bounded_and_other_encoding_is_rejected(tmp_path):
    body = b'{"type":"FeatureCollection","features":[]}'
    compressed = gzip.compress(body)
    journal = pilot.ExecutionJournal(tmp_path / "journal.jsonl")
    response = FakeResponse(chunks=[compressed], headers={"Content-Encoding": "gzip"})
    transport = pilot.GSIHttpTransport(journal=journal, session=FakeSession(response),
                                       clock=lambda: 0.0, sleep=lambda _: None)
    assert transport.fetch(TileKey(15, 1, 2)).body == body
    bad = FakeResponse(chunks=[b"x"], headers={"Content-Encoding": "br"})
    transport = pilot.GSIHttpTransport(journal=pilot.ExecutionJournal(tmp_path / "bad.jsonl"),
                                       session=FakeSession(bad), clock=lambda: 0.0,
                                       sleep=lambda _: None)
    with pytest.raises(pilot.UnsupportedContentEncoding):
        transport.fetch(TileKey(15, 1, 2))


def test_acq_14_journal_failure_prevents_http_send(tmp_path):
    class BrokenJournal:
        def append(self, _event):
            raise pilot.JournalWriteError("blocked")

    session = FakeSession(FakeResponse())
    transport = pilot.GSIHttpTransport(journal=BrokenJournal(), session=session,
                                       clock=lambda: 0.0, sleep=lambda _: None)
    with pytest.raises(pilot.JournalWriteError):
        transport.fetch(TileKey(15, 1, 2))
    assert session.calls == []
