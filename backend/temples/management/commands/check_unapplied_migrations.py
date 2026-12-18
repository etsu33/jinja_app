"""Log migration state, or strictly gate startup without applying migrations.

Without options this preserves the existing best-effort, exit-zero behavior.
Strict mode checks history and the forward plan with bounded retries and a hard
verification deadline; it never performs migrations.
"""

from __future__ import annotations

import os
import re
import sys
import threading
import time

from django.core.management.base import BaseCommand
from django.db import DEFAULT_DB_ALIAS, connections
from django.db.migrations.exceptions import InconsistentMigrationHistory
from django.db.migrations.executor import MigrationExecutor
from django.db.utils import InterfaceError, OperationalError

PREFIX = "[migration-check]"
RUNBOOK = "docs/audit/production-migration-local-execution-runbook.md"


def _hard_exit(code):
    os._exit(code)


def _safe_history_message(exc):
    # Django's normal history error names migrations and the database alias.
    # Only emit its known structural form: arbitrary exception text can carry
    # connection strings or credentials.
    match = re.fullmatch(
        r"Migration ([A-Za-z0-9_.-]+) is applied before its dependency "
        r"([A-Za-z0-9_.-]+) on database '([^']*)'\.",
        str(exc),
    )
    if match:
        alias = "default" if match.group(3) == "default" else "[redacted]"
        return f"Migration {match.group(1)} is applied before its dependency {match.group(2)} on database '{alias}'."
    return "[redacted]"


def find_unapplied_migrations(database: str = DEFAULT_DB_ALIAS) -> list[str]:
    """未適用のマイグレーションの名前（<app>.<name>）を、適用する順に返す。"""
    executor = MigrationExecutor(connections[database])
    targets = executor.loader.graph.leaf_nodes()
    plan = executor.migration_plan(targets)
    return [
        f"{migration.app_label}.{migration.name}"
        for migration, backwards in plan
        if not backwards
    ]


class Command(BaseCommand):
    help = (
        "Check migrations without applying them; --strict blocks unverifiable startup."
    )

    def add_arguments(self, parser):
        parser.add_argument("--strict", action="store_true")
        parser.add_argument("--max-wait-seconds", type=int, default=60)

    def handle(self, *args, **options):
        started = time.monotonic()
        if options["strict"]:
            return self._strict(started, options["max_wait_seconds"])
        try:
            unapplied = find_unapplied_migrations()
        except Exception as exc:  # noqa: BLE001 - 起動を止めないため、どの失敗も警告だけにする
            self.stdout.write(
                f"{PREFIX} CHECK FAILED error_type={type(exc).__name__}; startup continues"
            )
            return

        if not unapplied:
            self.stdout.write(f"{PREFIX} OK all migrations applied")
            return

        self.stdout.write(
            f"{PREFIX} UNAPPLIED MIGRATIONS count={len(unapplied)}. "
            "Run 'python manage.py migrate' in the Render Shell."
        )
        for name in unapplied:
            self.stdout.write(f"{PREFIX} UNAPPLIED {name}")

    def _strict(self, started, max_wait):  # noqa: C901 - one bounded state machine
        if not 1 <= max_wait <= 60:
            self.stdout.write(f"{PREFIX} UNVERIFIABLE error_type=ValueError")
            raise SystemExit(5)

        deadline = started + max_wait
        lock = threading.Lock()
        state = {"finished": False}

        def watchdog():
            with lock:
                if state["finished"]:
                    return
                state["finished"] = True
                try:
                    self.stdout.write(
                        f"{PREFIX} DEADLINE EXCEEDED elapsed={time.monotonic() - started:.3f}s"
                    )
                    self.stdout.flush()
                    self.stderr.flush()
                    sys.stdout.flush()
                    sys.stderr.flush()
                finally:
                    _hard_exit(5)

        try:
            timer = threading.Timer(max(0, deadline - time.monotonic()), watchdog)
            timer.daemon = True
            timer.start()
        except Exception as exc:  # noqa: BLE001 - verification cannot be bounded
            self.stdout.write(f"{PREFIX} UNVERIFIABLE error_type={type(exc).__name__}")
            raise SystemExit(5) from None

        def finish(code, lines):
            with lock:
                if state["finished"]:
                    raise SystemExit(5)
                state["finished"] = True
                timer.cancel()
                if time.monotonic() >= deadline:
                    code = 5
                    lines = [
                        f"DEADLINE EXCEEDED elapsed={time.monotonic() - started:.3f}s"
                    ]
                for line in lines:
                    self.stdout.write(f"{PREFIX} {line}")
            if code:
                raise SystemExit(code)

        try:
            connection = connections[DEFAULT_DB_ALIAS]
        except Exception as exc:  # noqa: BLE001
            return finish(5, [f"UNVERIFIABLE error_type={type(exc).__name__}"])
        attempt = 0
        try:
            while True:
                attempt += 1
                warnings = []
                try:
                    connection.ensure_connection()
                    remaining = deadline - time.monotonic()
                    if remaining <= 0:
                        return finish(
                            5,
                            [
                                f"DEADLINE EXCEEDED elapsed={time.monotonic() - started:.3f}s"
                            ],
                        )
                    timeout_ms = max(1000, int((remaining - 1) * 1000))
                    with connection.cursor() as cursor:
                        cursor.execute(f"SET statement_timeout = {timeout_ms}")
                    executor = MigrationExecutor(connection)
                    applied = executor.loader.applied_migrations
                    nodes = executor.loader.graph.nodes
                    warnings = [
                        f"WARNING APPLIED_NOT_ON_DISK {app}.{name}"
                        for app, name in sorted(set(applied) - set(nodes))
                    ]
                    executor.loader.check_consistent_history(connection)
                    plan = executor.migration_plan(executor.loader.graph.leaf_nodes())
                    if any(backwards for _, backwards in plan):
                        return finish(
                            5,
                            warnings
                            + ["UNVERIFIABLE error_type=BackwardMigrationPlan"],
                        )
                    names = [
                        f"{migration.app_label}.{migration.name}"
                        for migration, _ in plan
                    ]
                    if names:
                        return finish(
                            2,
                            warnings
                            + [
                                f"UNAPPLIED MIGRATIONS count={len(names)}. See {RUNBOOK}"
                            ]
                            + [f"UNAPPLIED {name}" for name in names],
                        )
                    return finish(0, warnings + ["OK all migrations applied"])
                except InconsistentMigrationHistory as exc:
                    return finish(
                        3,
                        warnings
                        + [f"INCONSISTENT HISTORY {_safe_history_message(exc)}"],
                    )
                except (OperationalError, InterfaceError) as exc:
                    try:
                        connection.close()
                    except Exception as close_exc:  # noqa: BLE001
                        return finish(
                            5, [f"UNVERIFIABLE error_type={type(close_exc).__name__}"]
                        )
                    remaining = deadline - time.monotonic()
                    wait = min(2 ** min(attempt, 4), 15, max(0, remaining - 5))
                    if remaining <= 5 or wait <= 0:
                        self.stdout.write(
                            f"{PREFIX} RETRY attempt={attempt} error_type={type(exc).__name__} wait=0"
                        )
                        return finish(
                            4,
                            [
                                f"DB UNAVAILABLE elapsed={time.monotonic() - started:.3f}s"
                            ],
                        )
                    self.stdout.write(
                        f"{PREFIX} RETRY attempt={attempt} error_type={type(exc).__name__} wait={wait:g}"
                    )
                    time.sleep(wait)
                    if deadline - time.monotonic() < 5:
                        return finish(
                            4,
                            [
                                f"DB UNAVAILABLE elapsed={time.monotonic() - started:.3f}s"
                            ],
                        )
                except Exception as exc:  # noqa: BLE001 - fail closed for all unexpected errors
                    return finish(5, [f"UNVERIFIABLE error_type={type(exc).__name__}"])
        except Exception as exc:  # noqa: BLE001 - includes failures during retry handling
            return finish(5, [f"UNVERIFIABLE error_type={type(exc).__name__}"])
        finally:
            timer.cancel()
