"""Validation for a bounded GSI annotation pilot; acquisition remains separately gated."""
from __future__ import annotations

import hashlib
import json
import gzip
import os
import subprocess
import time
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterator, Mapping, Optional

from temples.position_evidence.acquisition import (
    AcquisitionOutcome,
    RequestBudget,
    RunState,
    StopReason,
    TilePlan,
    TileRecord,
    TileState,
    TransportConnectionError,
    TransportResponse,
    TransportTimeout,
    assemble_evidence,
    parse_result_to_dict,
    run_acquisition,
)
from temples.position_evidence.adapters import (
    GeoJsonAnnoAdapter,
    GSI_EXPERIMENTAL_ANNO_PROFILE_V1,
    ParseResult,
    SourceAdapter,
)
from temples.position_evidence.evidence import SourceMetadata
from temples.position_evidence.matching import MatchTarget
from temples.position_evidence.tiles import TileKey, lonlat_to_tile

DATASET = "experimental_anno"
URL_TEMPLATE = "https://cyberjapandata.gsi.go.jp/xyz/experimental_anno/{z}/{x}/{y}.geojson"
PROFILE_ID = "gsi-experimental-anno-dkgd-spec-v1.1"
TILE_RULE = "CENTER_PLUS_EIGHT_NEIGHBOURS"
ATTRIBUTION = "出典：国土地理院（ベクトルタイルを加工して作成）"
LIMITS = {"max_initial_requests": 36, "max_retries_total": 5, "max_total_requests": 41,
          "min_interval_seconds": 2, "max_received_bytes": 20_971_520}
SHRINES = {"wave0-026": ("鎌数伊勢大神宮", ()), "wave0-027": ("廣田神社", ()),
           "wave0-028": ("石浦神社", ()), "wave0-030": ("來宮神社", ("来宮神社",))}
APPROVED_CONTEXT_DIR_SHA256 = "72dad9c6aa32415e2d0dc5591d2adc83d0b6f4d14c26d4b076623250adc9def1"
APPROVED_READINESS_REPORT_SHA256 = "c7caf5ff03ac6ee7a1640b9a6806c91ea2aa43fbf93b8a3a5e46330cf266aa60"


class ManifestRejected(ValueError):
    """The manifest does not satisfy the approved pilot scope."""


def _object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ManifestRejected("duplicate JSON key")
        result[key] = value
    return result


def _fields(value: Any, names: set[str]) -> None:
    if not isinstance(value, dict) or set(value) != names:
        raise ManifestRejected("unexpected or missing fields")


def _tile(value: Any) -> TileKey:
    try:
        tile = TileKey.from_string(value)
    except ValueError as exc:
        raise ManifestRejected("invalid tile") from exc
    if str(tile) != value:
        raise ManifestRejected("noncanonical tile")
    return tile


@dataclass(frozen=True)
class ValidatedManifest:
    data: dict[str, Any]
    raw: bytes
    digest: str
    plan: TilePlan


def validate_manifest(raw: bytes) -> ValidatedManifest:
    try:
        data = json.loads(raw, object_pairs_hook=_object,
                          parse_constant=lambda _: (_ for _ in ()).throw(ManifestRejected("non-finite number")))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ManifestRejected("invalid JSON") from exc
    _fields(data, {"schema", "run_id", "prepared_on", "dataset", "zoom", "url_template",
                   "profile_id", "tile_rule", "limits", "attribution", "execution_authorization",
                   "shrines", "tiles", "plan_sha256"})
    expected = {"schema": "gsi-pilot-acquisition-manifest/v1", "dataset": DATASET,
                "zoom": 15, "url_template": URL_TEMPLATE, "profile_id": PROFILE_ID,
                "tile_rule": TILE_RULE, "attribution": ATTRIBUTION}
    if any(data[k] != v for k, v in expected.items()) or type(data["zoom"]) is not int:
        raise ManifestRejected("unexpected dataset settings")
    if not isinstance(data["run_id"], str) or not data["run_id"].strip():
        raise ManifestRejected("invalid run id")
    if not isinstance(data["prepared_on"], str) or not data["prepared_on"]:
        raise ManifestRejected("invalid preparation date")
    _fields(data["limits"], set(LIMITS))
    if any(type(data["limits"][k]) is not int or data["limits"][k] != v for k, v in LIMITS.items()):
        raise ManifestRejected("invalid limits")
    auth = data["execution_authorization"]
    _fields(auth, {"status", "approval_ref"})
    if auth["status"] not in ("GRANTED", "NOT_GRANTED") or not (auth["approval_ref"] is None or isinstance(auth["approval_ref"], str)):
        raise ManifestRejected("invalid authorization")
    if not isinstance(data["shrines"], list) or len(data["shrines"]) != 4:
        raise ManifestRejected("four approved shrines are required")
    seen: set[str] = set()
    union: set[TileKey] = set()
    for shrine in data["shrines"]:
        _fields(shrine, {"candidate_id", "official_name", "aliases", "official_address", "seed", "center_tile", "tiles"})
        key = shrine["candidate_id"]
        if not isinstance(key, str) or key in seen or key not in SHRINES:
            raise ManifestRejected("unknown or repeated shrine")
        seen.add(key)
        name, aliases = SHRINES[key]
        if shrine["official_name"] != name or shrine["aliases"] != list(aliases):
            raise ManifestRejected("shrine identity mismatch")
        if not isinstance(shrine["official_address"], str):
            raise ManifestRejected("invalid address")
        seed = shrine["seed"]
        _fields(seed, {"lon", "lat", "source", "source_url", "datum", "use"})
        if not all(isinstance(seed[k], str) and seed[k] for k in ("source", "datum", "use")) or not (seed["source_url"] is None or isinstance(seed["source_url"], str)):
            raise ManifestRejected("invalid seed metadata")
        try:
            center = lonlat_to_tile(seed["lon"], seed["lat"], 15)
            neighbours = sorted(TileKey(15, center.x + x, center.y + y) for x in (-1, 0, 1) for y in (-1, 0, 1))
        except (ValueError, TypeError) as exc:
            raise ManifestRejected("invalid seed") from exc
        if shrine["center_tile"] != str(center) or shrine["tiles"] != [str(t) for t in neighbours]:
            raise ManifestRejected("tile selection mismatch")
        union.update(neighbours)
    if seen != set(SHRINES) or not isinstance(data["tiles"], list) or data["tiles"] != [str(t) for t in sorted(union)] or len(union) > 36:
        raise ManifestRejected("invalid union")
    plan = TilePlan.create(data["run_id"], union)
    if data["plan_sha256"] != plan.plan_sha256:
        raise ManifestRejected("invalid plan digest")
    return ValidatedManifest(data, raw, hashlib.sha256(raw).hexdigest(), plan)


def validate_execution(manifest: ValidatedManifest, manifest_path: str, digest: str,
                       publication_checked_on: str, *, today=None):
    """Reject an unapproved run before any output directory or session is created."""
    import datetime
    import os
    import re
    import stat
    from pathlib import Path
    from zoneinfo import ZoneInfo

    if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest) or digest != manifest.digest:
        raise ManifestRejected("manifest digest mismatch")
    auth = manifest.data["execution_authorization"]
    if auth["status"] != "GRANTED" or not isinstance(auth["approval_ref"], str) or not auth["approval_ref"].strip():
        raise ManifestRejected("execution not granted")
    current = today if today is not None else datetime.datetime.now(ZoneInfo("Asia/Tokyo")).date()
    if publication_checked_on != current.isoformat():
        raise ManifestRejected("publication check date mismatch")
    if (not isinstance(manifest_path, str) or not manifest_path.startswith("/")
            or "//" in manifest_path or any(x in ("", ".", "..") for x in manifest_path.split("/")[1:])):
        raise ManifestRejected("manifest path must be a canonical absolute path")
    path = Path(manifest_path)
    parent = path.parent
    if hashlib.sha256(str(parent).encode("utf-8")).hexdigest() != APPROVED_CONTEXT_DIR_SHA256:
        raise ManifestRejected("unapproved context directory")
    cursor = Path(path.anchor)
    for part in path.parts[1:]:
        cursor = cursor / part
        try:
            mode = cursor.lstat().st_mode
        except OSError as exc:
            raise ManifestRejected("manifest path missing") from exc
        if stat.S_ISLNK(mode):
            raise ManifestRejected("symlink in manifest path")
    report = parent / "PILOT_EXECUTION_READINESS_2026-12-19.md"
    try:
        if stat.S_ISLNK(report.lstat().st_mode) or not report.is_file():
            raise ManifestRejected("invalid readiness report")
        if hashlib.sha256(report.read_bytes()).hexdigest() != APPROVED_READINESS_REPORT_SHA256:
            raise ManifestRejected("readiness report digest mismatch")
        if not parent.is_dir() or not path.is_file() or path.read_bytes() != manifest.raw:
            raise ManifestRejected("invalid manifest file")
    except OSError as exc:
        raise ManifestRejected("cannot inspect execution context") from exc
    repository = Path(__file__).resolve().parents[2]
    if os.path.commonpath((str(repository), str(parent))) == str(repository):
        raise ManifestRejected("output must be outside repository")
    output = parent / "acquisition-run-01"
    if os.path.lexists(output):
        raise ManifestRejected("output already exists")
    return output


class TransportDataLimitExceeded(Exception):
    """The cumulative compressed or expanded response limit was exceeded."""


class UnsupportedContentEncoding(Exception):
    """The response used a content encoding outside the approved set."""


class JournalWriteError(Exception):
    """The execution journal could not be durably appended."""


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class ExecutionJournal:
    """Append-only journal with a durable flush after every event."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.sequence = 0

    def append(self, event: Mapping[str, Any]) -> None:
        self.sequence += 1
        payload = {"sequence": self.sequence, **event}
        try:
            with self.path.open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(payload, ensure_ascii=False, sort_keys=True) + "\n")
                handle.flush()
                os.fsync(handle.fileno())
        except OSError as exc:
            raise JournalWriteError("journal を書けません") from exc


class GSIHttpTransport:
    """Bounded HTTP transport for the approved GSI pilot.

    The transport never decides whether a run is authorized; the command performs
    that check before constructing this object. It only enforces per-transport
    request, retry, timing, and cumulative byte limits.
    """

    def __init__(
        self,
        *,
        journal: ExecutionJournal,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
        session: Any = None,
    ) -> None:
        try:
            import requests
            from requests.adapters import HTTPAdapter
        except ImportError as exc:
            if session is None:
                raise RuntimeError("requests が必要です") from exc
            requests = None
            HTTPAdapter = None
        self._requests = requests
        self._session = session or requests.Session()
        self._session.trust_env = False
        self._session.headers.update({
            "User-Agent": "KAMI-MUSUBI-GSI-Pilot/1.0",
            "Accept-Encoding": "identity",
        })
        if HTTPAdapter is not None and hasattr(self._session, "mount"):
            self._session.mount("https://", HTTPAdapter(max_retries=0))
        self.journal = journal
        self.clock = clock
        self.sleep = sleep
        self._last_finished: Optional[float] = None
        self.requests_sent = 0
        self.retries = 0
        self.bytes_received = 0
        self.compressed_bytes_received = 0
        self._tile_calls: dict[str, int] = {}
        self._sequence = 0

    def _wait(self) -> None:
        if self._last_finished is not None:
            remaining = 2.0 - (self.clock() - self._last_finished)
            if remaining > 0:
                self.sleep(remaining)

    def _url(self, tile: TileKey) -> str:
        return URL_TEMPLATE.format(z=tile.z, x=tile.x, y=tile.y)

    def _iter_body(self, response: Any) -> Iterator[bytes]:
        encoding = str(getattr(response, "headers", {}).get("Content-Encoding", "")).lower()
        if encoding in ("", "identity"):
            for chunk in response.iter_content(chunk_size=64 * 1024):
                if chunk:
                    remaining = LIMITS["max_received_bytes"] - self.bytes_received
                    if len(chunk) > remaining + 1:
                        chunk = chunk[: remaining + 1]
                    self.compressed_bytes_received += len(chunk)
                yield chunk
            return
        if encoding != "gzip":
            raise UnsupportedContentEncoding(encoding)
        import zlib
        decompressor = zlib.decompressobj(16 + zlib.MAX_WBITS)
        for chunk in response.iter_content(chunk_size=64 * 1024):
            if not chunk:
                continue
            self.compressed_bytes_received += len(chunk)
            if self.compressed_bytes_received > LIMITS["max_received_bytes"]:
                raise TransportDataLimitExceeded("compressed bytes exceeded")
            yield decompressor.decompress(chunk, LIMITS["max_received_bytes"] - self.bytes_received + 1)
        yield decompressor.flush(LIMITS["max_received_bytes"] - self.bytes_received + 1)

    def fetch(self, tile: TileKey) -> TransportResponse:
        if self.requests_sent >= LIMITS["max_total_requests"]:
            raise TransportDataLimitExceeded("request limit exceeded")
        tile_key = str(tile)
        previous_calls = self._tile_calls.get(tile_key, 0)
        if previous_calls == 0 and self.requests_sent >= LIMITS["max_initial_requests"]:
            raise TransportDataLimitExceeded("initial request limit exceeded")
        if previous_calls > 0:
            if self.retries >= LIMITS["max_retries_total"]:
                raise TransportDataLimitExceeded("retry limit exceeded")
        self._wait()
        self._sequence += 1
        url = self._url(tile)
        started = _utc_now()
        retry_kind = previous_calls > 0
        self.journal.append({
            "event": "REQUEST_STARTED", "tile": str(tile), "url": url,
            "utc": started, "attempt": "retry" if retry_kind else "initial",
        })
        self.requests_sent += 1
        if previous_calls > 0:
            self.retries += 1
        self._tile_calls[tile_key] = previous_calls + 1
        body = bytearray()
        status: Optional[int] = None
        error: Optional[str] = None
        response = None
        try:
            response = self._session.get(
                url, stream=True, allow_redirects=False,
                timeout=(10.0, 30.0), verify=True,
            )
            status = int(response.status_code)
            started_at = self.clock()
            for chunk in self._iter_body(response):
                if self.clock() - started_at > 60.0:
                    raise TransportTimeout("response exceeded 60 seconds")
                if not chunk:
                    continue
                self.bytes_received += len(chunk)
                if self.bytes_received > LIMITS["max_received_bytes"]:
                    raise TransportDataLimitExceeded("expanded bytes exceeded")
                body.extend(chunk)
        except Exception as exc:
            if self._requests is not None and isinstance(exc, self._requests.exceptions.Timeout):
                error = "TransportTimeout"
                raise TransportTimeout(str(exc)) from exc
            if self._requests is not None and isinstance(exc, self._requests.exceptions.ConnectionError):
                error = "TransportConnectionError"
                raise TransportConnectionError(str(exc)) from exc
            if isinstance(exc, (TransportTimeout, TransportConnectionError,
                                TransportDataLimitExceeded, UnsupportedContentEncoding,
                                JournalWriteError)):
                error = type(exc).__name__
            raise
        finally:
            if response is not None:
                response.close()
            self._last_finished = self.clock()
            self.journal.append({
                "event": "REQUEST_FINISHED", "tile": str(tile), "url": url,
                "utc": _utc_now(), "http_status": status,
                "received_bytes": len(body), "cumulative_received_bytes": self.bytes_received,
                "body_sha256": hashlib.sha256(body).hexdigest() if body else None,
                "exception": error,
            })
        return TransportResponse(status or 0, bytes(body))


class _RecordingAdapter(SourceAdapter):
    def __init__(self, delegate: GeoJsonAnnoAdapter, tile_dir: Path, transport: GSIHttpTransport) -> None:
        super().__init__(delegate.profile)
        self.delegate = delegate
        self.tile_dir = tile_dir
        self.transport = transport

    def parse(self, body: bytes, *, tile_key: Optional[str] = None) -> ParseResult:
        result = self.delegate.parse(body, tile_key=tile_key)
        if tile_key is not None:
            payload = {
                "parse_result": parse_result_to_dict(result),
                "url": URL_TEMPLATE.format(**dict(zip(("z", "x", "y"), tile_key.split("/")))),
                "retrieved_at": _utc_now(),
                "body_sha256": hashlib.sha256(body).hexdigest(),
                "body_bytes": len(body),
            }
            path = self.tile_dir / f"{tile_key.replace('/', '-')}.json"
            temporary = path.with_suffix(".tmp")
            temporary.write_text(json.dumps(payload, ensure_ascii=False, sort_keys=True), encoding="utf-8")
            temporary.replace(path)
        return result


def _write_json_new(path: Path, payload: Mapping[str, Any]) -> None:
    try:
        with path.open("x", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, sort_keys=True, indent=2)
            handle.write("\n")
    except OSError as exc:
        raise JournalWriteError(f"{path.name} を書けません") from exc


def _write_sums(root: Path) -> None:
    files = sorted(p for p in root.rglob("*") if p.is_file() and p.name != "SHA256SUMS")
    lines = []
    for path in files:
        lines.append(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.relative_to(root)}")
    try:
        with (root / "SHA256SUMS").open("x", encoding="utf-8") as handle:
            handle.write("\n".join(lines) + "\n")
    except OSError as exc:
        raise JournalWriteError("SHA256SUMS を書けません") from exc


def _git_commit() -> Optional[str]:
    try:
        value = subprocess.run(
            ["git", "rev-parse", "HEAD"], capture_output=True, check=True,
            text=True, cwd=Path(__file__).resolve().parents[2],
        ).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return None
    return value if len(value) == 40 else None


def _shrine_state(state: RunState, candidate_id: str, shrine: Mapping[str, Any]) -> RunState:
    from dataclasses import replace
    plan = TilePlan.create(state.run_id, [TileKey.from_string(v) for v in shrine["tiles"]])
    tiles = {key: state.tiles[key] for key in plan.tiles if str(key) in state.tiles}
    return replace(state, target=MatchTarget(candidate_id, shrine["official_name"], tuple(shrine["aliases"])), plan=plan, tiles=tiles)


def execute_pilot(manifest: ValidatedManifest, manifest_path: str, publication_checked_on: str,
                  *, clock: Callable[[], float] = time.monotonic,
                  sleep: Callable[[float], None] = time.sleep,
                  session: Any = None) -> Path:
    output = validate_execution(manifest, manifest_path, manifest.digest, publication_checked_on)
    output.mkdir(exist_ok=False)
    (output / "tiles").mkdir()
    (output / "evidence").mkdir()
    try:
        with (output / "manifest.json").open("xb") as handle:
            handle.write(manifest.raw)
    except OSError as exc:
        raise JournalWriteError("manifest.json を書けません") from exc
    journal = ExecutionJournal(output / "journal.jsonl")
    transport = GSIHttpTransport(journal=journal, clock=clock, sleep=sleep, session=session)
    adapter = _RecordingAdapter(GeoJsonAnnoAdapter(GSI_EXPERIMENTAL_ANNO_PROFILE_V1, source_id="gsi-experimental-anno"), output / "tiles", transport)
    target = MatchTarget(manifest.data["run_id"], "RUN_LEVEL_NOT_A_SHRINE")
    budget = RequestBudget(max_http_requests=41, max_bytes=LIMITS["max_received_bytes"], max_retries_total=5, max_tiles=36)
    started = _utc_now()
    try:
        outcome = run_acquisition(
            run_id=manifest.data["run_id"], created_at=started, adapter=adapter,
            target=target, plan=manifest.plan, budget=budget, transport=transport,
            min_interval_seconds=2.0, clock=clock, sleep=sleep,
        )
        if outcome.state.stop_reason is not StopReason.COMPLETED:
            raise RuntimeError(outcome.state.stop_detail or outcome.state.stop_reason.value)
        source = SourceMetadata("gsi-experimental-anno", False, None, _utc_now(), URL_TEMPLATE, ATTRIBUTION)
        for shrine in manifest.data["shrines"]:
            shrine_state = _shrine_state(outcome.state, shrine["candidate_id"], shrine)
            _match, evidence = assemble_evidence(shrine_state, adapter, source)
            _write_json_new(output / "evidence" / f"{shrine['candidate_id']}.json", evidence)
        result = {
            "status": "COMPLETED", "manifest_sha256": manifest.digest,
            "approval_ref": manifest.data["execution_authorization"]["approval_ref"],
            "publication_checked_on": publication_checked_on, "started_at": started,
            "finished_at": _utc_now(), "stop_reason": outcome.state.stop_reason.value,
            "code_commit": _git_commit(),
            "budget": budget.to_dict(), "usage": outcome.state.ledger.to_dict(),
            "transport_bytes_received": transport.bytes_received,
            "profile": {"profile_id": GSI_EXPERIMENTAL_ANNO_PROFILE_V1.profile_id,
                        "semantics_accept_int": GSI_EXPERIMENTAL_ANNO_PROFILE_V1.semantics_accept_int,
                        "coordinate_reference_verified": GSI_EXPERIMENTAL_ANNO_PROFILE_V1.coordinate_reference_verified},
            "ledger_note": "ledger は試行全体の値",
        }
    except KeyboardInterrupt:
        result = {"status": "INTERRUPTED", "reason": "KeyboardInterrupt", "finished_at": _utc_now()}
    except Exception as exc:
        result = {"status": "ABORTED", "reason": type(exc).__name__, "detail": str(exc), "finished_at": _utc_now()}
    _write_json_new(output / "run_result.json", result)
    _write_sums(output)
    return output
