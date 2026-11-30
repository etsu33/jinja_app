from __future__ import annotations

import logging
from datetime import datetime
from datetime import timezone as dt_timezone
from typing import Any, Optional

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from users.models import PremiumPassPurchase, PremiumSubscription, UserProfile
from users.services.billing import BillingOwnershipConflict
from users.services.premium_pass import (
    get_pass_definition,
    grant_premium_pass,
    revoke_premium_pass_for_refund,
)
from users.services.premium_subscription import SubscriptionUpdate, apply_subscription_update

log = logging.getLogger(__name__)
User = get_user_model()


class StripeWebhookError(RuntimeError):
    pass


class StripeWebhookNotConfigured(StripeWebhookError):
    pass


class StripeWebhookInvalidSignature(StripeWebhookError):
    pass


# 国内向けの月額 Premium（780円、自動更新）。2026-11-30 決定。
# PremiumSubscription.product_id に入れる、Stripe の Price に依らない固定の名前。
STRIPE_MONTHLY_PRODUCT_ID = "premium.monthly"

SUBSCRIPTION_EVENT_TYPES = frozenset(
    {
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
    }
)

# Stripe の subscription.status → PremiumSubscription.Status。
# Premium を使えるのは ACTIVE（と GRACE）だけ。支払いの再試行中（past_due）は使えない。
_STRIPE_STATUS_MAP = {
    "active": PremiumSubscription.Status.ACTIVE,
    "trialing": PremiumSubscription.Status.ACTIVE,
    "past_due": PremiumSubscription.Status.BILLING_RETRY,
    "unpaid": PremiumSubscription.Status.EXPIRED,
    "incomplete": PremiumSubscription.Status.EXPIRED,
    "incomplete_expired": PremiumSubscription.Status.EXPIRED,
    "paused": PremiumSubscription.Status.EXPIRED,
    "canceled": PremiumSubscription.Status.EXPIRED,
}


def _stripe_object_to_plain(value: Any) -> Any:
    """Convert StripeObject-like values into plain Python containers.

    Stripe SDK versions may return nested StripeObject instances even when the
    top-level event behaves like a dict. The webhook handlers expect plain dicts,
    so normalize recursively before reading data.object / metadata.
    """
    if isinstance(value, dict):
        return {str(k): _stripe_object_to_plain(v) for k, v in value.items()}

    if isinstance(value, list):
        return [_stripe_object_to_plain(v) for v in value]

    if hasattr(value, "to_dict_recursive"):
        try:
            return _stripe_object_to_plain(value.to_dict_recursive())
        except Exception:
            pass

    if hasattr(value, "to_dict"):
        try:
            return _stripe_object_to_plain(value.to_dict())
        except Exception:
            pass

    return value


def construct_stripe_event(*, payload: bytes, sig_header: str) -> dict[str, Any]:
    """
    Verify Stripe webhook signature and return a plain event dict.
    """
    try:
        import stripe  # type: ignore
    except Exception as exc:  # pragma: no cover - depends on optional deployment package
        raise StripeWebhookNotConfigured("stripe sdk is not installed") from exc

    webhook_secret = (getattr(settings, "STRIPE_WEBHOOK_SECRET", "") or "").strip()
    if not webhook_secret:
        raise StripeWebhookNotConfigured("STRIPE_WEBHOOK_SECRET is missing")

    try:
        event = stripe.Webhook.construct_event(
            payload=payload,
            sig_header=sig_header,
            secret=webhook_secret,
        )
    except stripe.error.SignatureVerificationError as exc:
        raise StripeWebhookInvalidSignature("invalid stripe signature") from exc
    except ValueError as exc:
        raise StripeWebhookInvalidSignature("invalid stripe payload") from exc

    plain_event = _stripe_object_to_plain(event)
    if isinstance(plain_event, dict):
        return plain_event

    return {"type": getattr(event, "type", None), "data": {}}


def _get_event_type(event: dict[str, Any]) -> str:
    event_dict = _stripe_object_to_plain(event)
    if not isinstance(event_dict, dict):
        return ""
    t = event_dict.get("type")
    return t if isinstance(t, str) else ""


def _get_object(event: dict[str, Any]) -> dict[str, Any]:
    event_dict = _stripe_object_to_plain(event)
    if not isinstance(event_dict, dict):
        return {}

    data = _stripe_object_to_plain(event_dict.get("data") or {})
    if not isinstance(data, dict):
        return {}

    obj = _stripe_object_to_plain(data.get("object") or {})
    return obj if isinstance(obj, dict) else {}


def _extract_user_id_from_checkout_session(obj: dict[str, Any]) -> Optional[int]:
    # 1) metadata.user_id
    md = obj.get("metadata")
    if isinstance(md, dict):
        v = md.get("user_id")
        try:
            if isinstance(v, str) and v.strip():
                return int(v.strip())
        except Exception:
            pass

    # 2) client_reference_id
    v = obj.get("client_reference_id")
    try:
        if isinstance(v, str) and v.strip():
            return int(v.strip())
    except Exception:
        pass

    return None



def _as_int(value: Any) -> Optional[int]:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().isdigit():
        return int(value.strip())
    return None


def _as_str(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


@transaction.atomic
def apply_stripe_event(*, event: dict[str, Any]) -> None:
    """
    Stripe event(dict) を受けて、買い切りの旅行パスの購入・返金を反映する。

    - checkout.session.completed（mode=payment、payment_status=paid）: 期限を延ばす。
    - charge.refunded（全額返金）: そのパスの日数を期限から引く。一部返金は何もしない（Stripe 側の記録だけ）。
    - 国内向けの月額（mode=subscription、customer.subscription.*）: 契約の状態を PremiumSubscription に反映する。
      イベントの届く順番に頼らないよう、Stripe から最新の subscription を取り直して反映する。
    """
    etype = _get_event_type(event)
    obj = _get_object(event)
    if not etype or not obj:
        return

    if etype == "checkout.session.completed":
        if _as_str(obj.get("mode")) == "subscription":
            _apply_subscription_checkout_completed(obj)
        else:
            _apply_checkout_session_completed(obj)
        return

    if etype in SUBSCRIPTION_EVENT_TYPES:
        _apply_subscription_event(obj)
        return

    if etype == "charge.refunded":
        _apply_charge_refunded(obj)
        return

    return


def _apply_checkout_session_completed(obj: dict[str, Any]) -> None:
    """
    checkout.session.completed（買い切りの旅行パス）:
    - mode が payment で、payment_status が paid のときだけ期限を延ばす（Stripe の推奨どおり）。
      支払い方法はカードだけに絞っているので、遅れて確定する支払いは扱わない。
    - 客（customer）の ID を profile に保存する（退会のときに Stripe の客を消すため）。
    - パスの日数はサーバー側の表（metadata.pass_type）から決める。
    """
    if _as_str(obj.get("mode")) != "payment":
        return

    session_id = _as_str(obj.get("id"))
    user_id = _extract_user_id_from_checkout_session(obj)
    payment_status = _as_str(obj.get("payment_status"))

    if payment_status != "paid":
        log.warning(
            "[stripe] checkout session not paid session=%s status=%s",
            session_id,
            payment_status or None,
        )
        return

    if not session_id or user_id is None:
        log.warning("[stripe] checkout session missing id or user session=%s", session_id or None)
        return

    user = User.objects.filter(id=user_id).first()
    if user is None:
        log.warning("[stripe] checkout session user not found session=%s", session_id)
        return

    metadata = obj.get("metadata") if isinstance(obj.get("metadata"), dict) else {}
    definition = get_pass_definition(metadata.get("pass_type"))
    if definition is None:
        log.error("[stripe] checkout session has unknown pass_type session=%s", session_id)
        return

    customer_id = _as_str(obj.get("customer"))
    if customer_id:
        profile, _ = UserProfile.objects.select_for_update().get_or_create(user=user)
        # 事故防止: 既に埋まってるなら上書きしない
        if not (profile.stripe_customer_id or "").strip():
            profile.stripe_customer_id = customer_id
            profile.save(update_fields=["stripe_customer_id", "updated_at"])

    grant_premium_pass(
        user=user,
        days=definition.days,
        source=PremiumPassPurchase.SOURCE_STRIPE,
        external_id=session_id,
        pass_type=definition.pass_type,
        amount=_as_int(obj.get("amount_total")),
        currency=_as_str(obj.get("currency")),
        payment_intent_id=_as_str(obj.get("payment_intent")),
    )


def _apply_charge_refunded(obj: dict[str, Any]) -> None:
    """
    charge.refunded:
    - 全額返金（refunded=true、または amount_refunded >= amount）のときだけ、パスの日数を期限から引く。
    - 一部返金は期限を変えない（Stripe 側に記録が残る）。
    """
    payment_intent_id = _as_str(obj.get("payment_intent"))
    if not payment_intent_id:
        return

    amount = _as_int(obj.get("amount"))
    amount_refunded = _as_int(obj.get("amount_refunded"))
    fully_refunded = obj.get("refunded") is True or (
        amount is not None and amount_refunded is not None and amount > 0 and amount_refunded >= amount
    )
    if not fully_refunded:
        log.info("[stripe] partial refund recorded only payment_intent=%s", payment_intent_id)
        return

    revoke_premium_pass_for_refund(
        source=PremiumPassPurchase.SOURCE_STRIPE,
        payment_intent_id=payment_intent_id,
    )



# ---------------------------------------------------------------------------
# 国内向けの月額 Premium（mode=subscription）
# ---------------------------------------------------------------------------


def _retrieve_subscription(subscription_id: str) -> dict[str, Any]:
    """Stripe から最新の subscription を取る。取れないときは例外（Webhook は 500 を返し、Stripe が再送する）。"""
    import stripe  # type: ignore

    secret_key = (getattr(settings, "STRIPE_SECRET_KEY", "") or "").strip()
    if not secret_key:
        raise StripeWebhookNotConfigured("STRIPE_SECRET_KEY is missing")
    stripe.api_key = secret_key
    latest = _stripe_object_to_plain(stripe.Subscription.retrieve(subscription_id))
    if not isinstance(latest, dict) or _as_str(latest.get("id")) != subscription_id:
        raise StripeWebhookError("stripe subscription response is invalid")
    return latest


def _timestamp(value: Any) -> Optional[datetime]:
    seconds = _as_int(value)
    return datetime.fromtimestamp(seconds, tz=dt_timezone.utc) if seconds is not None else None


def _subscription_period(subscription: dict[str, Any]) -> tuple[Optional[datetime], Optional[datetime]]:
    """契約期間の始まりと終わり。

    Stripe の API の新しい版（2025-03-31 以降）は期間を items.data[] に持ち、古い版は subscription の直下に持つ。
    両方を読む。
    """
    start = _timestamp(subscription.get("current_period_start"))
    end = _timestamp(subscription.get("current_period_end"))
    if start is not None and end is not None:
        return start, end
    items = subscription.get("items")
    data = items.get("data") if isinstance(items, dict) else None
    if isinstance(data, list):
        for item in data:
            if not isinstance(item, dict):
                continue
            start = _timestamp(item.get("current_period_start"))
            end = _timestamp(item.get("current_period_end"))
            if start is not None and end is not None:
                return start, end
    return None, None


def _user_from_subscription(subscription: dict[str, Any]):
    metadata = subscription.get("metadata")
    user_id = _as_int(metadata.get("user_id")) if isinstance(metadata, dict) else None
    if user_id is None:
        return None
    return User.objects.filter(id=user_id).first()


def _sync_stripe_subscription(subscription_id: str) -> None:
    """Stripe の最新の subscription を PremiumSubscription と UserProfile に反映する。"""
    subscription = _retrieve_subscription(subscription_id)

    user = _user_from_subscription(subscription)
    if user is None:
        # 自分のチェックアウトで作った契約ではない（metadata.user_id が無い・ユーザーがいない）。
        log.warning("[stripe] subscription has no known user subscription=%s", subscription_id)
        return

    period_start, period_end = _subscription_period(subscription)
    if period_start is None or period_end is None:
        log.error("[stripe] subscription has no current period subscription=%s", subscription_id)
        return

    stripe_status = _as_str(subscription.get("status"))
    status = _STRIPE_STATUS_MAP.get(stripe_status)
    if status is None:
        log.error("[stripe] subscription has unknown status subscription=%s status=%s", subscription_id, stripe_status)
        return

    cancel_at_period_end = subscription.get("cancel_at_period_end") is True
    update = SubscriptionUpdate(
        source=PremiumSubscription.Source.STRIPE,
        identity=subscription_id,
        product_id=STRIPE_MONTHLY_PRODUCT_ID,
        environment="live" if subscription.get("livemode") is True else "test",
        status=status,
        period_start=period_start,
        period_end=period_end,
        # 最新の状態を取り直しているので、反映した時刻を順番の目安にする。
        event_at=timezone.now(),
        auto_renew_enabled=status == PremiumSubscription.Status.ACTIVE and not cancel_at_period_end,
    )
    try:
        apply_subscription_update(update, user=user, authoritative=True)
    except BillingOwnershipConflict:
        # 同じ契約が別のユーザーに結び付いている。勝手に付け替えず、記録だけ残す（再送しても結果は同じ）。
        log.error("[stripe] subscription ownership conflict subscription=%s", subscription_id)
        return

    profile, _ = UserProfile.objects.select_for_update().get_or_create(user=user)
    fields: list[str] = []
    customer_id = _as_str(subscription.get("customer"))
    if customer_id and not (profile.stripe_customer_id or "").strip():
        profile.stripe_customer_id = customer_id
        fields.append("stripe_customer_id")
    # 退会のときに Stripe の契約を止めるために使う（account_deletion.py）。
    if status != PremiumSubscription.Status.EXPIRED and profile.stripe_subscription_id != subscription_id:
        profile.stripe_subscription_id = subscription_id
        fields.append("stripe_subscription_id")
    if status == PremiumSubscription.Status.EXPIRED and profile.stripe_subscription_id == subscription_id:
        profile.stripe_subscription_id = ""
        fields.append("stripe_subscription_id")
    shown_cancel = cancel_at_period_end and status != PremiumSubscription.Status.EXPIRED
    if profile.cancel_at_period_end != shown_cancel:
        profile.cancel_at_period_end = shown_cancel
        fields.append("cancel_at_period_end")
    if fields:
        profile.save(update_fields=[*fields, "updated_at"])


def _apply_subscription_checkout_completed(obj: dict[str, Any]) -> None:
    """checkout.session.completed（月額）：作られた契約を取り直して反映する。

    customer.subscription.created より先に届いても、ここで反映できるようにする。
    """
    subscription_id = _as_str(obj.get("subscription"))
    if not subscription_id:
        log.warning("[stripe] subscription checkout has no subscription session=%s", _as_str(obj.get("id")) or None)
        return
    _sync_stripe_subscription(subscription_id)


def _apply_subscription_event(obj: dict[str, Any]) -> None:
    """customer.subscription.created / updated / deleted：最新の状態を取り直して反映する。"""
    subscription_id = _as_str(obj.get("id"))
    if not subscription_id:
        return
    _sync_stripe_subscription(subscription_id)
