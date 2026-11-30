"""Stripe Webhook の契約（国内向けの月額 Premium、780円、自動更新）。2026-11-30 決定。

- customer.subscription.created / updated / deleted と、月額の checkout.session.completed で、
  Stripe から最新の subscription を取り直し、PremiumSubscription と UserProfile に反映する。
- 届く順番に頼らない（古いイベントが後から届いても、取り直した最新の状態を反映する）。
- Premium を使えるのは active（と trialing）だけ。支払いの再試行中（past_due）は使えない。
- 解約の予約（cancel_at_period_end）は期限までは Premium のまま、cancel_at_period_end を返す。
"""

import hashlib
import hmac
import json
import time

import pytest
import stripe
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from users.models import PremiumSubscription, UserProfile

WEBHOOK_URL = "/api/billings/webhook/"
STATUS_URL = "/api/billings/status/"
SECRET = "whsec_test"
NOW = int(time.time())
MONTH = 30 * 24 * 3600


@pytest.fixture
def stripe_billing(settings, monkeypatch):
    monkeypatch.setenv("BILLING_PROVIDER", "stripe")
    settings.BILLING_PROVIDER = "stripe"
    settings.STRIPE_WEBHOOK_SECRET = SECRET
    settings.STRIPE_SECRET_KEY = "sk_test_x"


@pytest.fixture
def stripe_subscriptions(monkeypatch):
    """stripe.Subscription.retrieve を差し替える。latest[id] が「Stripe にある最新の状態」。"""
    latest: dict[str, dict] = {}
    calls: list[str] = []

    def retrieve(subscription_id, *args, **kwargs):
        calls.append(subscription_id)
        return latest[subscription_id]

    monkeypatch.setattr(stripe.Subscription, "retrieve", staticmethod(retrieve))
    return latest, calls


def _user(username="monthly-user"):
    return get_user_model().objects.create_user(username=username, password="pass1234")


def _subscription(user, *, sub_id="sub_1", status="active", start=NOW, end=NOW + MONTH, cancel=False, items=False):
    obj = {
        "id": sub_id,
        "object": "subscription",
        "customer": "cus_monthly",
        "status": status,
        "cancel_at_period_end": cancel,
        "livemode": False,
        "metadata": {"user_id": str(user.pk), "plan": "monthly"},
    }
    if items:
        # Stripe の API の新しい版（2025-03-31 以降）は期間を items に持つ
        obj["items"] = {"data": [{"current_period_start": start, "current_period_end": end}]}
    else:
        obj["current_period_start"] = start
        obj["current_period_end"] = end
    return obj


def _post(event_type: str, obj: dict):
    payload = json.dumps(
        {"id": f"evt_{event_type}", "object": "event", "type": event_type, "data": {"object": obj}},
        separators=(",", ":"),
    ).encode()
    ts = str(int(time.time()))
    digest = hmac.new(SECRET.encode(), ts.encode() + b"." + payload, hashlib.sha256).hexdigest()
    return APIClient().post(
        WEBHOOK_URL, data=payload, content_type="application/json", HTTP_STRIPE_SIGNATURE=f"t={ts},v1={digest}"
    )


def _status_for(user):
    client = APIClient()
    client.force_authenticate(user=user)
    res = client.get(STATUS_URL)
    assert res.status_code == 200
    return res.json()


@pytest.mark.django_db
@pytest.mark.parametrize("items", [False, True])
def test_subscription_created_makes_premium_until_the_period_end(stripe_billing, stripe_subscriptions, items):
    latest, _ = stripe_subscriptions
    user = _user()
    latest["sub_1"] = _subscription(user, items=items)

    res = _post("customer.subscription.created", {"id": "sub_1"})

    assert res.status_code == 200
    row = PremiumSubscription.objects.get(user=user)
    assert row.source == PremiumSubscription.Source.STRIPE
    assert row.external_subscription_id == "sub_1"
    assert row.product_id == "premium.monthly"
    assert row.status == PremiumSubscription.Status.ACTIVE
    assert row.auto_renew_enabled is True
    assert int(row.current_period_end.timestamp()) == NOW + MONTH
    profile = UserProfile.objects.get(user=user)
    assert profile.stripe_customer_id == "cus_monthly"
    assert profile.stripe_subscription_id == "sub_1"
    status = _status_for(user)
    assert status["plan"] == "premium"
    assert status["cancel_at_period_end"] is False


@pytest.mark.django_db
def test_monthly_checkout_completed_applies_the_subscription(stripe_billing, stripe_subscriptions):
    latest, calls = stripe_subscriptions
    user = _user()
    latest["sub_1"] = _subscription(user)

    res = _post(
        "checkout.session.completed",
        {"id": "cs_1", "object": "checkout.session", "mode": "subscription", "subscription": "sub_1"},
    )

    assert res.status_code == 200
    assert calls == ["sub_1"]
    assert _status_for(user)["plan"] == "premium"


@pytest.mark.django_db
def test_events_use_the_latest_state_regardless_of_delivery_order(stripe_billing, stripe_subscriptions):
    latest, _ = stripe_subscriptions
    user = _user()
    # Stripe 側ではもう解約が予約されている。そのあとで古い created のイベントが届いても、最新の状態を反映する。
    latest["sub_1"] = _subscription(user, cancel=True)

    _post("customer.subscription.updated", {"id": "sub_1", "cancel_at_period_end": True})
    _post("customer.subscription.created", {"id": "sub_1", "cancel_at_period_end": False})

    row = PremiumSubscription.objects.get(user=user)
    assert row.auto_renew_enabled is False
    status = _status_for(user)
    assert status["plan"] == "premium"
    assert status["cancel_at_period_end"] is True


@pytest.mark.django_db
def test_renewal_moves_the_period_forward(stripe_billing, stripe_subscriptions):
    latest, _ = stripe_subscriptions
    user = _user()
    latest["sub_1"] = _subscription(user)
    _post("customer.subscription.created", {"id": "sub_1"})

    latest["sub_1"] = _subscription(user, start=NOW + MONTH, end=NOW + 2 * MONTH)
    _post("customer.subscription.updated", {"id": "sub_1"})

    row = PremiumSubscription.objects.get(user=user)
    assert int(row.current_period_end.timestamp()) == NOW + 2 * MONTH


@pytest.mark.django_db
def test_past_due_stops_premium(stripe_billing, stripe_subscriptions):
    latest, _ = stripe_subscriptions
    user = _user()
    latest["sub_1"] = _subscription(user)
    _post("customer.subscription.created", {"id": "sub_1"})

    latest["sub_1"] = _subscription(user, status="past_due", start=NOW + 1, end=NOW + MONTH + 1)
    _post("customer.subscription.updated", {"id": "sub_1"})

    row = PremiumSubscription.objects.get(user=user)
    assert row.status == PremiumSubscription.Status.BILLING_RETRY
    assert _status_for(user)["plan"] == "free"


@pytest.mark.django_db
def test_deleted_subscription_ends_premium_and_clears_the_subscription_id(stripe_billing, stripe_subscriptions):
    latest, _ = stripe_subscriptions
    user = _user()
    latest["sub_1"] = _subscription(user, cancel=True)
    _post("customer.subscription.created", {"id": "sub_1"})

    latest["sub_1"] = _subscription(user, status="canceled", cancel=True)
    _post("customer.subscription.deleted", {"id": "sub_1"})

    row = PremiumSubscription.objects.get(user=user)
    assert row.status == PremiumSubscription.Status.EXPIRED
    profile = UserProfile.objects.get(user=user)
    assert profile.stripe_subscription_id == ""
    assert profile.cancel_at_period_end is False
    assert _status_for(user)["plan"] == "free"


@pytest.mark.django_db
def test_subscription_without_our_metadata_is_ignored(stripe_billing, stripe_subscriptions):
    latest, _ = stripe_subscriptions
    user = _user()
    foreign = _subscription(user)
    foreign["metadata"] = {}
    latest["sub_foreign"] = {**foreign, "id": "sub_foreign"}

    res = _post("customer.subscription.created", {"id": "sub_foreign"})

    assert res.status_code == 200
    assert not PremiumSubscription.objects.exists()


@pytest.mark.django_db
def test_subscription_owned_by_another_user_is_not_reassigned(stripe_billing, stripe_subscriptions):
    latest, _ = stripe_subscriptions
    owner = _user("owner")
    other = _user("other")
    latest["sub_1"] = _subscription(owner)
    _post("customer.subscription.created", {"id": "sub_1"})

    latest["sub_1"] = _subscription(other)
    res = _post("customer.subscription.updated", {"id": "sub_1"})

    assert res.status_code == 200
    assert PremiumSubscription.objects.get(external_subscription_id="sub_1").user_id == owner.pk
    assert _status_for(other)["plan"] == "free"


@pytest.mark.django_db
def test_retrieve_failure_returns_500_so_stripe_retries(stripe_billing, monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("network")

    monkeypatch.setattr(stripe.Subscription, "retrieve", staticmethod(boom))
    user = _user()

    res = _post("customer.subscription.created", {"id": "sub_1"})

    assert res.status_code == 500
    assert not PremiumSubscription.objects.filter(user=user).exists()
