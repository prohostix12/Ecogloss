"""Paying online with Razorpay (UPI, cards, net banking, wallets).

An online order is saved as "awaiting" with its stock set aside, and becomes "paid" only when Razorpay itself
confirms the money: through the signed reply to the browser, the webhook, or a lookup. Whichever comes first wins and
the others change nothing. Orders never paid for are cancelled after HOLD and their stock returned.

Without Razorpay keys, development uses a pretend gateway ("demo") and production offers no online payment.
"""
import base64
import hashlib
import hmac
import json
import logging
import secrets
import urllib.error
import urllib.parse
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.core import signing
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from store.models import Product

from .models import Order

log = logging.getLogger(__name__)
HOLD = timedelta(minutes=30)
SALT = "order-payment"


class PaymentError(Exception):
    pass


def gateway():
    if settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET:
        return "razorpay"
    return "demo" if settings.DEBUG else None


def paise(order):
    return int(order.total * 100)


def _call(method, path, data=None):
    key = base64.b64encode(f"{settings.RAZORPAY_KEY_ID}:{settings.RAZORPAY_KEY_SECRET}".encode()).decode()
    req = urllib.request.Request(
        f"https://api.razorpay.com/v1/{path}", method=method, data=json.dumps(data).encode() if data is not None else None,
        headers={"Authorization": f"Basic {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as r:
            return json.load(r)
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        raise PaymentError(f"Razorpay {method} {path}: {e}") from e


# ---------- starting ----------

def start(order):
    """Open a payment for a new order; returns what the browser needs to show it."""
    name = gateway()
    if name == "razorpay":
        ref = _call("POST", "orders", {"amount": paise(order), "currency": "INR", "receipt": f"order-{order.pk}", "payment_capture": 1})["id"]
    elif name == "demo":
        ref = f"demo_{secrets.token_hex(8)}"
    else:
        raise PaymentError("Online payment is not set up.")
    Order.objects.filter(pk=order.pk).update(payment_ref=ref)
    order.payment_ref = ref
    return {
        "gateway": name, "key": settings.RAZORPAY_KEY_ID if name == "razorpay" else "", "ref": ref, "amount": paise(order),
        "token": signing.dumps(order.pk, salt=SALT),  # lets this browser, and nobody else, follow up on the order
    }


def token_ok(order_id, token):
    try:
        return signing.loads(str(token), salt=SALT, max_age=timedelta(days=1)) == order_id
    except signing.BadSignature:
        return False


# ---------- checking with Razorpay ----------

def _signed(secret, message, signature):
    return hmac.compare_digest(hmac.new(secret.encode(), message, hashlib.sha256).hexdigest(), str(signature))


def reply_is_genuine(order, payment_id, signature):
    """The browser's reply is signed by Razorpay with our secret key, so it can't be made up."""
    return bool(payment_id) and _signed(settings.RAZORPAY_KEY_SECRET, f"{order.payment_ref}|{payment_id}".encode(), signature)


def webhook_is_genuine(body, signature):
    return bool(settings.RAZORPAY_WEBHOOK_SECRET) and _signed(settings.RAZORPAY_WEBHOOK_SECRET, body, signature)


def covers(order, payment):
    return payment.get("order_id") == order.payment_ref and payment.get("amount") == paise(order) and payment.get("currency") == "INR"


def _captured(order, payment):
    """Payment id if the full amount has been collected, collecting it first if it was only authorised."""
    if not covers(order, payment):
        return None
    if payment.get("status") == "authorized":
        payment = _call("POST", f"payments/{urllib.parse.quote(payment['id'])}/capture", {"amount": paise(order), "currency": "INR"})
    return payment["id"] if payment.get("status") == "captured" else None


def check(order):
    """Ask Razorpay whether the order has been paid, and record it. Returns the fresh order."""
    if gateway() == "razorpay" and order.payment_ref.startswith("order_") and not order.paid_at:
        for payment in _call("GET", f"orders/{urllib.parse.quote(order.payment_ref)}/payments").get("items", []):
            if payment_id := _captured(order, payment):
                return mark_paid(order, payment_id)
    return Order.objects.get(pk=order.pk)


# ---------- recording ----------

def mark_paid(order, payment_id):
    """Safe to call any number of times, from any route."""
    now = {"payment_id": payment_id, "paid_at": timezone.now()}
    if not Order.objects.filter(pk=order.pk, status=Order.Status.AWAITING).update(status=Order.Status.PAID, **now):
        # Paid after we had given up and returned the stock: take it back if it's still there
        if Order.objects.filter(pk=order.pk, status=Order.Status.CANCELLED, paid_at=None).update(**now):
            try:
                with transaction.atomic():
                    for item in order.items.all():
                        if not Product.objects.filter(pk=item.product_id, stock__gte=item.quantity).update(stock=F("stock") - item.quantity):
                            raise PaymentError("out of stock")
                    Order.objects.filter(pk=order.pk).update(status=Order.Status.PAID)
            except PaymentError:
                log.error("Order %s was paid (%s) after being cancelled and is out of stock: refund it.", order.pk, payment_id)
    return Order.objects.get(pk=order.pk)


@transaction.atomic
def cancel_unpaid(order):
    """Cancel an awaiting order and put its stock back, once."""
    if Order.objects.filter(pk=order.pk, status=Order.Status.AWAITING).update(status=Order.Status.CANCELLED):
        for item in order.items.all():
            Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)


def release(order):
    """Give up on an awaiting order, unless it turns out to have been paid. Returns the fresh order."""
    order = check(order)
    cancel_unpaid(order)
    return Order.objects.get(pk=order.pk)


def release_stale(limit=5):
    for order in Order.objects.filter(status=Order.Status.AWAITING, created_at__lt=timezone.now() - HOLD).order_by("created_at")[:limit]:
        try:
            release(order)
        except PaymentError as e:  # couldn't ask, so leave it for next time
            log.warning("Order %s not released: %s", order.pk, e)
