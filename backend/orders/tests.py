from django.core.cache import cache
from django.test import TestCase

from store.models import Category, Product

from .models import Order

SHIP = {"email": "a@example.com", "full_name": "Asha Rao", "phone": "98123 45670", "address": "12 MG Road", "city": "Bengaluru", "state": "Karnataka", "postal_code": "560 001"}


class CheckoutTests(TestCase):
    def setUp(self):
        cache.clear()
        cat = Category.objects.create(name="Wash")
        self.p = Product.objects.create(name="Foam", category=cat, price="499", stock=3)
        self.gone = Product.objects.create(name="Old", category=cat, price="99", stock=3, is_active=False)

    def post(self, path, body):
        return self.client.post(f"/api/orders/{path}", body, content_type="application/json")

    def order(self, qty=1, product=None, **extra):
        return self.post("", {**SHIP, "lines": [{"product": product or self.p.id, "quantity": qty}], **extra})

    def test_order(self):
        r = self.order(2)
        self.assertEqual(r.status_code, 201, r.content)
        o = Order.objects.get()
        self.assertEqual((o.phone, o.postal_code, o.state, o.country, str(o.subtotal)), ("+919812345670", "560001", "Karnataka", "India", "998.00"))
        self.p.refresh_from_db()
        self.assertEqual(self.p.stock, 1)

    def test_bad_details(self):
        for field, value in (("phone", ""), ("phone", "12345"), ("postal_code", "012345"), ("postal_code", "5600"), ("postal_code", "111111"), ("postal_code", "999999"), ("postal_code", "110001"), ("state", "Atlantis"), ("address", ""), ("email", "nope")):
            r = self.order(**{field: value})
            self.assertEqual((r.status_code, list(r.json())), (400, [field]), value)
        self.assertEqual(self.order(4).status_code, 400)
        self.assertEqual(self.order(product=self.gone.id).status_code, 400)
        self.assertFalse(Order.objects.exists())

    def test_check_cart(self):
        r = self.post("check-cart/", {"lines": [{"product": self.p.id, "slug": "foam"}, {"product": self.p.id, "slug": "something-else"}, {"product": self.gone.id, "slug": "old"}, {"product": 999, "slug": "x"}]}).json()["lines"]
        self.assertEqual([l["available"] for l in r], [True, False, False, False])
        self.assertEqual((r[0]["stock"], r[0]["item"]["price"]), (3, "499.00"))
