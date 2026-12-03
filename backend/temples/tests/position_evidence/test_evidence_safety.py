"""Evidence の出力と安全の境界のテスト。

T-xxx は合成テストの表の ID、F04-xx は受け入れ条件 F-04、FR-xx は合成 Fixture の制限、
DT-xx は決定性。

注意：このファイルは GIS のモジュール名を文字列の直書きで持たない
（既存の backend/conftest.py の収集規則がファイルの先頭の文字列で GIS のテストを判定するため）。
"""

from __future__ import annotations

import json
import random
import re
import socket
from pathlib import Path

import pytest

from temples.position_evidence.adapters import (
    GSI_ANNO_PROFILE_UNVERIFIED,
    SYNTHETIC_TEST_PROFILE,
    GeoJsonAnnoAdapter,
    ProfileNotVerified,
)
from temples.position_evidence.evidence import (
    FORBIDDEN_OUTPUT_KEYS,
    RetentionCategory,
    RetentionPolicy,
    SourceMetadata,
    assert_no_forbidden_keys,
    build_evidence_record,
)
from temples.position_evidence.extraction import extract_shrine_features
from temples.position_evidence.matching import MatchTarget, SearchStatus, match_target

TESTS_DIR = Path(__file__).resolve().parent
PACKAGE_DIR = TESTS_DIR.parents[1] / "position_evidence"
FIXTURE_DIR = TESTS_DIR / "fixtures"
TARGET = MatchTarget("synthetic-001", "合成神社")


def _source(is_synthetic: bool = True) -> SourceMetadata:
    return SourceMetadata(
        source_id="syn-source",
        is_synthetic=is_synthetic,
        data_version="syn-v1",
        retrieved_at="2026-01-01T00:00:00Z",
        url=None,
        attribution="合成データ",
    )


def _record_from(synth, items, status=SearchStatus.COMPLETE):
    adapter = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")
    parsed = adapter.parse(synth.body(items), tile_key="t-1")
    extracted = extract_shrine_features(parsed.features, SYNTHETIC_TEST_PROFILE)
    match = match_target(TARGET, extracted.features, search_status=status, search_scope="syn-scope")
    return build_evidence_record(TARGET, match, _source())


# ---- 外部通信・名前解決・DB ----


def test_T_SAF_01_external_connection_is_blocked():
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        with pytest.raises(RuntimeError, match="外部通信"):
            sock.connect(("192.0.2.1", 80))  # 文書用の予約アドレス（RFC 5737）
    finally:
        sock.close()
    with pytest.raises(RuntimeError, match="外部通信"):
        socket.create_connection(("192.0.2.1", 80), timeout=0.1)


def test_T_SAF_02_database_access_is_blocked():
    from django.db import connection

    with pytest.raises(RuntimeError, match="Database access not allowed"):
        connection.cursor()


def test_T_SAF_13_dns_resolution_is_blocked():
    with pytest.raises(RuntimeError, match="外部通信"):
        socket.getaddrinfo("example.invalid", 443)
    with pytest.raises(RuntimeError, match="外部通信"):
        socket.gethostbyname("example.invalid")


# ---- Profile・保存・出力 ----


def test_T_SAF_04_unverified_gsi_profile_cannot_be_used(synth):
    with pytest.raises(ProfileNotVerified):
        GeoJsonAnnoAdapter(GSI_ANNO_PROFILE_UNVERIFIED, source_id="gsi")
    with pytest.raises(ProfileNotVerified):
        extract_shrine_features([], GSI_ANNO_PROFILE_UNVERIFIED)
    # 実在の属性名・コード・判別規則を推測で入れていない
    profile = GSI_ANNO_PROFILE_UNVERIFIED
    assert profile.verified is False
    assert profile.class_attr is None
    assert profile.text_attr is None
    assert profile.feature_id_attr is None
    assert profile.semantics_attr is None
    assert profile.shrine_class_values == frozenset()
    assert dict(profile.semantics_map) == {}
    assert profile.comparison_attrs == ()


def test_T_SAF_05_retention_policy_defaults_to_store_nothing():
    policy = RetentionPolicy()
    assert len(RetentionCategory) == 7
    assert all(not policy.allows(category) for category in RetentionCategory)


def test_T_SAF_06_evidence_output_has_no_gate_decision(synth):
    record = _record_from(synth, [synth.feature(fid="syn-f-1", anchor="syn_feature")])

    keys = set()

    def walk(value):
        if isinstance(value, dict):
            for key, child in value.items():
                keys.add(key.lower())
                walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)

    walk(record)
    assert not keys & FORBIDDEN_OUTPUT_KEYS
    assert not {k for k in keys if "primary" in k}
    assert record["decision_scope"] == "MATERIAL_FOR_INDIVIDUAL_REVIEW_ONLY"
    assert record["match"]["label"] == "EXACT"  # 照合ラベルであって G1 PASS ではない
    with pytest.raises(ValueError):
        assert_no_forbidden_keys({"nested": [{"Position_Status": "PASS"}]})


def test_T_SAF_06b_synthetic_evidence_is_distinguished_from_source_evidence(synth):
    record = _record_from(synth, [synth.feature(fid="syn-f-1")])
    assert record["evidence_kind"] == "SYNTHETIC_TEST"
    assert record["source"]["terms_status"] == "NOT_APPLICABLE_SYNTHETIC"


def test_T_SAF_06c_evidence_preserves_semantics_warnings_and_metadata(synth):
    record = _record_from(
        synth,
        [
            synth.feature(fid="syn-f-1", anchor="syn_label"),
            synth.feature(fid="syn-f-2", anchor=None, lon=synth.lon + 0.001),
        ],
    )
    assert record["match"]["label"] == "AMBIGUOUS"
    semantics = {c["source_feature_id"]: c for c in record["candidates"]}
    assert semantics["syn-f-1"]["point_semantics"] == "TEXT_ANCHOR"
    assert semantics["syn-f-1"]["position_evidence_eligible_by_semantics"] is False
    assert "TEXT_ANCHOR_NOT_POSITION_EVIDENCE" in semantics["syn-f-1"]["warnings"]
    assert semantics["syn-f-2"]["point_semantics"] == "UNDETERMINED"
    assert "POINT_SEMANTICS_UNDETERMINED" in record["hold_candidate_reasons"]
    assert "MATCH_AMBIGUOUS" in record["hold_candidate_reasons"]
    assert record["source"]["data_version"] == "syn-v1"
    assert record["source"]["retrieved_at"] == "2026-01-01T00:00:00Z"


# ---- 合成 Fixture の制限 ----

_STRUCTURAL_KEYS = {"type", "features", "geometry", "coordinates", "properties"}


def test_T_SAF_10_fixture_attribute_names_are_synthetic_only():
    files = sorted(FIXTURE_DIR.iterdir())
    assert files, "合成 Fixture がありません"
    key_pattern = re.compile(r'"([^"\\]+)"\s*:')
    for path in files:
        text = path.read_text(encoding="utf-8")
        for key in key_pattern.findall(text):
            assert key in _STRUCTURAL_KEYS or key.startswith("syn_"), (path.name, key)


def test_FR_01_fixture_files_respect_approved_limits():
    files = [p for p in FIXTURE_DIR.iterdir()]
    assert len(files) <= 100
    assert all(p.is_file() and not p.is_symlink() for p in files)
    assert all(p.suffix in {".geojson", ".json"} for p in files)
    assert all(p.stat().st_size <= 1_000_000 for p in files)
    assert sum(p.stat().st_size for p in files) <= 100_000_000


def test_FR_02_approved_limits_are_the_defaults(synthetic_fixtures):
    assert synthetic_fixtures.max_file_bytes == 1_000_000
    assert synthetic_fixtures.max_files == 100
    assert synthetic_fixtures.max_total_bytes == 100_000_000


@pytest.mark.parametrize("name", ["../conftest.py", "../../../position_evidence/__init__.py"])
def test_FR_03_paths_outside_fixture_dir_are_rejected(fixture_reader_class, name):
    reader = fixture_reader_class(FIXTURE_DIR)
    with pytest.raises(Exception, match="外|拡張子"):
        reader.read(name)


def test_FR_04_absolute_path_is_rejected(fixture_reader_class):
    reader = fixture_reader_class(FIXTURE_DIR)
    with pytest.raises(Exception, match="絶対パス"):
        reader.read(str(FIXTURE_DIR / "valid_points.geojson"))


def test_FR_05_symlink_is_rejected(fixture_reader_class, tmp_path):
    outside = tmp_path / "outside.geojson"
    outside.write_text("{}", encoding="utf-8")
    base = tmp_path / "base"
    base.mkdir()
    (base / "link.geojson").symlink_to(outside)
    reader = fixture_reader_class(base)
    with pytest.raises(Exception, match="シンボリックリンク"):
        reader.read("link.geojson")


def test_FR_06_oversized_file_is_rejected(fixture_reader_class, tmp_path):
    big = tmp_path / "big.geojson"
    big.write_bytes(b" " * 1_000_001)
    reader = fixture_reader_class(tmp_path)
    with pytest.raises(Exception, match="1ファイルの上限"):
        reader.read("big.geojson")


def test_FR_07_file_count_limit(fixture_reader_class, tmp_path):
    for i in range(101):
        (tmp_path / f"f{i:03d}.geojson").write_text("{}", encoding="utf-8")
    reader = fixture_reader_class(tmp_path)
    for i in range(100):
        reader.read(f"f{i:03d}.geojson")
    reader.read("f000.geojson")  # 同じファイルの読み直しは数えない
    assert reader.files_read == 100
    with pytest.raises(Exception, match="ファイル数の上限"):
        reader.read("f100.geojson")


def test_FR_08_total_size_limit_logic(fixture_reader_class, tmp_path):
    # 合計の上限の判定を、小さい上限で確かめる（既定値は FR-02 で確認）
    for name in ("a.geojson", "b.geojson"):
        (tmp_path / name).write_bytes(b" " * 600)
    reader = fixture_reader_class(tmp_path, max_total_bytes=1_000)
    reader.read("a.geojson")
    with pytest.raises(Exception, match="合計の大きさの上限"):
        reader.read("b.geojson")


def test_FR_09_wrong_extension_is_rejected(fixture_reader_class, tmp_path):
    (tmp_path / "data.txt").write_text("{}", encoding="utf-8")
    reader = fixture_reader_class(tmp_path)
    with pytest.raises(Exception, match="拡張子"):
        reader.read("data.txt")


# ---- 受け入れ条件 F-04（テストの実行の安全）と GIS の分離 ----

_NETWORK_MODULES = ("requests", "httpx", "urllib", "http.client", "socket", "aiohttp", "urllib3")
_GIS_PREFIX = "django.contrib." + "gis"
_GIS_HINTS = (
    "from " + _GIS_PREFIX,
    "import " + "GEOS",
    "from " + _GIS_PREFIX + ".gdal",
    "from " + _GIS_PREFIX + ".geos",
)


def _package_sources():
    files = sorted(PACKAGE_DIR.glob("*.py"))
    assert files
    return [(p, p.read_text(encoding="utf-8")) for p in files]


def _imported_modules(source: str) -> list[str]:
    modules = []
    for line in source.splitlines():
        match = re.match(r"\s*(?:from\s+([\w\.]+)\s+import|import\s+([\w\.]+))", line)
        if match:
            modules.append(match.group(1) or match.group(2))
    return modules


def test_F04_01_package_has_no_network_client():
    for path, source in _package_sources():
        for module in _imported_modules(source):
            root = module.split(".")[0]
            assert module not in _NETWORK_MODULES and root not in _NETWORK_MODULES, (
                path.name,
                module,
            )


def test_F04_02_package_has_no_gis_import():
    for path, source in _package_sources():
        for module in _imported_modules(source):
            assert not module.startswith(_GIS_PREFIX), (path.name, module)


def test_F04_03_package_has_no_database_or_model_access():
    for path, source in _package_sources():
        for module in _imported_modules(source):
            assert not module.startswith("django.db"), (path.name, module)
            assert "models" not in module.split("."), (path.name, module)


def test_T_SAF_14_test_files_are_not_excluded_by_gis_collection_rule():
    # backend/conftest.py は DISABLE_GIS_FOR_TESTS=1 のとき、先頭 4000 文字に
    # GIS の import の文字列を含むテストファイルを収集しない。
    # Phase 1A のファイルがその条件に当たらないことを確かめる。
    targets = sorted(TESTS_DIR.glob("*.py")) + sorted(PACKAGE_DIR.glob("*.py"))
    for path in targets:
        head = path.read_text(encoding="utf-8")[:4000]
        assert not any(hint in head for hint in _GIS_HINTS), path.name


# ---- 決定性 ----


def test_DT_01_extraction_is_independent_of_input_order(synth):
    items = [
        synth.feature(fid=f"syn-f-{i}", text=f"合成社{i}", lon=synth.lon + i * 0.001)
        for i in range(6)
    ]
    items.append(synth.feature(fid=None, text="合成神社", lon=synth.lon + 0.01))
    items.append(synth.feature(fid=None, text="合成神社", lon=synth.lon + 0.01))
    adapter = GeoJsonAnnoAdapter(SYNTHETIC_TEST_PROFILE, source_id="syn-source")

    baseline = extract_shrine_features(
        adapter.parse(synth.body(items), tile_key="t-1").features, SYNTHETIC_TEST_PROFILE
    )
    rng = random.Random(20261203)
    for _ in range(5):
        shuffled = items[:]
        rng.shuffle(shuffled)
        again = extract_shrine_features(
            adapter.parse(synth.body(shuffled), tile_key="t-1").features, SYNTHETIC_TEST_PROFILE
        )
        assert [
            (f.source_feature_id, f.coordinate_raw, f.text, f.warnings) for f in again.features
        ] == [
            (f.source_feature_id, f.coordinate_raw, f.text, f.warnings) for f in baseline.features
        ]


def test_DT_02_evidence_record_is_deterministic(synth):
    items = [
        synth.feature(fid="syn-f-2", text="合成神社", lon=synth.lon + 0.002),
        synth.feature(fid="syn-f-1", text="合成神社", lon=synth.lon + 0.001),
    ]
    first = json.dumps(_record_from(synth, items), sort_keys=True, ensure_ascii=False)
    second = json.dumps(
        _record_from(synth, list(reversed(items))), sort_keys=True, ensure_ascii=False
    )
    assert first == second
