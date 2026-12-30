import hashlib
import runpy
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier, Lock
from types import SimpleNamespace

import environ
import pytest
from django.core.cache import cache
from django.urls import resolve
from rest_framework.test import APIClient
from rest_framework_simplejwt.views import TokenObtainPairView
from shrine_project.throttling import sign_client_identity
from users.api.auth import AuthTokenObtainPairView
from users.throttles import LoginSourceThrottle, LoginThrottle, SequentialLoginThrottle


@pytest.mark.parametrize("override,disabled,expected", [
    (None, "0", "5/min"),
    ("9/min", "0", "9/min"),
    ("9/min", "1", "1000/min"),
])
def test_settings_rate_and_disable_override(monkeypatch, override, disabled, expected):
    # Isolate the probe from local dotenv values; no DB connection is made.
    monkeypatch.setattr(environ.Env, "read_env", lambda *args, **kwargs: None)
    monkeypatch.delenv("THROTTLE_AUTH_LOGIN", raising=False)
    monkeypatch.delenv("THROTTLE_AUTH_LOGIN_SOURCE", raising=False)
    monkeypatch.setenv("DISABLE_THROTTLE", disabled)
    monkeypatch.setenv("USE_SQLITE", "0")
    if override is not None:
        monkeypatch.setenv("THROTTLE_AUTH_LOGIN", override)
    path = Path(__file__).resolve().parents[2] / "shrine_project" / "settings.py"
    config = runpy.run_path(str(path))
    assert config["REST_FRAMEWORK"]["DEFAULT_THROTTLE_RATES"]["auth_login"] == expected


@pytest.fixture(autouse=True)
def throttle_clock(monkeypatch):
    cache.clear()
    clock = [1000.0]
    monkeypatch.setattr(LoginThrottle, "THROTTLE_RATES", {"auth_login": "5/min"})
    monkeypatch.setattr(LoginThrottle, "timer", lambda self: clock[0])
    monkeypatch.setattr(LoginSourceThrottle, "THROTTLE_RATES", {"auth_login_source": "30/min"})
    monkeypatch.setattr(LoginSourceThrottle, "timer", lambda self: clock[0])
    yield clock
    cache.clear()


def login(username="user-a", password="wrong"):
    return APIClient().post(
        "/api/auth/jwt/create/", {"username": username, "password": password}, format="json"
    )


@pytest.mark.django_db
def test_failures_limit_identity_isolation_and_expiry(throttle_clock):
    for _ in range(5):
        assert login().status_code == 401
    response = login()
    assert response.status_code == 429
    assert response["Retry-After"] == "60"
    assert set(response.data) == {"detail"}
    assert "user-a" not in str(response.data)
    assert login("user-b").status_code == 401
    throttle_clock[0] += 60
    assert login().status_code == 401


@pytest.mark.django_db
def test_case_and_whitespace_cannot_bypass_limit():
    for username in ["Morietsu", "morietsu", "MORIETSU", " Morietsu ", "morietsu"]:
        assert login(username).status_code == 401
    assert login("MORIETSU").status_code == 429


@pytest.mark.django_db
def test_success_counts_without_reset_and_preserves_credentials(django_user_model):
    django_user_model.objects.create_user(username="MixedCase", password="correct")
    for _ in range(4):
        assert login("MixedCase").status_code == 401
    response = login("MixedCase", "correct")
    assert response.status_code == 200
    assert set(response.data) == {"access", "refresh"}
    assert all(response.data.values())
    response = login("MixedCase", "correct")
    assert response.status_code == 429
    assert set(response.data) == {"detail"}


@pytest.mark.parametrize("username", [" Morietsu ", "MORIETSU", "morietsu", 123])
def test_cache_key_hashes_only_normalized_identity(username):
    request = SimpleNamespace(data={"username": username, "password": "secret"})
    original = request.data.copy()
    key = LoginThrottle().get_cache_key(request, None)
    digest = hashlib.sha256(str(username).strip().lower().encode()).hexdigest()
    assert key == f"throttle_auth_login_{digest}"
    assert str(username) not in key
    assert request.data == original


def test_only_create_uses_login_throttle():
    assert resolve("/api/auth/jwt/create/").func.view_class is AuthTokenObtainPairView
    assert AuthTokenObtainPairView.throttle_classes == [SequentialLoginThrottle]
    assert AuthTokenObtainPairView.serializer_class == TokenObtainPairView.serializer_class
    for action in ["refresh", "verify"]:
        view = resolve(f"/api/auth/jwt/{action}/").func.view_class
        assert LoginThrottle not in view.throttle_classes
        assert SequentialLoginThrottle not in view.throttle_classes


@pytest.mark.parametrize("override,disabled,expected", [
    (None, "0", "30/min"), ("42/min", "0", "42/min"), ("42/min", "1", "1000/min"),
])
def test_source_rate_configuration(monkeypatch, override, disabled, expected):
    monkeypatch.setattr(environ.Env, "read_env", lambda *args, **kwargs: None)
    monkeypatch.delenv("THROTTLE_AUTH_LOGIN_SOURCE", raising=False)
    monkeypatch.setenv("DISABLE_THROTTLE", disabled)
    monkeypatch.setenv("USE_SQLITE", "0")
    if override is not None:
        monkeypatch.setenv("THROTTLE_AUTH_LOGIN_SOURCE", override)
    path = Path(__file__).resolve().parents[2] / "shrine_project" / "settings.py"
    config = runpy.run_path(str(path))
    assert config["REST_FRAMEWORK"]["DEFAULT_THROTTLE_RATES"]["auth_login_source"] == expected


@pytest.mark.django_db
def test_source_boundary_rejects_without_touching_account_and_expires(throttle_clock, monkeypatch):
    for i in range(30):
        assert login(f"person-{i}").status_code == 401
    original = LoginThrottle.allow_request
    def unexpected(*args, **kwargs):
        raise AssertionError("source rejection must not evaluate account throttle")
    monkeypatch.setattr(LoginThrottle, "allow_request", unexpected)
    response = login("victim")
    assert response.status_code == 429
    assert response["Retry-After"] == "60"
    monkeypatch.setattr(LoginThrottle, "allow_request", original)
    throttle_clock[0] += 60
    assert login("victim").status_code == 401


@pytest.mark.django_db
def test_account_rejection_consumes_source_allowance():
    for _ in range(5):
        assert login("same-user").status_code == 401
    assert login("same-user").status_code == 429
    for i in range(24):
        assert login(f"other-{i}").status_code == 401
    assert login("fresh").status_code == 429


@pytest.mark.django_db
def test_account_limit_is_shared_across_source_addresses():
    for i in range(5):
        response = APIClient(REMOTE_ADDR=f"192.0.2.{i + 1}").post(
            "/api/auth/jwt/create/", {"username": "same-user", "password": "wrong"}, format="json"
        )
        assert response.status_code == 401
    assert APIClient(REMOTE_ADDR="192.0.2.20").post(
        "/api/auth/jwt/create/", {"username": "same-user", "password": "wrong"}, format="json"
    ).status_code == 429


def test_source_key_contains_no_plaintext_identifiers():
    request = SimpleNamespace(META={"REMOTE_ADDR": "192.0.2.123"}, method="POST", path="/api/auth/jwt/create/")
    key = LoginSourceThrottle().get_cache_key(request, None)
    assert key == "throttle_auth_login_source_" + hashlib.sha256(b"remote:192.0.2.123").hexdigest()
    assert "192.0.2.123" not in key


@pytest.mark.parametrize("meta,expected", [
    ({"REMOTE_ADDR": "192.0.2.5", "HTTP_X_FORWARDED_FOR": "198.51.100.1"}, "remote:192.0.2.5"),
    ({"REMOTE_ADDR": "bad", "HTTP_X_KM_CLIENT_IP": "198.51.100.1"}, "remote:unknown"),
    ({}, "remote:unknown"),
])
def test_untrusted_and_missing_identity_share_safe_fallback(settings, meta, expected):
    settings.THROTTLE_TRUSTED_EDGE = ""
    settings.THROTTLE_CLIENT_IDENTITY_SECRET = ""
    request = SimpleNamespace(META=meta, method="POST", path="/api/auth/jwt/create/")
    key = LoginSourceThrottle().get_cache_key(request, None)
    assert key.endswith(hashlib.sha256(expected.encode()).hexdigest())


def test_source_throttle_reuses_valid_bff_and_edge_identity(settings, monkeypatch):
    settings.THROTTLE_CLIENT_IDENTITY_SECRET = "s" * 48
    settings.THROTTLE_TRUSTED_EDGE = "render-cloudflare"
    monkeypatch.setattr("shrine_project.throttling.time.time", lambda: 1000.0)
    path = "/api/auth/jwt/create/"
    signature = sign_client_identity(b"s" * 48, "1000", "POST", path, "198.51.100.1")
    meta = {"REMOTE_ADDR": "192.0.2.1", "HTTP_CF_CONNECTING_IP": "192.0.2.2",
            "HTTP_X_KM_CLIENT_IP": "198.51.100.1", "HTTP_X_KM_CLIENT_TS": "1000",
            "HTTP_X_KM_CLIENT_SIG": signature}
    def source_key(headers):
        request = SimpleNamespace(META=headers, method="POST", path=path)
        return LoginSourceThrottle().get_cache_key(request, None)
    def expected(identity):
        return "throttle_auth_login_source_" + hashlib.sha256(identity.encode()).hexdigest()
    assert source_key(meta) == expected("bff:198.51.100.1")
    assert source_key({**meta, "HTTP_X_KM_CLIENT_TS": "1"}) == expected("edge:192.0.2.2")
    assert source_key({**meta, "HTTP_X_KM_CLIENT_SIG": "0" * 64}) == expected("edge:192.0.2.2")


def test_shared_network_and_unknown_use_shared_source_buckets(settings):
    settings.THROTTLE_TRUSTED_EDGE = ""
    settings.THROTTLE_CLIENT_IDENTITY_SECRET = ""
    def key(meta):
        request = SimpleNamespace(META=meta, method="POST", path="/api/auth/jwt/create/")
        return LoginSourceThrottle().get_cache_key(request, None)
    assert key({"REMOTE_ADDR": "192.0.2.5"}) == key({"REMOTE_ADDR": "192.0.2.5"})
    assert key({}) == key({"REMOTE_ADDR": "invalid"})
    assert key({"REMOTE_ADDR": "192.0.2.5"}) != key({"REMOTE_ADDR": "192.0.2.6"})


@pytest.mark.django_db
def test_refresh_and_verify_keep_existing_jwt_contract(django_user_model):
    django_user_model.objects.create_user(username="jwt-user", password="correct")
    tokens = login("jwt-user", "correct").data
    client = APIClient()
    verify = client.post("/api/auth/jwt/verify/", {"token": tokens["access"]}, format="json")
    refresh = client.post("/api/auth/jwt/refresh/", {"refresh": tokens["refresh"]}, format="json")
    assert verify.status_code == 200
    assert refresh.status_code == 200
    assert refresh.data["access"]


def test_source_counter_is_not_atomic_under_concurrent_requests(monkeypatch):
    """Expose the existing SimpleRateThrottle read/modify/write limitation."""
    barrier, lock = Barrier(2), Lock()
    class InterleavedCache:
        history = []

        def get(self, key, default):
            with lock:
                snapshot = list(self.history)
            barrier.wait(timeout=5)
            return snapshot

        def set(self, key, value, timeout):
            with lock:
                self.history = list(value)

    fake = InterleavedCache()
    monkeypatch.setattr(LoginSourceThrottle, "cache", fake)
    monkeypatch.setattr(LoginSourceThrottle, "THROTTLE_RATES", {"auth_login_source": "1/min"})

    def attempt():
        request = SimpleNamespace(META={"REMOTE_ADDR": "192.0.2.10"}, method="POST", path="/api/auth/jwt/create/")
        return LoginSourceThrottle().allow_request(request, None)

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(lambda _: attempt(), range(2)))
    assert outcomes == [True, True]
    assert len(fake.history) == 1
