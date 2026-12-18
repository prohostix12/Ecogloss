import hashlib
import hmac
import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from core.models import SiteSettings
from store.models import Category, Product

from . import payments
from .models import Order
from .tests import SHIP

KEYS = {"RAZORPAY_KEY_ID": "rzp_test_x", "RAZORPAY_KEY_SECRET": "key-secret", "RAZORPAY_WEBHOOK_SECRET": "hook-secret"}


def sign(secret, message):
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()


class Base(TestCase):
    def setUp(self):
        cache.clear()
        self.p = Product.objects.create(name="Foam", category=Category.objects.create(name="Wash"), price="499", stock=5)
        # These tests' amounts assume orders of ₹50 or more ship free
        SiteSettings.objects.update_or_create(pk=1, defaults={"free_shipping": True, "free_shipping_over": 50})

    def post(self, path, body, **kw):
        return self.client.post(f"/api/orders/{path}", body, content_type="application/json", **kw)

    def buy(self, qty=2, method="online"):
        return self.post("", {**SHIP, "payment_method": method, "lines": [{"product": self.p.id, "quantity": qty}]})

    def state(self):
        self.p.refresh_from_db()
        return Order.objects.latest("id").status, self.p.stock


@override_settings(**KEYS)
class RazorpayTests(Base):
    def setUp(self):
        super().setUp()
        self.remote = []  # payments Razorpay would report
        self.calls = []
        self.down = False

        def call(method, path, data=None):
            self.calls.append((method, path, data))
            if self.down:
                raise payments.PaymentError("down")
            if path == "orders":
                return {"id": "order_A"}
            if path.endswith("/capture"):
                return {**self.remote[0], "status": "captured"}
            return {"items": self.remote}

        p = patch("orders.payments._call", call)
        p.start()
        self.addCleanup(p.stop)

    def payment(self, **kw):
        return {"id": "pay_1", "order_id": "order_A", "amount": 99800, "currency": "INR", "status": "captured", **kw}

    def hook(self, payment, event="payment.captured", secret="hook-secret"):
        body = json.dumps({"event": event, "payload": {"payment": {"entity": payment}}})
        return self.client.post("/api/orders/razorpay-webhook/", body, content_type="application/json", headers={"X-Razorpay-Signature": sign(secret, body)})

    def test_paying(self):
        r = self.buy().json()
        self.assertEqual(self.state(), ("awaiting", 3))
        self.assertEqual((self.calls[0][2]["amount"], self.calls[0][2]["currency"], r["payment"]["ref"]), (99800, "INR", "order_A"))
        self.assertNotIn("key-secret", json.dumps(r))
        self.remote = [self.payment()]
        good = {"token": r["payment"]["token"], "payment_id": "pay_1", "signature": sign("key-secret", "order_A|pay_1")}
        self.assertEqual(self.post(f"{r['id']}/pay/", {**good, "signature": "0" * 64}).status_code, 400)
        self.assertEqual(self.post(f"{r['id']}/pay/", {**good, "token": "x"}).status_code, 403)
        self.assertEqual(self.state()[0], "awaiting")
        self.assertEqual(self.post(f"{r['id']}/pay/", good).json()["status"], "paid")
        self.hook(self.payment())
        self.assertEqual(self.state(), ("paid", 3))

    def test_signature_alone_is_not_enough(self):
        r = self.buy().json()
        for bad in ({"status": "failed"}, {"status": "created"}, {"amount": 100}, {"currency": "USD"}, {"order_id": "order_B"}):
            self.remote = [self.payment(**bad)]
            self.post(f"{r['id']}/pay/", {"token": r["payment"]["token"], "payment_id": "pay_1", "signature": sign("key-secret", "order_A|pay_1")})
            self.assertEqual(self.state()[0], "awaiting", bad)

    def test_authorised_payment_is_captured(self):
        r = self.buy().json()
        self.remote = [self.payment(status="authorized")]
        self.assertEqual(self.post(f"{r['id']}/pay/", {"token": r["payment"]["token"]}).json()["status"], "paid")
        self.assertIn(("POST", "payments/pay_1/capture", {"amount": 99800, "currency": "INR"}), self.calls)

    def test_token_belongs_to_one_order(self):
        a, b = self.buy(1).json(), self.buy(1).json()
        self.assertEqual(self.post(f"{b['id']}/abandon/", {"token": a["payment"]["token"]}).status_code, 403)

    def test_webhook(self):
        self.buy()
        self.assertEqual(self.hook(self.payment(), secret="wrong").status_code, 403)
        self.hook(self.payment(amount=1))
        self.hook(self.payment(status="failed"), event="payment.failed")
        self.assertEqual(self.client.post("/api/orders/razorpay-webhook/", "{}", content_type="application/json").status_code, 403)
        self.assertEqual(self.state()[0], "awaiting")
        self.assertEqual(self.hook(self.payment()).status_code, 200)
        self.assertEqual(self.state(), ("paid", 3))
        with override_settings(RAZORPAY_WEBHOOK_SECRET=""):
            self.assertEqual(self.hook(self.payment(), secret="").status_code, 403)

    def test_abandon_returns_stock_once(self):
        r = self.buy().json()
        for _ in range(2):
            self.assertEqual(self.post(f"{r['id']}/abandon/", {"token": r["payment"]["token"]}).json()["status"], "cancelled")
        self.assertEqual(self.state(), ("cancelled", 5))

    def test_abandon_notices_a_payment(self):
        r = self.buy().json()
        self.remote = [self.payment()]
        self.assertEqual(self.post(f"{r['id']}/abandon/", {"token": r["payment"]["token"]}).json()["status"], "paid")
        self.assertEqual(self.state(), ("paid", 3))

    def test_stale_orders_release_stock_but_not_while_razorpay_is_down(self):
        self.buy()
        payments.release_stale()
        self.assertEqual(self.state(), ("awaiting", 3))
        Order.objects.update(created_at=timezone.now() - timedelta(minutes=31))
        self.down = True
        payments.release_stale()
        self.assertEqual(self.state(), ("awaiting", 3))
        self.down = False
        payments.release_stale()
        self.assertEqual(self.state(), ("cancelled", 5))

    def test_late_payment_revives_the_order_or_flags_it(self):
        payments.cancel_unpaid(Order.objects.get(pk=self.buy().json()["id"]))
        self.hook(self.payment())
        self.hook(self.payment())
        self.assertEqual(self.state(), ("paid", 3))
        Order.objects.all().delete()
        payments.cancel_unpaid(Order.objects.get(pk=self.buy().json()["id"]))
        Product.objects.update(stock=1)
        self.hook(self.payment())
        self.assertEqual(self.state(), ("cancelled", 1))
        self.assertIsNotNone(Order.objects.get().paid_at)

    def test_gateway_down_at_the_start(self):
        self.down = True
        self.assertEqual(self.buy().status_code, 503)
        self.assertEqual(self.state(), ("cancelled", 5))

    def test_cod_is_unchanged(self):
        r = self.buy(method="cod")
        self.assertNotIn("payment", r.json())
        self.assertEqual((self.state(), self.calls), (("pending", 3), []))
        self.assertEqual(self.buy(method="free").status_code, 400)

    def test_admin(self):
        c = APIClient()
        c.force_authenticate(get_user_model().objects.create_superuser("a", "a@example.com", "x"))
        url = f"/api/admin/orders/{self.buy().json()['id']}/"
        self.assertEqual(float(c.get("/api/admin/stats/").json()["revenue"]), 0)
        self.assertEqual(c.patch(url, {"status": "shipped"}, format="json").status_code, 400)
        self.assertEqual(c.patch(url, {"status": "cancelled"}, format="json").status_code, 200)
        self.assertEqual(self.state(), ("cancelled", 5))
        self.remote = [self.payment()]
        url = f"/api/admin/orders/{self.buy().json()['id']}/"
        self.assertEqual(c.patch(url, {"status": "cancelled"}, format="json").status_code, 400)
        self.assertEqual(self.state(), ("paid", 3))
        self.assertEqual(float(c.get("/api/admin/stats/").json()["revenue"]), 998)


class NoKeysTests(Base):
    @override_settings(DEBUG=True)
    def test_demo_in_development(self):
        self.assertEqual(self.client.get("/api/settings/").json()["online_payment"], "demo")
        r = self.buy().json()
        self.assertEqual(self.post(f"{r['id']}/pay/", {"token": r["payment"]["token"]}).json()["status"], "awaiting")
        with override_settings(DEBUG=False):
            self.assertEqual(self.post(f"{r['id']}/pay/", {"token": r["payment"]["token"], "payment_id": "demo"}).json()["status"], "awaiting")
        self.assertEqual(self.post(f"{r['id']}/pay/", {"token": r["payment"]["token"], "payment_id": "demo"}).json()["status"], "paid")

    @override_settings(DEBUG=False)
    def test_not_offered_in_production(self):
        self.assertIsNone(self.client.get("/api/settings/").json()["online_payment"])
        self.assertEqual(self.buy().status_code, 400)
