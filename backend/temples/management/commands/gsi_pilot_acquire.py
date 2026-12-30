"""Run the explicitly authorized, isolated GSI pilot preparation command."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any

from django.core.management.base import BaseCommand, CommandError

from temples.gsi_pilot_acquisition import (
    ManifestRejected,
    execute_pilot,
    validate_manifest,
    validate_execution,
)


class Command(BaseCommand):
    help = "Validate the GSI pilot manifest, or execute only an explicitly granted isolated run"
    requires_system_checks: list[str] = []
    requires_migrations_checks = False

    def add_arguments(self, parser) -> None:
        parser.add_argument("--manifest", required=True)
        parser.add_argument("--execute", action="store_true")
        parser.add_argument("--manifest-sha256")
        parser.add_argument("--publication-checked-on")

    def handle(self, *args: Any, **options: Any) -> None:
        raw_path = options["manifest"]
        try:
            raw = Path(raw_path).read_bytes()
            manifest = validate_manifest(raw)
        except (OSError, ManifestRejected) as exc:
            raise CommandError(str(exc)) from exc

        if not options["execute"]:
            self.stdout.write(self.style.SUCCESS(self._summary(manifest)))
            return

        supplied = options.get("manifest_sha256")
        publication_checked_on = options.get("publication_checked_on")
        if not supplied or not publication_checked_on:
            raise CommandError("--execute には --manifest-sha256 と --publication-checked-on が必要です")
        actual = hashlib.sha256(raw).hexdigest()
        if supplied != actual:
            raise CommandError("manifest digest mismatch")
        try:
            output = execute_pilot(manifest, raw_path, publication_checked_on)
        except (ManifestRejected, OSError, RuntimeError) as exc:
            raise CommandError(str(exc)) from exc
        self.stdout.write(str(output))

    @staticmethod
    def _summary(manifest) -> str:
        return (
            f"run_id={manifest.data['run_id']} "
            f"tiles={len(manifest.plan.tiles)} "
            f"plan_sha256={manifest.plan.plan_sha256} "
            f"manifest_sha256={manifest.digest} "
            f"max_initial_requests={manifest.data['limits']['max_initial_requests']} "
            f"max_retries_total={manifest.data['limits']['max_retries_total']} "
            f"max_total_requests={manifest.data['limits']['max_total_requests']} "
            f"max_received_bytes={manifest.data['limits']['max_received_bytes']}"
        )
