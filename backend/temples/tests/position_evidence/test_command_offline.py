"""管理コマンド position_evidence_offline のテスト（GIS を使わない）。

ID は Phase 1B の合成テストの表の ID。
"""

from __future__ import annotations

import io
import json
from pathlib import Path

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from temples.management.commands import position_evidence_offline as cmd
from temples.position_evidence.acquisition import REPO_ROOT

FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures"


def _call(*args):
    out = io.StringIO()
    call_command("position_evidence_offline", *args, stdout=out)
    return out.getvalue()


def test_CMD_01_stdout_is_default_and_no_file_is_written(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    payload = json.loads(_call("--scenario", "pe1b_scenario_basic.json"))
    record = payload["evidence"]
    assert record["match"]["label"] == "EXACT"
    assert record["evidence_kind"] == "SYNTHETIC_TEST"
    assert record["acquisition"]["stop_reason"] == "COMPLETED"
    assert payload["transport_calls"] == 3
    assert list(tmp_path.iterdir()) == []


def test_CMD_02_command_uses_no_network_dns_or_db():
    # このディレクトリの conftest が外部通信・名前解決を止め、pytest-django が DB を拒否する。
    # どれかに触れればここで例外になる。
    payload = json.loads(_call("--scenario", "pe1b_scenario_basic.json"))
    assert payload["evidence"]["acquisition"]["ledger"]["http_requests"] == 3


def test_T_SAF_03_dry_run_has_no_side_effects(tmp_path, monkeypatch):
    class _NoTransport:
        def __init__(self, *_a, **_k):
            raise AssertionError("dry-run で Transport を作ってはいけません")

    monkeypatch.setattr(cmd, "FakeTransport", _NoTransport)
    state_dir = tmp_path / "state"
    state_dir.mkdir()
    output = tmp_path / "out.json"
    payload = json.loads(
        _call(
            "--scenario",
            "pe1b_scenario_basic.json",
            "--dry-run",
            "--output",
            str(output),
            "--state-dir",
            str(state_dir),
        )
    )
    assert payload["dry_run"] is True
    assert len(payload["plan"]["tiles"]) == 3
    assert not output.exists()
    assert list(state_dir.iterdir()) == []


@pytest.mark.parametrize(
    "name", ["../conftest.py", "../../position_evidence/conftest.py", "/etc/hosts"]
)
def test_T_SAF_07_scenario_outside_fixture_dir_is_rejected(name):
    with pytest.raises(CommandError, match="FIXTURE_REJECTED"):
        _call("--scenario", name)


def test_T_SAF_08_symlink_is_rejected(tmp_path):
    outside = tmp_path / "outside.json"
    outside.write_text("{}", encoding="utf-8")
    base = tmp_path / "base"
    base.mkdir()
    (base / "link.json").symlink_to(outside)
    with pytest.raises(cmd.FixtureRejected, match="シンボリックリンク"):
        cmd.SafeFixtureReader(base).read("link.json")


def test_T_SAF_09_size_count_total_and_suffix_limits(tmp_path):
    big = tmp_path / "big.json"
    big.write_bytes(b" " * 1_000_001)
    with pytest.raises(cmd.FixtureRejected, match="1ファイルの上限"):
        cmd.SafeFixtureReader(tmp_path).read("big.json")

    many = tmp_path / "many"
    many.mkdir()
    for i in range(101):
        (many / f"f{i:03d}.json").write_text("{}", encoding="utf-8")
    reader = cmd.SafeFixtureReader(many)
    for i in range(100):
        reader.read(f"f{i:03d}.json")
    with pytest.raises(cmd.FixtureRejected, match="ファイル数の上限"):
        reader.read("f100.json")

    total = tmp_path / "total"
    total.mkdir()
    for name in ("a.json", "b.json"):
        (total / name).write_bytes(b" " * 600)
    small = cmd.SafeFixtureReader(total, max_total_bytes=1_000)
    small.read("a.json")
    with pytest.raises(cmd.FixtureRejected, match="合計の大きさの上限"):
        small.read("b.json")

    (tmp_path / "data.txt").write_text("{}", encoding="utf-8")
    with pytest.raises(cmd.FixtureRejected, match="拡張子"):
        cmd.SafeFixtureReader(tmp_path).read("data.txt")


@pytest.mark.parametrize(
    "target",
    [
        lambda tmp: str(REPO_ROOT / "backend" / "pe1b-output.json"),
        lambda tmp: "/pe1b-output.json",
    ],
)
def test_T_SAF_11_output_path_restrictions(tmp_path, target):
    path = target(tmp_path)
    with pytest.raises(CommandError, match="OUTPUT_NOT_ALLOWED"):
        _call("--scenario", "pe1b_scenario_basic.json", "--output", path)
    assert not Path(path).exists()


def test_T_SAF_12_existing_output_is_not_overwritten(tmp_path):
    output = tmp_path / "out.json"
    output.write_text("keep", encoding="utf-8")
    with pytest.raises(CommandError, match="OUTPUT_EXISTS"):
        _call("--scenario", "pe1b_scenario_basic.json", "--output", str(output))
    assert output.read_text(encoding="utf-8") == "keep"


def test_T_SAF_12b_new_output_file_is_written_once(tmp_path):
    output = tmp_path / "out.json"
    _call("--scenario", "pe1b_scenario_basic.json", "--output", str(output))
    record = json.loads(output.read_text(encoding="utf-8"))["evidence"]
    assert record["match"]["label"] == "EXACT"


def test_CMD_03_state_dir_restrictions(tmp_path):
    with pytest.raises(CommandError, match="STATE_DIR_NOT_ALLOWED"):
        _call("--scenario", "pe1b_scenario_basic.json", "--state-dir", str(REPO_ROOT / "backend"))
    with pytest.raises(CommandError, match="STATE_DIR_NOT_ALLOWED"):
        _call("--scenario", "pe1b_scenario_basic.json", "--state-dir", str(tmp_path / "missing"))


def test_CMD_04_resume_through_command(tmp_path):
    first = json.loads(_call("--scenario", "pe1b_scenario_rate.json", "--state-dir", str(tmp_path)))
    assert first["evidence"]["acquisition"]["stop_reason"] == "RATE_STOPPED"
    assert first["evidence"]["match"]["label"] == "SEARCH_INCOMPLETE"
    resumed = json.loads(
        _call(
            "--scenario",
            "pe1b_scenario_rate_resume.json",
            "--state-dir",
            str(tmp_path),
            "--resume",
            "syn-run-rate",
        )
    )
    assert resumed["transport_calls"] == 2  # 取得済みのタイル A は取り直さない
    assert resumed["evidence"]["acquisition"]["stop_reason"] == "COMPLETED"
    assert resumed["evidence"]["acquisition"]["sessions"] == 2
    assert resumed["evidence"]["match"]["label"] == "EXACT"


def test_CMD_04b_resume_run_id_must_match_scenario(tmp_path):
    with pytest.raises(CommandError, match="RESUME_RUN_ID_MISMATCH"):
        _call(
            "--scenario",
            "pe1b_scenario_rate_resume.json",
            "--state-dir",
            str(tmp_path),
            "--resume",
            "syn-run-other",
        )


def test_CMD_04c_resume_without_state_dir_is_not_supported():
    with pytest.raises(CommandError, match="RESUME_NOT_SUPPORTED"):
        _call("--scenario", "pe1b_scenario_rate_resume.json", "--resume", "syn-run-rate")


def test_CMD_05_reader_parity_with_phase1a_reader(fixture_reader_class, tmp_path):
    phase1a = fixture_reader_class(FIXTURE_DIR)
    phase1b = cmd.SafeFixtureReader(FIXTURE_DIR)
    for name in ("max_file_bytes", "max_files", "max_total_bytes"):
        assert getattr(phase1a, name) == getattr(phase1b, name)
    assert cmd.APPROVED_MAX_FILE_BYTES == 1_000_000
    assert cmd.APPROVED_MAX_FILES == 100
    assert cmd.APPROVED_MAX_TOTAL_BYTES == 100_000_000

    (tmp_path / "ok.json").write_text("{}", encoding="utf-8")
    (tmp_path / "big.json").write_bytes(b" " * 1_000_001)
    (tmp_path / "bad.txt").write_text("{}", encoding="utf-8")
    outside = tmp_path.parent / f"{tmp_path.name}-outside.json"
    outside.write_text("{}", encoding="utf-8")
    (tmp_path / "link.json").symlink_to(outside)
    cases = [
        "ok.json",
        "big.json",
        "bad.txt",
        "link.json",
        "../x.json",
        str(tmp_path / "ok.json"),
        "",
    ]
    for name in cases:
        results = []
        for reader in (fixture_reader_class(tmp_path), cmd.SafeFixtureReader(tmp_path)):
            try:
                results.append(("ok", reader.read(name)))
            except Exception as exc:  # 型は違うので、拒否されたかどうかと理由の文を比べる
                results.append(("rejected", str(exc)))
        assert results[0] == results[1], name


def test_CMD_06_region_scenario_without_geometry_library(monkeypatch):
    def _unavailable():
        raise cmd.RangeResolverUnavailable("合成：幾何のライブラリなし")

    monkeypatch.setattr(cmd, "load_geos", _unavailable)
    with pytest.raises(CommandError, match="RANGE_RESOLVER_UNAVAILABLE"):
        _call("--scenario", "pe1b_scenario_region.json")
