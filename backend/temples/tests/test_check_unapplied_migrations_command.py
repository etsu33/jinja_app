"""起動時の「未適用のマイグレーション」の確認コマンド（読むだけ。実行はしない）。"""

import os
import subprocess
import sys
import threading
import time
from pathlib import Path
from unittest.mock import MagicMock, Mock

from django.db.migrations.exceptions import InconsistentMigrationHistory
from django.db.utils import InterfaceError, OperationalError

from io import StringIO
from types import SimpleNamespace

import pytest
from django.core.management import call_command

from temples.management.commands import check_unapplied_migrations as command_module


def _run() -> str:
    out = StringIO()
    call_command("check_unapplied_migrations", stdout=out)
    return out.getvalue()


@pytest.mark.django_db
def test_all_applied_prints_one_ok_line():
    output = _run()

    assert output.strip().splitlines() == [
        "[migration-check] OK all migrations applied"
    ]


@pytest.mark.django_db
def test_unapplied_migrations_are_listed_by_name(monkeypatch):
    plan = [
        (SimpleNamespace(app_label="users", name="0010_premium_pass_purchase"), False),
        (SimpleNamespace(app_label="temples", name="0122_example"), False),
        (SimpleNamespace(app_label="temples", name="0121_rollback"), True),
    ]
    monkeypatch.setattr(
        command_module.MigrationExecutor, "migration_plan", lambda self, targets: plan
    )

    lines = _run().strip().splitlines()

    assert lines[0].startswith("[migration-check] UNAPPLIED MIGRATIONS count=2.")
    assert lines[1:] == [
        "[migration-check] UNAPPLIED users.0010_premium_pass_purchase",
        "[migration-check] UNAPPLIED temples.0122_example",
    ]


@pytest.mark.django_db
def test_check_failure_is_logged_and_does_not_raise(monkeypatch):
    def boom(self, targets):
        raise RuntimeError("db down")

    monkeypatch.setattr(command_module.MigrationExecutor, "migration_plan", boom)

    output = _run()

    assert (
        output.strip()
        == "[migration-check] CHECK FAILED error_type=RuntimeError; startup continues"
    )


@pytest.fixture
def fake_db(monkeypatch):
    connection = MagicMock()
    connection.cursor.return_value.__enter__ = Mock(return_value=Mock())
    connection.cursor.return_value.__exit__ = Mock(return_value=False)
    graph = SimpleNamespace(
        nodes={("temples", "0001"): object()}, leaf_nodes=lambda: [("temples", "0001")]
    )
    loader = SimpleNamespace(
        graph=graph,
        applied_migrations={("temples", "0001"): object()},
        check_consistent_history=Mock(),
    )
    executor = SimpleNamespace(loader=loader, migration_plan=Mock(return_value=[]))
    factory = Mock(return_value=executor)
    monkeypatch.setattr(command_module, "connections", {"default": connection})
    monkeypatch.setattr(command_module, "MigrationExecutor", factory)
    return connection, executor, factory


def strict(*args):
    output = StringIO()
    try:
        call_command("check_unapplied_migrations", "--strict", *args, stdout=output)
    except SystemExit as exc:
        return exc.code, output.getvalue()
    return 0, output.getvalue()


def test_strict_ok_and_no_migrations_executed(fake_db, monkeypatch):
    connection, executor, factory = fake_db
    executor.migrate = Mock(side_effect=AssertionError("must not migrate"))
    import django.core.management

    monkeypatch.setattr(
        django.core.management,
        "call_command",
        Mock(side_effect=AssertionError("must not invoke migrate")),
    )
    code, output = strict()
    assert code == 0
    assert output.strip() == "[migration-check] OK all migrations applied"
    assert not executor.migrate.called
    connection.cursor.return_value.__enter__.return_value.execute.assert_called_once()


def test_strict_unapplied_no_retry(fake_db):
    connection, executor, factory = fake_db
    executor.migration_plan.return_value = [
        (SimpleNamespace(app_label="temples", name="0127_photo"), False)
    ]
    code, output = strict()
    assert (
        code == 2
        and "UNAPPLIED temples.0127_photo" in output
        and "runbook.md" in output
    )
    assert connection.ensure_connection.call_count == 1


def test_retry_transient_then_success(fake_db, monkeypatch):
    connection, _, _ = fake_db
    connection.ensure_connection.side_effect = [
        OperationalError("secret"),
        OperationalError("secret"),
        None,
    ]
    sleeps = []
    monkeypatch.setattr(command_module.time, "sleep", sleeps.append)
    code, output = strict()
    assert code == 0 and sleeps == [2, 4]
    assert output.count("RETRY attempt=") == 2 and "secret" not in output


@pytest.mark.parametrize("error", [OperationalError, InterfaceError])
def test_retry_budget_with_fake_clock(fake_db, monkeypatch, error):
    connection, _, _ = fake_db
    connection.ensure_connection.side_effect = error("sensitive")
    now = [0.0]
    waits = []
    monkeypatch.setattr(command_module.time, "monotonic", lambda: now[0])

    def sleep(seconds):
        waits.append(seconds)
        now[0] += seconds

    monkeypatch.setattr(command_module.time, "sleep", sleep)
    code, output = strict()
    assert code == 4 and waits == [2, 4, 8, 15, 15, 11]
    assert now[0] == 55 and "sensitive" not in output
    assert "DB UNAVAILABLE" in output


def test_query_failure_retries(fake_db, monkeypatch):
    _, executor, _ = fake_db
    executor.migration_plan.side_effect = OperationalError("sensitive")
    now = [0.0]
    monkeypatch.setattr(command_module.time, "monotonic", lambda: now[0])
    monkeypatch.setattr(
        command_module.time,
        "sleep",
        lambda seconds: now.__setitem__(0, now[0] + seconds),
    )
    code, output = strict("--max-wait-seconds", "8")
    assert code == 4 and "RETRY attempt=1" in output
    assert executor.migration_plan.call_count == 3


def test_inconsistent_and_unexpected_fail_closed(fake_db):
    connection, executor, _ = fake_db
    executor.loader.check_consistent_history.side_effect = InconsistentMigrationHistory(
        "private-host secret"
    )
    code, output = strict()
    assert code == 3 and "INCONSISTENT HISTORY" in output and "secret" not in output
    assert connection.ensure_connection.call_count == 1
    executor.loader.applied_migrations[("old", "0009")] = object()
    code, output = strict()
    assert code == 3 and "WARNING APPLIED_NOT_ON_DISK old.0009" in output
    executor.loader.check_consistent_history.side_effect = RuntimeError("secret")
    code, output = strict()
    assert (
        code == 5
        and "UNVERIFIABLE error_type=RuntimeError" in output
        and "OK " not in output
    )


def test_backward_and_invalid_values_fail(fake_db):
    _, executor, _ = fake_db
    executor.migration_plan.return_value = [
        (SimpleNamespace(app_label="a", name="b"), True)
    ]
    assert strict()[0] == 5
    for number in ("0", "61"):
        code, output = strict("--max-wait-seconds", number)
        assert code == 5 and "UNVERIFIABLE" in output


def test_database_only_is_warning_not_bypass(fake_db):
    _, executor, _ = fake_db
    executor.loader.applied_migrations[("old", "0009")] = object()
    code, output = strict()
    assert (
        code == 0
        and "WARNING APPLIED_NOT_ON_DISK old.0009" in output
        and "OK " in output
    )
    executor.migration_plan.return_value = [
        (SimpleNamespace(app_label="new", name="0001"), False)
    ]
    code, output = strict()
    assert code == 2 and "WARNING APPLIED_NOT_ON_DISK old.0009" in output


def test_stalled_watchdog_same_process(fake_db, monkeypatch):
    connection, _, _ = fake_db
    released = threading.Event()
    exit_codes = []

    def block():
        released.wait(30)

    def hard_exit(code):
        exit_codes.append(code)
        released.set()

    monkeypatch.setattr(connection, "ensure_connection", block)
    monkeypatch.setattr(command_module, "_hard_exit", hard_exit)
    start = time.monotonic()
    code, output = strict("--max-wait-seconds", "1")
    elapsed = time.monotonic() - start
    assert 1 <= elapsed < 1.5 and exit_codes == [5] and code == 5
    assert "DEADLINE EXCEEDED" in output and "OK " not in output


def test_stalled_watchdog_subprocess():
    code = """import django, time
from django.db import connections
django.setup()
connections['default'].ensure_connection = lambda: time.sleep(30)
from django.core.management import call_command
call_command('check_unapplied_migrations', '--strict', '--max-wait-seconds', '2')
"""
    started = time.monotonic()
    result = subprocess.run(
        [sys.executable, "-c", code],
        env=os.environ.copy(),
        text=True,
        capture_output=True,
        timeout=6,
    )
    assert result.returncode == 5 and time.monotonic() - started < 6
    assert "DEADLINE EXCEEDED" in result.stdout


def test_success_cancels_watchdog(fake_db, monkeypatch):
    hard_exit = Mock()
    monkeypatch.setattr(command_module, "_hard_exit", hard_exit)
    assert strict("--max-wait-seconds", "1")[0] == 0
    time.sleep(1.1)
    hard_exit.assert_not_called()


def _run_start(tmp_path, gate_code, **flags):
    bindir = tmp_path / "bin"
    bindir.mkdir()
    log = tmp_path / "calls"
    python = bindir / "python"
    python.write_text(
        '#!/bin/bash\necho "python $*" >> "$CALL_LOG"\nif [[ "$*" == *check_unapplied_migrations* ]]; then exit "$GATE_CODE"; fi\nexit 0\n'
    )
    gunicorn = bindir / "gunicorn"
    gunicorn.write_text('#!/bin/bash\necho gunicorn >> "$CALL_LOG"\nexit 0\n')
    python.chmod(0o755)
    gunicorn.chmod(0o755)
    env = {
        **os.environ,
        "PATH": f"{bindir}:{os.environ['PATH']}",
        "CALL_LOG": str(log),
        "GATE_CODE": str(gate_code),
        **flags,
    }
    for name in (
        "RUN_MIGRATIONS_ON_START",
        "RUN_STARTUP_CHECK",
        "RUN_VISIT_STYLE_AUDIT_ON_START",
        "RUN_VISIT_STYLE_SYNC_ON_START",
        "RUN_VISIT_STYLE_ROLLBACK_ON_START",
        "RUN_SHRINE_REFLECTION_REPAIR",
        "RUN_FAVORITE_REPAIR_ON_START",
        "RUN_FEATUREUSAGE_REPAIR_ON_START",
        "RUN_BOOTSTRAP_ON_START",
    ):
        if name not in flags:
            env.pop(name, None)
    start = Path(__file__).resolve().parents[2] / "start.sh"
    result = subprocess.run(
        ["bash", str(start)], env=env, text=True, capture_output=True, timeout=20
    )
    return result, log.read_text().splitlines()


def test_start_sh_success_runs_gate_once_before_gunicorn(tmp_path):
    result, calls = _run_start(tmp_path, 0)
    gate = "python manage.py check_unapplied_migrations --strict --max-wait-seconds 60"
    assert result.returncode == 0 and calls.count(gate) == 1
    assert calls.index(gate) < calls.index("gunicorn")
    assert not any("manage.py migrate " in call for call in calls)


@pytest.mark.parametrize("code", [2, 3, 4, 5])
def test_start_sh_blocks_failures(tmp_path, code):
    result, calls = _run_start(
        tmp_path,
        code,
        ALLOW_UNAPPLIED_MIGRATIONS_ON_START="1",
        SKIP_MIGRATION_CHECK="1",
    )
    assert result.returncode != 0 and "gunicorn" not in calls
    assert f"STARTUP BLOCKED exit={code}" in result.stdout
    assert (
        "ALLOW_UNAPPLIED"
        not in (Path(__file__).resolve().parents[2] / "start.sh").read_text()
    )


def test_start_sh_migrate_flag_cannot_bypass_gate(tmp_path):
    result, calls = _run_start(tmp_path, 2, RUN_MIGRATIONS_ON_START="1")
    assert result.returncode != 0 and "gunicorn" not in calls
    assert calls.index("python manage.py migrate --noinput") < calls.index(
        "python manage.py check_unapplied_migrations --strict --max-wait-seconds 60"
    )


@pytest.mark.django_db(transaction=True)
def test_strict_executes_real_postgresql_timeout_and_plan():
    code, output = strict()
    assert code == 0
    assert "OK all migrations applied" in output


def test_completion_after_deadline_cannot_report_success(fake_db, monkeypatch):
    _, executor, _ = fake_db
    clock = [0.0]
    monkeypatch.setattr(command_module.time, "monotonic", lambda: clock[0])

    def late_plan(_targets):
        clock[0] = 2.0
        return []

    executor.migration_plan.side_effect = late_plan
    code, output = strict("--max-wait-seconds", "1")
    assert code == 5
    assert "DEADLINE EXCEEDED" in output and "OK all migrations applied" not in output


def test_watchdog_start_failure_blocks_verification(fake_db, monkeypatch):
    timer = MagicMock()
    timer.start.side_effect = RuntimeError("sensitive")
    monkeypatch.setattr(command_module.threading, "Timer", Mock(return_value=timer))
    code, output = strict()
    assert code == 5
    assert "UNVERIFIABLE error_type=RuntimeError" in output
    assert "sensitive" not in output
    fake_db[0].ensure_connection.assert_not_called()


def test_missing_migration_node_is_unverifiable(fake_db):
    from django.db.migrations.exceptions import NodeNotFoundError

    connection, _, factory = fake_db
    factory.side_effect = NodeNotFoundError("sensitive detail", ("temples", "9999"))
    code, output = strict()
    assert code == 5 and "UNVERIFIABLE error_type=NodeNotFoundError" in output
    assert "sensitive detail" not in output
    assert connection.ensure_connection.call_count == 1


def test_inconsistent_history_message_preserves_safe_details(fake_db):
    _, executor, _ = fake_db
    message = "Migration temples.0002 is applied before its dependency temples.0001 on database 'default'."
    executor.loader.check_consistent_history.side_effect = InconsistentMigrationHistory(
        message
    )
    code, output = strict()
    assert code == 3 and message in output
    executor.loader.check_consistent_history.side_effect = InconsistentMigrationHistory(
        message.replace("default", "private-host")
    )
    code, output = strict()
    assert code == 3 and "private-host" not in output and "[redacted]" in output
