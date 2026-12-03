"""タイルの取得の制御・実行状態の保存と再開（Phase 1B 設計 A・B・C）。

- 取得は Transport（インターフェース）で受ける。実装するのは合成の応答を返す
  FakeTransport だけ。実 HTTP・実ネットワークは持たない。
- タイルの状態（TileState）と実行の停止理由（StopReason）を分ける（F-02、母艦判断 J-01）。
- 予算の回数は送る前に、受信バイトは受け取った後に判定する。
- 再開しても予算は戻さない（累積。J-02）。受信バイトが分からない実行では送らない。
- 実行状態は、合成の実行で保存方針が必要な区分を許すときだけ、許可された一時ディレクトリに
  通し番号付きのファイルとして追記する（J-09・J-10）。上書きしない。
- 探索の状態（Phase 1A の SearchStatus）を作るのは derive_search_status だけ（F-01）。

Phase 1A のコード（adapters・extraction・matching・evidence）は変更せず、そのまま使う（J-07）。
このモジュールは幾何のライブラリも range_resolver も読み込まない。
"""

from __future__ import annotations

import copy
import hashlib
import json
import re
import tempfile
import time
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from types import MappingProxyType
from typing import Any, Callable, Iterable, Mapping, Optional, Protocol, Sequence

from .adapters import (
    PARSE_OK,
    FieldProfile,
    ParseResult,
    ProfileNotVerified,
    RawFeature,
    SourceAdapter,
    require_verified,
)
from .evidence import (
    RetentionCategory,
    RetentionPolicy,
    SourceMetadata,
    assert_no_forbidden_keys,
    build_evidence_record,
)
from .extraction import ExtractionResult, ShrineFeature, extract_shrine_features
from .matching import MatchResult, MatchTarget, SearchStatus, match_target
from .tiles import TileError, TileKey, check_zoom

ACQUISITION_SCHEMA_VERSION = "position-evidence-acquisition/phase1b-v1"
RUNSTATE_SCHEMA_VERSION = "pe-runstate/v2"  # v2：B1-01 の予算の数え方と stop_factors

# 保存した実行状態の上限（B1-05。候補値）。追記のときも読み込みのときも確かめる。
MAX_STATE_FILES = 1000
MAX_STATE_FILE_BYTES = 5_000_000
MAX_STATE_TOTAL_BYTES = 100_000_000

PLAN_SOURCE_RANGE = "RANGE_RESOLVER"
PLAN_SOURCE_EXPLICIT = "EXPLICIT_SYNTHETIC"
_PLAN_SOURCES = frozenset({PLAN_SOURCE_RANGE, PLAN_SOURCE_EXPLICIT})

# 実行状態を保存するのに必要な保存方針の区分（設計 C §1）
REQUIRED_RETENTION_FOR_RESUME = frozenset(
    {
        RetentionCategory.EXTRACTED_COORDINATE,
        RetentionCategory.FEATURE_ID,
        RetentionCategory.ATTRIBUTES,
        RetentionCategory.URL_AND_TIMESTAMP,
        RetentionCategory.HASH_AND_HTTP_METADATA,
    }
)

# このディレクトリから4つ上がリポジトリのルート（backend/temples/position_evidence/）
REPO_ROOT = Path(__file__).resolve().parents[3]
_RUN_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{0,63}$")
_RATE_STATUSES = frozenset({429, 503})


class TileState(str, Enum):
    """1枚のタイルで何が起きたか（設計 B §2）。"""

    NOT_ATTEMPTED = "NOT_ATTEMPTED"
    FETCHED_OK = "FETCHED_OK"
    HTTP_404 = "HTTP_404"
    PARSE_FAILED = "PARSE_FAILED"
    INTERRUPTED = "INTERRUPTED"
    BUDGET_EXCEEDED_AFTER_RECEIPT = "BUDGET_EXCEEDED_AFTER_RECEIPT"
    HTTP_ERROR = "HTTP_ERROR"


class StopReason(str, Enum):
    """実行全体がなぜ終わったか（設計 B §1）。実行中は None。"""

    COMPLETED = "COMPLETED"
    RATE_STOPPED = "RATE_STOPPED"
    BUDGET_EXHAUSTED = "BUDGET_EXHAUSTED"
    TRANSPORT_ERROR = "TRANSPORT_ERROR"
    SERVER_ERROR = "SERVER_ERROR"
    UNEXPECTED_HTTP_STATUS = "UNEXPECTED_HTTP_STATUS"
    STATE_INVALID = "STATE_INVALID"


# 開始の拒否の理由コード（実行状態を作らない・通信0回）
PROFILE_NOT_VERIFIED = "PROFILE_NOT_VERIFIED"
EMPTY_PLAN = "EMPTY_PLAN"
PLAN_TOO_LARGE = "PLAN_TOO_LARGE"
PLAN_INVALID = "PLAN_INVALID"
RESUME_STATE_MISSING = "RESUME_STATE_MISSING"
RESUME_SEQUENCE_INVALID = "RESUME_SEQUENCE_INVALID"
RESUME_STATE_CORRUPT = "RESUME_STATE_CORRUPT"
RESUME_SCHEMA_MISMATCH = "RESUME_SCHEMA_MISMATCH"
RESUME_RUN_ID_MISMATCH = "RESUME_RUN_ID_MISMATCH"
RESUME_PROFILE_MISMATCH = "RESUME_PROFILE_MISMATCH"
RESUME_PLAN_MISMATCH = "RESUME_PLAN_MISMATCH"
RESUME_TARGET_MISMATCH = "RESUME_TARGET_MISMATCH"
RESUME_BUDGET_MISMATCH = "RESUME_BUDGET_MISMATCH"
RESUME_TILES_MISMATCH = "RESUME_TILES_MISMATCH"
RESUME_TILE_STATE_INVALID = "RESUME_TILE_STATE_INVALID"
RESUME_PARSE_RESULT_INVALID = "RESUME_PARSE_RESULT_INVALID"
RESUME_LEDGER_INCONSISTENT = "RESUME_LEDGER_INCONSISTENT"
RESUME_STOP_STATE_INCONSISTENT = "RESUME_STOP_STATE_INCONSISTENT"
RESUME_NOT_SUPPORTED = "RESUME_NOT_SUPPORTED"
RESUME_STATE_LIMIT_EXCEEDED = "RESUME_STATE_LIMIT_EXCEEDED"
RESUME_CHAIN_INCONSISTENT = "RESUME_CHAIN_INCONSISTENT"

# 停止の詳細コード
DETAIL_BYTES_UNCERTAIN = "BYTES_UNCERTAIN"
DETAIL_STATE_WRITE_FAILED = "STATE_WRITE_FAILED"
DETAIL_LEDGER_INVARIANT = "LEDGER_INVARIANT_BROKEN"

# データ品質の欠け（母艦判断 J-03 = CONSERVATIVE_DATA_QUALITY）
DQ_INVALID_FEATURE_IN_TILE = "DQ_INVALID_FEATURE_IN_TILE"
DQ_SHRINE_FEATURE_COORD_REJECTED = "DQ_SHRINE_FEATURE_COORD_REJECTED"
DQ_CLASSIFICATION_MISSING_OR_INVALID = "DQ_CLASSIFICATION_MISSING_OR_INVALID"


class RunRejection(Exception):
    """実行を始める前の拒否（設計 B §1）。実行状態を作らず、通信もしない。"""

    def __init__(self, code: str, detail: str = "") -> None:
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code = code
        self.detail = detail


class StateWriteError(Exception):
    """実行状態を保存できなかったときの例外。"""


# ---- 正規化した JSON とハッシュ ----


def canonical_json(value: Any) -> bytes:
    """順番を固定した JSON の UTF-8。座標の NaN などを残すため allow_nan=True（内部用）。"""
    return json.dumps(
        value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=True
    ).encode("utf-8")


def sha256_hex(value: Any) -> str:
    return hashlib.sha256(canonical_json(value)).hexdigest()


def profile_fingerprint(profile: FieldProfile) -> str:
    """Field Profile の中身の同一性を確かめるためのハッシュ。"""
    return sha256_hex(
        {
            "profile_id": profile.profile_id,
            "verified": profile.verified,
            "is_synthetic": profile.is_synthetic,
            "class_attr": profile.class_attr,
            "shrine_class_values": sorted(profile.shrine_class_values),
            "text_attr": profile.text_attr,
            "feature_id_attr": profile.feature_id_attr,
            "semantics_attr": profile.semantics_attr,
            "semantics_map": sorted(profile.semantics_map.items()),
            "comparison_attrs": list(profile.comparison_attrs),
        }
    )


# ---- 取得計画・予算 ----


@dataclass(frozen=True)
class TilePlan:
    """固定された探索範囲とタイルの一覧（設計 A-4）。"""

    scope_id: str
    zoom: int
    tiles: tuple[TileKey, ...]
    plan_source: str
    region_wkt: Optional[str] = None

    @classmethod
    def create(
        cls,
        scope_id: str,
        tiles: Iterable[TileKey],
        *,
        plan_source: str = PLAN_SOURCE_EXPLICIT,
        region_wkt: Optional[str] = None,
    ) -> "TilePlan":
        """重複を除いて昇順に並べた計画を作る。0枚なら EMPTY_PLAN で拒否。"""
        if not isinstance(scope_id, str) or not scope_id.strip():
            raise RunRejection(PLAN_INVALID, "scope_id は空でない文字列にしてください")
        if plan_source not in _PLAN_SOURCES:
            raise RunRejection(PLAN_INVALID, f"plan_source が不正です: {plan_source!r}")
        if plan_source == PLAN_SOURCE_RANGE and not region_wkt:
            raise RunRejection(PLAN_INVALID, "区域から作った計画には region_wkt が要ります")
        unique = sorted(set(tiles))
        if not unique:
            raise RunRejection(EMPTY_PLAN, "取得計画のタイルが0枚です")
        zooms = {t.z for t in unique}
        if len(zooms) != 1:
            raise RunRejection(PLAN_INVALID, "ズームの違うタイルが混ざっています")
        zoom = zooms.pop()
        check_zoom(zoom)
        return cls(scope_id, zoom, tuple(unique), plan_source, region_wkt)

    @property
    def region_wkt_sha256(self) -> Optional[str]:
        return (
            hashlib.sha256(self.region_wkt.encode("utf-8")).hexdigest() if self.region_wkt else None
        )

    @property
    def plan_sha256(self) -> str:
        return sha256_hex(
            {
                "scope_id": self.scope_id,
                "zoom": self.zoom,
                "plan_source": self.plan_source,
                "region_wkt_sha256": self.region_wkt_sha256,
                "tiles": [str(t) for t in self.tiles],
            }
        )

    @property
    def search_scope(self) -> str:
        """Phase 1A の match_target に渡す探索範囲の文字列。"""
        return f"{self.scope_id}#plan:{self.plan_sha256[:16]}"

    def to_dict(self) -> dict[str, Any]:
        return {
            "scope_id": self.scope_id,
            "zoom": self.zoom,
            "plan_source": self.plan_source,
            "region_wkt": self.region_wkt,
            "region_wkt_sha256": self.region_wkt_sha256,
            "tiles": [str(t) for t in self.tiles],
            "plan_sha256": self.plan_sha256,
        }


def _positive_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value >= 1


@dataclass(frozen=True)
class RequestBudget:
    """予算の上限。作成時に固定し、再開で変えられない。"""

    max_http_requests: int
    max_bytes: int
    max_retries_total: int
    max_tiles: int

    def __post_init__(self) -> None:
        for name in ("max_http_requests", "max_bytes", "max_tiles"):
            if not _positive_int(getattr(self, name)):
                raise ValueError(f"{name} は 1 以上の整数にしてください")
        value = self.max_retries_total
        if not (isinstance(value, int) and not isinstance(value, bool) and value >= 0):
            raise ValueError("max_retries_total は 0 以上の整数にしてください")

    def to_dict(self) -> dict[str, int]:
        return {
            "max_http_requests": self.max_http_requests,
            "max_bytes": self.max_bytes,
            "max_retries_total": self.max_retries_total,
            "max_tiles": self.max_tiles,
        }


@dataclass
class BudgetLedger:
    """予算の使用量。再開しても戻さない（累積）。"""

    tiles_attempted: int = 0
    http_requests: int = 0
    tile_get: int = 0
    retry: int = 0
    range_get: int = 0
    index_get: int = 0
    bytes_received: int = 0
    retries: int = 0
    bytes_uncertain: bool = False

    _INT_FIELDS = (
        "tiles_attempted",
        "http_requests",
        "tile_get",
        "retry",
        "range_get",
        "index_get",
        "bytes_received",
        "retries",
    )

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {name: getattr(self, name) for name in self._INT_FIELDS}
        data["bytes_uncertain"] = self.bytes_uncertain
        return data

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> "BudgetLedger":
        if not isinstance(data, Mapping) or set(data) != set(cls._INT_FIELDS) | {"bytes_uncertain"}:
            raise ValueError("ledger の項目が足りないか多すぎます")
        for name in cls._INT_FIELDS:
            value = data[name]
            if not (isinstance(value, int) and not isinstance(value, bool) and value >= 0):
                raise ValueError(f"ledger.{name} が不正です")
        if not isinstance(data["bytes_uncertain"], bool):
            raise ValueError("ledger.bytes_uncertain が不正です")
        return cls(
            **{name: data[name] for name in cls._INT_FIELDS},
            bytes_uncertain=data["bytes_uncertain"],
        )

    def invariant_violations(self, budget: RequestBudget) -> list[str]:
        """予算の不変条件（設計 A-5。再開の数え方を含む）の違反を返す。"""
        problems = []
        if self.tile_get + self.retry != self.http_requests:
            problems.append("tile_get + retry != http_requests")
        if self.retry != self.retries:
            problems.append("retry != retries")
        if self.range_get != 0 or self.index_get != 0:
            problems.append("range_get / index_get は Offline では 0")
        if self.tiles_attempted != self.tile_get:
            problems.append("tiles_attempted != tile_get")
        if self.http_requests > budget.max_http_requests:
            problems.append("http_requests > max_http_requests")
        if self.retries > budget.max_retries_total:
            problems.append("retries > max_retries_total")
        if self.tiles_attempted > budget.max_tiles:
            problems.append("tiles_attempted > max_tiles")
        return problems


# ---- Transport（偽物だけ）----


@dataclass(frozen=True)
class TransportResponse:
    """1回の応答。"""

    status: int
    body: bytes = b""
    retry_after: Optional[str] = None


class TransportTimeout(Exception):
    """応答が時間内に来なかった。"""


class TransportConnectionError(Exception):
    """接続できなかった。"""


class Transport(Protocol):
    def fetch(self, tile: TileKey) -> TransportResponse: ...


class FakeTransport:
    """タイルごとに、決めておいた応答・例外を順に返す偽の Transport（合成だけ）。"""

    def __init__(self, script: Mapping[str, Sequence[Any]]) -> None:
        self._script = {key: list(outcomes) for key, outcomes in script.items()}
        self.calls: list[str] = []

    def fetch(self, tile: TileKey) -> TransportResponse:
        key = str(tile)
        self.calls.append(key)
        outcomes = self._script.get(key)
        if not outcomes:
            raise LookupError(f"合成の応答が用意されていないタイルです: {key}")
        outcome = outcomes.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        if isinstance(outcome, type) and issubclass(outcome, BaseException):
            raise outcome()
        if not isinstance(outcome, TransportResponse):
            raise TypeError("合成の応答は TransportResponse か例外にしてください")
        return outcome


# ---- 解析結果の保存と復元（Phase 1A の型を辞書にする）----


def parse_result_to_dict(result: ParseResult) -> dict[str, Any]:
    return {
        "status": result.status,
        "non_point_count": result.non_point_count,
        "invalid_feature_count": result.invalid_feature_count,
        "warnings": list(result.warnings),
        "features": [
            {
                "source_id": f.source_id,
                "index": f.index,
                "geometry_type": f.geometry_type,
                "coordinates": f.coordinates,
                "properties": dict(f.properties),
                "tile_key": f.tile_key,
            }
            for f in result.features
        ],
    }


def parse_result_from_dict(data: Mapping[str, Any]) -> ParseResult:
    features = tuple(
        RawFeature(
            source_id=item["source_id"],
            index=item["index"],
            geometry_type=item["geometry_type"],
            coordinates=item["coordinates"],
            properties=MappingProxyType(dict(item["properties"])),
            tile_key=item["tile_key"],
        )
        for item in data["features"]
    )
    return ParseResult(
        status=data["status"],
        features=features,
        non_point_count=data["non_point_count"],
        invalid_feature_count=data["invalid_feature_count"],
        warnings=tuple(data["warnings"]),
    )


# ---- 実行状態 ----


@dataclass
class TileRecord:
    """1枚のタイルの記録。"""

    state: TileState = TileState.NOT_ATTEMPTED
    attempts: int = 0
    retried: bool = False
    pending_attempt: bool = False
    http_status: Optional[int] = None
    retry_after_raw: Optional[str] = None
    bytes: int = 0
    error_code: Optional[str] = None
    parse_result: Optional[ParseResult] = None

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {
            "state": self.state.value,
            "attempts": self.attempts,
            "retried": self.retried,
            "pending_attempt": self.pending_attempt,
            "http_status": self.http_status,
            "retry_after_raw": self.retry_after_raw,
            "bytes": self.bytes,
            "error_code": self.error_code,
            "parse_result": None,
            "parse_result_sha256": None,
        }
        if self.parse_result is not None:
            serialized = parse_result_to_dict(self.parse_result)
            data["parse_result"] = serialized
            data["parse_result_sha256"] = sha256_hex(serialized)
        return data


@dataclass
class RunState:
    """1回の実行の状態（設計 C §2）。"""

    run_id: str
    created_at: str
    source_id: str
    is_synthetic: bool
    profile_id: str
    profile_sha256: str
    target: MatchTarget
    plan: TilePlan
    budget: RequestBudget
    ledger: BudgetLedger = field(default_factory=BudgetLedger)
    tiles: dict[str, TileRecord] = field(default_factory=dict)
    errors: list[dict[str, Any]] = field(default_factory=list)
    stop_reason: Optional[StopReason] = None
    stop_detail: Optional[str] = None
    stop_factors: list[str] = field(default_factory=list)
    sessions: int = 1
    seq: int = 0
    resumable: bool = False

    def to_dict(self) -> dict[str, Any]:
        data = {
            "schema_version": RUNSTATE_SCHEMA_VERSION,
            "run_id": self.run_id,
            "seq": self.seq,
            "created_at": self.created_at,
            "source": {
                "source_id": self.source_id,
                "is_synthetic": self.is_synthetic,
                "profile_id": self.profile_id,
                "profile_sha256": self.profile_sha256,
            },
            "target": {
                "target_ref": self.target.target_ref,
                "official_name": self.target.official_name,
                "aliases": list(self.target.aliases),
            },
            "plan": self.plan.to_dict(),
            "budget": self.budget.to_dict(),
            "ledger": self.ledger.to_dict(),
            "tiles": {key: record.to_dict() for key, record in self.tiles.items()},
            "errors": list(self.errors),
            "stop_reason": self.stop_reason.value if self.stop_reason else None,
            "stop_detail": self.stop_detail,
            "stop_factors": list(self.stop_factors),
            "sessions": self.sessions,
            "resumable": self.resumable,
        }
        data["content_sha256"] = sha256_hex(data)
        return data

    def tile_state_counts(self) -> dict[str, int]:
        counts = {state.value: 0 for state in TileState}
        for record in self.tiles.values():
            counts[record.state.value] += 1
        return counts


def _validate_run_id(run_id: Any) -> str:
    if not isinstance(run_id, str) or not _RUN_ID_PATTERN.match(run_id):
        raise RunRejection(
            PLAN_INVALID, "run_id は英数字とハイフンだけ（64文字まで）にしてください"
        )
    return run_id


# ---- 保存先 ----


def is_allowed_temp_dir(path: Path) -> bool:
    """OS の一時ディレクトリの下にあり、リポジトリの中でないか。"""
    try:
        resolved = path.resolve(strict=True)
    except FileNotFoundError:
        return False
    temp_root = Path(tempfile.gettempdir()).resolve()
    if not resolved.is_relative_to(temp_root):
        return False
    return not resolved.is_relative_to(REPO_ROOT)


class RunStateStore:
    """実行状態を通し番号付きのファイルとして追記する保存先（J-09）。上書きしない。"""

    def __init__(self, directory: Path) -> None:
        directory = Path(directory)
        if directory.is_symlink() or not directory.is_dir():
            raise StateWriteError("保存先は既にある通常のディレクトリにしてください")
        if not is_allowed_temp_dir(directory):
            raise StateWriteError(
                "保存先は OS の一時ディレクトリの下だけです（リポジトリの中は不可）"
            )
        self.directory = directory.resolve()

    def _path(self, run_id: str, seq: int) -> Path:
        return self.directory / f"pe-runstate-{run_id}-{seq:06d}.json"

    def _run_files(self, run_id: str) -> list[tuple[int, Path]]:
        pattern = re.compile(rf"^pe-runstate-{re.escape(run_id)}-(\d+)\.json$")
        files = []
        for path in self.directory.iterdir():
            match = pattern.match(path.name)
            if match:
                files.append((int(match.group(1)), path))
        return files

    def append(self, state: RunState) -> None:
        """新しい通し番号のファイルを書く。上限（B1-05）を超えるなら書かない。"""
        existing = self._run_files(state.run_id)
        if len(existing) + 1 > MAX_STATE_FILES:
            raise StateWriteError("実行状態のファイル数の上限を超えます")
        total = sum(p.stat().st_size for _seq, p in existing)
        state.seq += 1
        text = canonical_json(state.to_dict()).decode("utf-8")
        size = len(text.encode("utf-8"))
        if size > MAX_STATE_FILE_BYTES or total + size > MAX_STATE_TOTAL_BYTES:
            state.seq -= 1
            raise StateWriteError("実行状態の大きさの上限を超えます")
        path = self._path(state.run_id, state.seq)
        try:
            with open(path, "x", encoding="utf-8") as handle:
                handle.write(text)
        except OSError as exc:
            state.seq -= 1
            raise StateWriteError(f"実行状態を書けません: {path.name}") from exc

    def load_chain(self, run_id: str) -> list[dict[str, Any]]:
        """通し番号のすべてのファイルを読み、1件ずつ検証する（B1-05）。

        上限・通し番号の連続・ファイル名と seq の一致・ハッシュを確かめる。
        どれか1件でも合わなければ RunRejection。古いファイルへ黙って戻らない。
        """
        files = self._run_files(run_id)
        if not files:
            raise RunRejection(RESUME_STATE_MISSING, f"実行状態がありません: {run_id}")
        if len(files) > MAX_STATE_FILES:
            raise RunRejection(RESUME_STATE_LIMIT_EXCEEDED, "ファイル数の上限を超えています")
        seqs = [seq for seq, _p in files]
        if len(seqs) != len(set(seqs)) or sorted(seqs) != list(range(1, len(seqs) + 1)):
            raise RunRejection(RESUME_SEQUENCE_INVALID, "通し番号に欠けか重複があります")
        total = 0
        for _seq, path in files:
            if path.is_symlink() or not path.is_file():
                raise RunRejection(
                    RESUME_SEQUENCE_INVALID, "通常のファイルでない実行状態があります"
                )
            size = path.stat().st_size
            total += size
            if size > MAX_STATE_FILE_BYTES or total > MAX_STATE_TOTAL_BYTES:
                raise RunRejection(RESUME_STATE_LIMIT_EXCEEDED, "大きさの上限を超えています")
        chain = []
        for seq, path in sorted(files):
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise RunRejection(RESUME_STATE_CORRUPT, f"実行状態を読めません: {seq}") from exc
            if not isinstance(data, dict) or "content_sha256" not in data:
                raise RunRejection(RESUME_STATE_CORRUPT, f"実行状態の形が違います: {seq}")
            body = {k: v for k, v in data.items() if k != "content_sha256"}
            if sha256_hex(body) != data.get("content_sha256"):
                raise RunRejection(RESUME_STATE_CORRUPT, f"content_sha256 が一致しません: {seq}")
            if data.get("seq") != seq:
                raise RunRejection(
                    RESUME_SEQUENCE_INVALID, f"ファイル名と seq が一致しません: {seq}"
                )
            chain.append(data)
        return chain

    def load_latest(self, run_id: str) -> dict[str, Any]:
        """検証したチェーンの最新の状態を返す。"""
        return self.load_chain(run_id)[-1]


# ---- 取得の実行 ----


@dataclass
class AcquisitionOutcome:
    """取得の結果。"""

    state: RunState
    transport_calls: int
    nothing_to_resume: bool = False


def _persist_allowed(adapter: SourceAdapter, retention: RetentionPolicy) -> bool:
    return adapter.is_synthetic and all(
        retention.allows(category) for category in REQUIRED_RETENTION_FOR_RESUME
    )


def _check_adapter(adapter: SourceAdapter) -> FieldProfile:
    if not isinstance(adapter, SourceAdapter):
        raise TypeError("adapter は SourceAdapter にしてください")
    try:
        return require_verified(adapter.profile)
    except ProfileNotVerified as exc:
        raise RunRejection(PROFILE_NOT_VERIFIED, str(exc)) from exc


class _Runner:
    """1回の実行（または再開の1セッション）でタイルを取得する。"""

    def __init__(
        self,
        state: RunState,
        adapter: SourceAdapter,
        transport: Transport,
        store: Optional[RunStateStore],
        min_interval_seconds: float,
        clock: Callable[[], float],
        sleep: Callable[[float], None],
    ) -> None:
        self.state = state
        self.adapter = adapter
        self.transport = transport
        self.store = store
        self.min_interval = min_interval_seconds
        self.clock = clock
        self.sleep = sleep
        self.calls = 0
        self._last_send: Optional[float] = None

    # 保存（保存しない実行では何もしない）
    def save(self) -> bool:
        if self.store is None:
            return True
        try:
            self.store.append(self.state)
            return True
        except StateWriteError as exc:
            self.state.errors.append(
                {"tile": None, "code": DETAIL_STATE_WRITE_FAILED, "detail": str(exc)}
            )
            return False

    def stop(
        self,
        reason: StopReason,
        detail: Optional[str] = None,
        extra_factors: Sequence[str] = (),
    ) -> None:
        """停止する。同時に起きた別の停止の要因も stop_factors に残す（B1-03）。"""
        self.state.stop_reason = reason
        self.state.stop_detail = detail
        self.state.stop_factors = [reason.value, *extra_factors]

    def _precheck(
        self, record: TileRecord, *, automatic_retry: bool
    ) -> Optional[tuple[StopReason, str]]:
        """送る前の予算の判定（B1-01・B1-02）。

        同じタイルへの2回目以降の送信（自動の再試行・手動の再開での取り直し）は、
        すべて再試行の予算（max_retries_total）を使う。
        """
        ledger, budget = self.state.ledger, self.state.budget
        if ledger.bytes_uncertain:
            return StopReason.STATE_INVALID, DETAIL_BYTES_UNCERTAIN
        subsequent = record.attempts > 0
        if subsequent and ledger.retries >= budget.max_retries_total:
            if automatic_retry:
                return StopReason.TRANSPORT_ERROR, "RETRY_BUDGET_EXHAUSTED"
            return StopReason.BUDGET_EXHAUSTED, "MAX_RETRIES"
        if not subsequent and ledger.tiles_attempted >= budget.max_tiles:
            return StopReason.BUDGET_EXHAUSTED, "MAX_TILES"
        if ledger.http_requests >= budget.max_http_requests:
            return StopReason.BUDGET_EXHAUSTED, "MAX_HTTP_REQUESTS"
        if ledger.bytes_received >= budget.max_bytes:
            return StopReason.BUDGET_EXHAUSTED, "MAX_BYTES"
        return None

    def _reserve(self, record: TileRecord, *, automatic_retry: bool) -> bool:
        """送る直前に予算を予約して保存する。保存できなければ予約を戻して False。

        最初の送信は tile_get と tiles_attempted、2回目以降は retry と retries に数える（B1-01）。
        record.retried は「自動の再試行（1タイルにつき1回まで）を使った」印。
        """
        ledger = self.state.ledger
        snapshot = (copy.copy(ledger), record.attempts, record.retried, record.pending_attempt)
        if record.attempts > 0:
            ledger.retry += 1
            ledger.retries += 1
        else:
            ledger.tiles_attempted += 1
            ledger.tile_get += 1
        if automatic_retry:
            record.retried = True
        ledger.http_requests += 1
        record.attempts += 1
        record.pending_attempt = True
        if ledger.invariant_violations(self.state.budget):
            self._restore(snapshot, record)
            self.stop(StopReason.STATE_INVALID, DETAIL_LEDGER_INVARIANT)
            return False
        if not self.save():
            self._restore(snapshot, record)
            self.stop(StopReason.STATE_INVALID, DETAIL_STATE_WRITE_FAILED)
            return False
        return True

    def _restore(self, snapshot: tuple, record: TileRecord) -> None:
        ledger, attempts, retried, pending = snapshot
        self.state.ledger = ledger
        record.attempts, record.retried, record.pending_attempt = attempts, retried, pending

    def _wait_interval(self) -> None:
        if self.min_interval > 0 and self._last_send is not None:
            elapsed = self.clock() - self._last_send
            if elapsed < self.min_interval:
                self.sleep(self.min_interval - elapsed)
        self._last_send = self.clock()

    def _send(self, tile: TileKey) -> Any:
        self._wait_interval()
        self.calls += 1
        try:
            return self.transport.fetch(tile)
        except (TransportTimeout, TransportConnectionError) as exc:
            return exc

    def run(self, eligible: Callable[[TileRecord], bool]) -> None:
        for tile in self.state.plan.tiles:
            if self.state.stop_reason is not None:
                return
            record = self.state.tiles[str(tile)]
            if not eligible(record):
                continue
            self._fetch_tile(tile, record)
        if self.state.stop_reason is None:
            self.stop(StopReason.COMPLETED)
        self.save()

    def _fetch_tile(self, tile: TileKey, record: TileRecord) -> None:
        blocked = self._precheck(record, automatic_retry=False)
        if blocked is not None:
            self.stop(*blocked)
            return
        if not self._reserve(record, automatic_retry=False):
            return
        outcome = self._send(tile)
        if isinstance(outcome, BaseException):
            record.pending_attempt = False
            self.state.errors.append(
                {"tile": str(tile), "code": type(outcome).__name__, "detail": ""}
            )
            if record.retried:
                record.state = TileState.INTERRUPTED
                self.stop(StopReason.TRANSPORT_ERROR, "ALREADY_RETRIED")
                self.save()
                return
            blocked = self._precheck(record, automatic_retry=True)
            if blocked is not None:
                record.state = TileState.INTERRUPTED
                self.stop(*blocked)
                self.save()
                return
            if not self._reserve(record, automatic_retry=True):
                record.state = TileState.INTERRUPTED
                return
            outcome = self._send(tile)
            if isinstance(outcome, BaseException):
                record.pending_attempt = False
                record.state = TileState.INTERRUPTED
                self.state.errors.append(
                    {"tile": str(tile), "code": type(outcome).__name__, "detail": "retry"}
                )
                self.stop(StopReason.TRANSPORT_ERROR, "RETRY_FAILED")
                self.save()
                return
        self._handle_response(tile, record, outcome)
        if not self.save():
            self.stop(StopReason.STATE_INVALID, DETAIL_STATE_WRITE_FAILED)

    def _handle_response(
        self, tile: TileKey, record: TileRecord, response: TransportResponse
    ) -> None:
        ledger, budget = self.state.ledger, self.state.budget
        size = len(response.body)
        ledger.bytes_received += size
        record.bytes += size
        record.http_status = response.status
        record.pending_attempt = False
        record.retry_after_raw = None
        record.error_code = None
        status = response.status
        # B1-03：すべての応答の受信バイトを数えたうえで、解析の前に予算と HTTP の停止を判定する
        over_budget = ledger.bytes_received > budget.max_bytes
        byte_factor = (f"{StopReason.BUDGET_EXHAUSTED.value}:BYTES_EXCEEDED_AFTER_RECEIPT",)
        if status == 200:
            if over_budget:
                record.state = TileState.BUDGET_EXCEEDED_AFTER_RECEIPT
                self.stop(StopReason.BUDGET_EXHAUSTED, "BYTES_EXCEEDED_AFTER_RECEIPT")
                return
            # 上限ちょうどの応答も解析して検証する
            parsed = self.adapter.parse(response.body, tile_key=str(tile))
            if parsed.status == PARSE_OK:
                record.state = TileState.FETCHED_OK
                record.parse_result = parsed
            else:
                record.state = TileState.PARSE_FAILED
                record.error_code = parsed.status
            return
        if status == 404:
            record.state = TileState.HTTP_404
            if over_budget:
                self.stop(StopReason.BUDGET_EXHAUSTED, "BYTES_EXCEEDED_AFTER_RECEIPT")
            return
        record.state = TileState.HTTP_ERROR
        extra = byte_factor if over_budget else ()
        if status in _RATE_STATUSES:
            record.retry_after_raw = response.retry_after
            self.stop(StopReason.RATE_STOPPED, f"HTTP_{status}", extra)
        elif 500 <= status <= 599:
            self.stop(StopReason.SERVER_ERROR, f"HTTP_{status}", extra)
        else:
            self.stop(StopReason.UNEXPECTED_HTTP_STATUS, f"HTTP_{status}", extra)


def run_acquisition(
    *,
    run_id: str,
    created_at: str,
    adapter: SourceAdapter,
    target: MatchTarget,
    plan: TilePlan,
    budget: RequestBudget,
    transport: Transport,
    retention: Optional[RetentionPolicy] = None,
    state_store: Optional[RunStateStore] = None,
    min_interval_seconds: float = 0.0,
    clock: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], None] = time.sleep,
) -> AcquisitionOutcome:
    """新しい実行で取得計画のタイルを取得する。

    保存は、合成の実行で保存方針が必要な区分を許し、保存先が渡されたときだけ。
    それ以外は保存せず、結果の resumable は False になる。
    """
    profile = _check_adapter(adapter)
    _validate_run_id(run_id)
    if not isinstance(plan, TilePlan):
        raise TypeError("plan は TilePlan にしてください")
    if not isinstance(budget, RequestBudget):
        raise TypeError("budget は RequestBudget にしてください")
    if len(plan.tiles) > budget.max_tiles:
        raise RunRejection(PLAN_TOO_LARGE, "取得計画のタイル数が max_tiles を超えています")
    retention = retention if retention is not None else RetentionPolicy()
    persist = state_store is not None and _persist_allowed(adapter, retention)
    store = state_store if persist else None
    if store is not None and any(
        p.name.startswith(f"pe-runstate-{run_id}-") for p in store.directory.iterdir()
    ):
        raise RunRejection(
            PLAN_INVALID, "同じ run_id の実行状態が既にあります（再開を使ってください）"
        )

    state = RunState(
        run_id=run_id,
        created_at=created_at,
        source_id=adapter.source_id,
        is_synthetic=adapter.is_synthetic,
        profile_id=profile.profile_id,
        profile_sha256=profile_fingerprint(profile),
        target=target,
        plan=plan,
        budget=budget,
        tiles={str(t): TileRecord() for t in plan.tiles},
        resumable=persist,
    )
    runner = _Runner(state, adapter, transport, store, min_interval_seconds, clock, sleep)
    if not runner.save():
        runner.stop(StopReason.STATE_INVALID, DETAIL_STATE_WRITE_FAILED)
        return AcquisitionOutcome(state, 0)
    runner.run(lambda record: record.state is TileState.NOT_ATTEMPTED)
    return AcquisitionOutcome(state, runner.calls)


# ---- 再開 ----

_RESUME_FETCH_STATES = frozenset({TileState.NOT_ATTEMPTED, TileState.INTERRUPTED})


def _resume_eligible(record: TileRecord) -> bool:
    """再開で取り直すタイル（J-02：手動の再開で、累積予算の範囲でだけ）。"""
    if record.state in _RESUME_FETCH_STATES:
        return True
    return record.state is TileState.HTTP_ERROR and record.http_status in _RATE_STATUSES


def _stop_state_consistent(stop: Optional[StopReason], records: Iterable[TileRecord]) -> bool:
    """停止理由とタイルの状態の対応（設計 B §4。再開を考慮）。"""
    records = list(records)
    if any(r.pending_attempt for r in records) and stop is not None:
        return False
    if stop is StopReason.COMPLETED:
        return not any(_resume_eligible(r) for r in records)
    if stop is StopReason.RATE_STOPPED:
        return any(
            r.state is TileState.HTTP_ERROR and r.http_status in _RATE_STATUSES for r in records
        )
    if stop is StopReason.SERVER_ERROR:
        return any(
            r.state is TileState.HTTP_ERROR
            and r.http_status is not None
            and 500 <= r.http_status <= 599
            and r.http_status != 503
            for r in records
        )
    if stop is StopReason.UNEXPECTED_HTTP_STATUS:
        return any(
            r.state is TileState.HTTP_ERROR
            and r.http_status is not None
            and r.http_status not in _RATE_STATUSES
            and not 500 <= r.http_status <= 599
            for r in records
        )
    if stop is StopReason.TRANSPORT_ERROR:
        return any(r.state is TileState.INTERRUPTED for r in records)
    return True


def _rebuild_state(
    data: Mapping[str, Any],
    *,
    run_id: str,
    adapter: SourceAdapter,
    profile: FieldProfile,
    target: MatchTarget,
    plan: TilePlan,
    budget: RequestBudget,
) -> RunState:
    """保存した実行状態を検証して復元する（設計 C §4 の V-03〜V-11）。"""
    if data.get("schema_version") != RUNSTATE_SCHEMA_VERSION:
        raise RunRejection(RESUME_SCHEMA_MISMATCH)
    if data.get("run_id") != run_id:
        raise RunRejection(RESUME_RUN_ID_MISMATCH)
    source = data.get("source") or {}
    if (
        source.get("source_id") != adapter.source_id
        or source.get("is_synthetic") is not adapter.is_synthetic
        or source.get("profile_id") != profile.profile_id
        or source.get("profile_sha256") != profile_fingerprint(profile)
    ):
        raise RunRejection(RESUME_PROFILE_MISMATCH)
    stored_plan = data.get("plan") or {}
    if (
        stored_plan.get("plan_sha256") != plan.plan_sha256
        or stored_plan.get("region_wkt_sha256") != plan.region_wkt_sha256
        or stored_plan != plan.to_dict()
    ):
        raise RunRejection(RESUME_PLAN_MISMATCH)
    stored_target = data.get("target") or {}
    if stored_target != {
        "target_ref": target.target_ref,
        "official_name": target.official_name,
        "aliases": list(target.aliases),
    }:
        raise RunRejection(RESUME_TARGET_MISMATCH)
    if data.get("budget") != budget.to_dict():
        raise RunRejection(RESUME_BUDGET_MISMATCH)

    tiles_data = data.get("tiles")
    if not isinstance(tiles_data, dict) or set(tiles_data) != {str(t) for t in plan.tiles}:
        raise RunRejection(RESUME_TILES_MISMATCH)

    records: dict[str, TileRecord] = {}
    for key, item in tiles_data.items():
        records[key] = _rebuild_tile(key, item, adapter)

    try:
        ledger = BudgetLedger.from_dict(data.get("ledger") or {})
    except ValueError as exc:
        raise RunRejection(RESUME_LEDGER_INCONSISTENT, str(exc)) from exc
    if ledger.invariant_violations(budget):
        raise RunRejection(RESUME_LEDGER_INCONSISTENT, "予算の不変条件が成り立ちません")
    if (
        sum(r.attempts for r in records.values()) != ledger.http_requests
        or sum(r.bytes for r in records.values()) != ledger.bytes_received
        or sum(1 for r in records.values() if r.attempts > 0) != ledger.tile_get
        or sum(r.attempts - 1 for r in records.values() if r.attempts > 0) != ledger.retry
        or any(r.retried and r.attempts < 2 for r in records.values())
    ):
        raise RunRejection(RESUME_LEDGER_INCONSISTENT, "タイルの記録と ledger が一致しません")

    raw_stop = data.get("stop_reason")
    try:
        stop = StopReason(raw_stop) if raw_stop is not None else None
    except ValueError as exc:
        raise RunRejection(RESUME_STOP_STATE_INCONSISTENT, "停止理由が不正です") from exc
    if not _stop_state_consistent(stop, records.values()):
        raise RunRejection(RESUME_STOP_STATE_INCONSISTENT)
    factors = data.get("stop_factors")
    if not isinstance(factors, list) or not all(isinstance(f, str) for f in factors):
        raise RunRejection(RESUME_STOP_STATE_INCONSISTENT, "stop_factors が不正です")
    if (stop is None) != (not factors) or (stop is not None and factors[0] != stop.value):
        raise RunRejection(RESUME_STOP_STATE_INCONSISTENT, "stop_factors と停止理由が合いません")

    sessions = data.get("sessions")
    seq = data.get("seq")
    if not (isinstance(sessions, int) and sessions >= 1 and isinstance(seq, int) and seq >= 1):
        raise RunRejection(RESUME_STATE_CORRUPT, "sessions・seq が不正です")
    errors = data.get("errors")
    if not isinstance(errors, list):
        raise RunRejection(RESUME_STATE_CORRUPT, "errors が不正です")
    created_at = data.get("created_at")
    if not isinstance(created_at, str):
        raise RunRejection(RESUME_STATE_CORRUPT, "created_at が不正です")

    return RunState(
        run_id=run_id,
        created_at=created_at,
        source_id=adapter.source_id,
        is_synthetic=adapter.is_synthetic,
        profile_id=profile.profile_id,
        profile_sha256=profile_fingerprint(profile),
        target=target,
        plan=plan,
        budget=budget,
        ledger=ledger,
        tiles=records,
        errors=list(errors),
        stop_reason=stop,
        stop_detail=data.get("stop_detail"),
        stop_factors=list(factors),
        sessions=sessions,
        seq=seq,
        resumable=True,
    )


_TILE_KEYS = {
    "state",
    "attempts",
    "retried",
    "pending_attempt",
    "http_status",
    "retry_after_raw",
    "bytes",
    "error_code",
    "parse_result",
    "parse_result_sha256",
}


def _rebuild_tile(key: str, item: Any, adapter: SourceAdapter) -> TileRecord:
    if not isinstance(item, dict) or set(item) != _TILE_KEYS:
        raise RunRejection(RESUME_TILE_STATE_INVALID, key)
    try:
        state = TileState(item["state"])
    except ValueError as exc:
        raise RunRejection(RESUME_TILE_STATE_INVALID, key) from exc
    for name in ("attempts", "bytes"):
        value = item[name]
        if not (isinstance(value, int) and not isinstance(value, bool) and value >= 0):
            raise RunRejection(RESUME_TILE_STATE_INVALID, key)
    if not isinstance(item["retried"], bool) or not isinstance(item["pending_attempt"], bool):
        raise RunRejection(RESUME_TILE_STATE_INVALID, key)
    # NOT_ATTEMPTED は「未送信」（attempts=0）か、送信を予約したまま結果が未確定（pending）のときだけ。
    # pending は、最初の送信のほか、自動の再試行の予約中（attempts=2）にも起きる。
    if state is TileState.NOT_ATTEMPTED and not (
        (item["attempts"] == 0 and not item["pending_attempt"])
        or (item["attempts"] >= 1 and item["pending_attempt"])
    ):
        raise RunRejection(RESUME_TILE_STATE_INVALID, key)
    if item["pending_attempt"] and item["attempts"] == 0:
        raise RunRejection(RESUME_TILE_STATE_INVALID, key)

    parse_result = None
    serialized = item["parse_result"]
    if state is TileState.FETCHED_OK:
        if not isinstance(serialized, dict) or item["parse_result_sha256"] != sha256_hex(
            serialized
        ):
            raise RunRejection(RESUME_PARSE_RESULT_INVALID, key)
        try:
            parse_result = parse_result_from_dict(serialized)
        except (KeyError, TypeError, ValueError) as exc:
            raise RunRejection(RESUME_PARSE_RESULT_INVALID, key) from exc
        if parse_result.status != PARSE_OK or any(
            f.tile_key != key or f.source_id != adapter.source_id for f in parse_result.features
        ):
            raise RunRejection(RESUME_PARSE_RESULT_INVALID, key)
    elif serialized is not None or item["parse_result_sha256"] is not None:
        raise RunRejection(RESUME_PARSE_RESULT_INVALID, key)

    return TileRecord(
        state=state,
        attempts=item["attempts"],
        retried=item["retried"],
        pending_attempt=item["pending_attempt"],
        http_status=item["http_status"],
        retry_after_raw=item["retry_after_raw"],
        bytes=item["bytes"],
        error_code=item["error_code"],
        parse_result=parse_result,
    )


_LEDGER_MONOTONIC_FIELDS = (
    "tiles_attempted",
    "http_requests",
    "tile_get",
    "retry",
    "bytes_received",
    "retries",
)


def _validate_chain(chain: Sequence[Mapping[str, Any]], adapter: SourceAdapter) -> None:
    """保存した実行状態のチェーン全体の整合を確かめる（B1-05）。

    版・run_id・取得元・対象・計画・予算・作成時刻・タイルの集合が全件で同じで、
    各タイルの記録の型が復元でき、予算の使用量・タイルの試行回数・セッション数が減らないこと。
    """
    first = chain[0]
    constant_keys = ("schema_version", "run_id", "created_at", "source", "target", "plan", "budget")
    previous_ledger: Optional[BudgetLedger] = None
    previous_tiles: dict[str, TileRecord] = {}
    previous_sessions = 0
    for data in chain:
        if data.get("schema_version") != RUNSTATE_SCHEMA_VERSION:
            raise RunRejection(RESUME_SCHEMA_MISMATCH, f"seq {data.get('seq')}")
        for key in constant_keys:
            if data.get(key) != first.get(key):
                raise RunRejection(RESUME_CHAIN_INCONSISTENT, f"{key} が途中で変わっています")
        tiles_data = data.get("tiles")
        if not isinstance(tiles_data, dict) or set(tiles_data) != set(first.get("tiles") or {}):
            raise RunRejection(RESUME_TILES_MISMATCH, f"seq {data.get('seq')}")
        tiles = {key: _rebuild_tile(key, item, adapter) for key, item in tiles_data.items()}
        try:
            ledger = BudgetLedger.from_dict(data.get("ledger") or {})
        except ValueError as exc:
            raise RunRejection(RESUME_LEDGER_INCONSISTENT, str(exc)) from exc
        sessions = data.get("sessions")
        if not isinstance(sessions, int) or isinstance(sessions, bool) or sessions < 1:
            raise RunRejection(RESUME_STATE_CORRUPT, "sessions が不正です")
        if previous_ledger is not None:
            for name in _LEDGER_MONOTONIC_FIELDS:
                if getattr(ledger, name) < getattr(previous_ledger, name):
                    raise RunRejection(RESUME_CHAIN_INCONSISTENT, f"ledger.{name} が減っています")
            if previous_ledger.bytes_uncertain and not ledger.bytes_uncertain:
                raise RunRejection(RESUME_CHAIN_INCONSISTENT, "bytes_uncertain が戻っています")
            if sessions < previous_sessions:
                raise RunRejection(RESUME_CHAIN_INCONSISTENT, "sessions が減っています")
            for key, record in tiles.items():
                before = previous_tiles[key]
                if record.attempts < before.attempts or record.bytes < before.bytes:
                    raise RunRejection(RESUME_CHAIN_INCONSISTENT, f"{key} の記録が減っています")
        previous_ledger, previous_tiles, previous_sessions = ledger, tiles, sessions


def resume_acquisition(
    *,
    run_id: str,
    adapter: SourceAdapter,
    target: MatchTarget,
    plan: TilePlan,
    budget: RequestBudget,
    transport: Transport,
    retention: RetentionPolicy,
    state_store: Optional[RunStateStore],
    min_interval_seconds: float = 0.0,
    clock: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], None] = time.sleep,
) -> AcquisitionOutcome:
    """保存した実行を手動で再開する（J-02）。予算は累積のまま。

    検証のどれかに合わなければ RunRejection（通信0回・書き込み0回）。
    """
    profile = _check_adapter(adapter)
    _validate_run_id(run_id)
    if state_store is None or not _persist_allowed(adapter, retention):
        raise RunRejection(RESUME_NOT_SUPPORTED, "保存できない実行は再開できません")
    chain = state_store.load_chain(run_id)
    _validate_chain(chain, adapter)
    state = _rebuild_state(
        chain[-1],
        run_id=run_id,
        adapter=adapter,
        profile=profile,
        target=target,
        plan=plan,
        budget=budget,
    )
    if state.stop_reason is StopReason.COMPLETED:
        return AcquisitionOutcome(state, 0, nothing_to_resume=True)

    # 送信を予約した後に中断したタイル：予約した試行は使用済みのまま（S-18）
    for key, record in state.tiles.items():
        if record.pending_attempt:
            record.pending_attempt = False
            record.state = TileState.INTERRUPTED
            state.ledger.bytes_uncertain = True
            state.errors.append({"tile": key, "code": "PENDING_ATTEMPT_LOST", "detail": ""})
    state.stop_reason = None
    state.stop_detail = None
    state.stop_factors = []
    state.sessions += 1
    runner = _Runner(state, adapter, transport, state_store, min_interval_seconds, clock, sleep)
    if not runner.save():
        runner.stop(StopReason.STATE_INVALID, DETAIL_STATE_WRITE_FAILED)
        return AcquisitionOutcome(state, 0)
    runner.run(_resume_eligible)
    return AcquisitionOutcome(state, runner.calls)


# ---- 探索の状態・Evidence ----


def collect_raw_features(state: RunState) -> list[RawFeature]:
    """FETCHED_OK のタイルの解析結果を、計画の順に集める。"""
    raws: list[RawFeature] = []
    for tile in state.plan.tiles:
        record = state.tiles[str(tile)]
        if record.state is TileState.FETCHED_OK and record.parse_result is not None:
            raws.extend(record.parse_result.features)
    return raws


def _classification_missing_or_invalid(raw: RawFeature, profile: FieldProfile) -> bool:
    """分類の属性がない・文字列でない・空なら True（Phase 1A の RawFeature と FieldProfile を使う）。"""
    if profile.class_attr is None:
        return True
    value = raw.properties.get(profile.class_attr)
    return not isinstance(value, str) or value == ""


def derive_search_status(
    state: RunState, extraction: ExtractionResult, profile: FieldProfile
) -> tuple[SearchStatus, tuple[str, ...]]:
    """タイルの状態とデータ品質から、Phase 1A の SearchStatus を作る（設計 A-7）。

    データ品質の欠けは保守的に扱う（J-03・B1-04）：取得したタイルに、形の崩れた Feature、
    分類の属性がない・不正な地物、座標の検査で除外された神社の地物のどれかがあれば INCOMPLETE。
    """
    records = list(state.tiles.values())
    if not records:
        return SearchStatus.INCOMPLETE, ()
    reasons: list[str] = []
    fetched = [r for r in records if r.state is TileState.FETCHED_OK and r.parse_result is not None]
    if any(r.parse_result.invalid_feature_count > 0 for r in fetched if r.parse_result):
        reasons.append(DQ_INVALID_FEATURE_IN_TILE)
    if any(
        _classification_missing_or_invalid(raw, profile)
        for r in fetched
        if r.parse_result
        for raw in r.parse_result.features
    ):
        reasons.append(DQ_CLASSIFICATION_MISSING_OR_INVALID)
    if extraction.rejected:
        reasons.append(DQ_SHRINE_FEATURE_COORD_REJECTED)
    states = {r.state for r in records}
    if not states <= {TileState.FETCHED_OK, TileState.HTTP_404}:
        return SearchStatus.INCOMPLETE, tuple(reasons)
    if reasons:
        return SearchStatus.INCOMPLETE, tuple(reasons)
    if states == {TileState.FETCHED_OK}:
        return SearchStatus.COMPLETE, ()
    return SearchStatus.COMPLETE_WITH_404, ()


def _contains_primary_key(value: Any) -> bool:
    if isinstance(value, Mapping):
        return any(
            (isinstance(k, str) and "primary" in k.lower()) or _contains_primary_key(v)
            for k, v in value.items()
        )
    if isinstance(value, (list, tuple)):
        return any(_contains_primary_key(v) for v in value)
    return False


def acquisition_summary(state: RunState, dq_reasons: Sequence[str]) -> dict[str, Any]:
    counts = state.tile_state_counts()
    return {
        "acquisition_schema_version": ACQUISITION_SCHEMA_VERSION,
        "run_id": state.run_id,
        "stop_reason": state.stop_reason.value if state.stop_reason else None,
        "stop_detail": state.stop_detail,
        "stop_factors": list(state.stop_factors),
        "plan_source": state.plan.plan_source,
        "zoom": state.plan.zoom,
        "tiles_planned": len(state.plan.tiles),
        "tile_state_counts": counts,
        "tiles_404": counts[TileState.HTTP_404.value],
        "data_quality_incomplete_reasons": list(dq_reasons),
        "ledger": {
            "http_requests": state.ledger.http_requests,
            "retries": state.ledger.retries,
            "bytes_received": state.ledger.bytes_received,
            "tiles_attempted": state.ledger.tiles_attempted,
            "bytes_uncertain": state.ledger.bytes_uncertain,
        },
        "resumable": state.resumable,
        "sessions": state.sessions,
    }


def attach_acquisition_summary(
    record: Mapping[str, Any], summary: Mapping[str, Any]
) -> dict[str, Any]:
    """Phase 1A の記録のコピーに "acquisition" を足す（設計 A-9）。判定のキーを再び確かめる。"""
    if "acquisition" in record:
        raise ValueError("記録には既に acquisition があります")
    combined = copy.deepcopy(dict(record))
    combined["acquisition"] = copy.deepcopy(dict(summary))
    assert_no_forbidden_keys(combined)
    if _contains_primary_key(combined):
        raise ValueError("primary を含むキーは出力できません")
    return combined


def assemble_evidence(
    state: RunState,
    adapter: SourceAdapter,
    source: SourceMetadata,
    *,
    feature_filter: Optional[Callable[[Sequence[ShrineFeature]], Sequence[ShrineFeature]]] = None,
) -> tuple[MatchResult, dict[str, Any]]:
    """取得の結果から照合と Evidence を作る（Phase 1A の関数をこの順に使う）。

    feature_filter は区域での絞り込み（range_resolver.region_feature_filter）を渡す。
    """
    profile = _check_adapter(adapter)
    if source.source_id != state.source_id or source.is_synthetic is not state.is_synthetic:
        raise ValueError("source と実行の取得元が一致しません")
    extraction = extract_shrine_features(collect_raw_features(state), profile)
    features: Sequence[ShrineFeature] = extraction.features
    if feature_filter is not None:
        features = list(feature_filter(features))
    status, dq_reasons = derive_search_status(state, extraction, profile)
    match = match_target(
        state.target, features, search_status=status, search_scope=state.plan.search_scope
    )
    record = build_evidence_record(state.target, match, source, extraction_warnings=dq_reasons)
    return match, attach_acquisition_summary(record, acquisition_summary(state, dq_reasons))


def tiles_from_strings(values: Iterable[str]) -> list[TileKey]:
    """ "z/x/y" の文字列の一覧をタイルにする。不正なら RunRejection(PLAN_INVALID)。"""
    try:
        return [TileKey.from_string(v) for v in values]
    except TileError as exc:
        raise RunRejection(PLAN_INVALID, str(exc)) from exc
