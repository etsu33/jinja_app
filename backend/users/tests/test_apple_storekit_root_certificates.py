"""リポジトリに同梱した Apple のルート証明書で、StoreKit の検証器を組み立てられることを確かめる。"""

import hashlib
from pathlib import Path

import pytest
from appstoreserverlibrary.models.Environment import Environment
from django.conf import settings
from users.services import apple_storekit
from users.services.apple_storekit import AppleStoreKitUnavailable, _verifier

BUNDLED_ROOT = "certs/apple/AppleRootCA-G3.cer"
# Apple Root CA - G3 の SHA-256 フィンガープリント（2026-11-29 に openssl で確認）
G3_SHA256 = "63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179"


@pytest.fixture(autouse=True)
def _clear_cache():
    _verifier.cache_clear()
    yield
    _verifier.cache_clear()


def test_bundled_root_is_apple_root_ca_g3():
    data = (Path(settings.BASE_DIR) / BUNDLED_ROOT).read_bytes()
    assert hashlib.sha256(data).hexdigest() == G3_SHA256


def test_relative_root_path_resolves_from_base_dir():
    resolved = apple_storekit._resolve_root_path(BUNDLED_ROOT)
    assert resolved == Path(settings.BASE_DIR) / BUNDLED_ROOT
    assert resolved.is_file()


def test_absolute_root_path_is_used_as_is():
    absolute = str(Path(settings.BASE_DIR) / BUNDLED_ROOT)
    assert apple_storekit._resolve_root_path(absolute) == Path(absolute)


@pytest.mark.parametrize(
    "environment, app_id",
    [(Environment.PRODUCTION, "6840589550"), (Environment.SANDBOX, "")],
)
def test_verifier_builds_with_bundled_root(environment, app_id):
    assert _verifier(environment, BUNDLED_ROOT, app_id) is not None


def test_missing_root_file_is_unconfigured():
    with pytest.raises(AppleStoreKitUnavailable):
        _verifier(Environment.SANDBOX, "certs/apple/missing.cer", "")
