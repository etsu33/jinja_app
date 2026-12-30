import hashlib

from rest_framework.throttling import BaseThrottle, SimpleRateThrottle
from shrine_project.throttling import resolve_client_ident


class LoginThrottle(SimpleRateThrottle):
    """Count login attempts, without changing credentials or storing usernames."""

    scope = "auth_login"

    def get_cache_key(self, request, view):
        username = str(request.data.get("username", "")).strip().lower()
        identity = hashlib.sha256(username.encode("utf-8")).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": identity}


class LoginSourceThrottle(SimpleRateThrottle):
    """Limit login attempts by the existing trusted client identity."""

    scope = "auth_login_source"

    def get_cache_key(self, request, view):
        identity = resolve_client_ident(request)
        digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": digest}


class SequentialLoginThrottle(BaseThrottle):
    """Reject a limited source before touching the account's allowance."""

    def allow_request(self, request, view):
        self.rejected = None
        for throttle_class in (LoginSourceThrottle, LoginThrottle):
            throttle = throttle_class()
            if not throttle.allow_request(request, view):
                self.rejected = throttle
                return False
        return True

    def wait(self):
        return self.rejected.wait() if self.rejected is not None else None
