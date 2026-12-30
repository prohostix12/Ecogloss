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


class OrderPhotoTests(TestCase):
    """Each item in an order shows its product's photo: the cut-out if there is one, else the photo itself."""

    def setUp(self):
        import shutil
        import tempfile

        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        from store.models import ProductImage

        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media, True)
        over = override_settings(MEDIA_ROOT=media)
        over.enable()
        self.addCleanup(over.disable)
        cache.clear()
        cat = Category.objects.create(name="Wash")
        png = lambda name: SimpleUploadedFile(name, b"\x89PNG\r\n\x1a\n" + b"0" * 32, content_type="image/png")
        self.cut = Product.objects.create(name="Kit", category=cat, price="100", stock=5)
        ProductImage.objects.create(product=self.cut, image=png("kit.png"), cutout=png("kit-cut.png"))
        self.plain = Product.objects.create(name="Wax", category=cat, price="50", stock=5)
        ProductImage.objects.create(product=self.plain, image=png("wax.png"))
        self.bare = Product.objects.create(name="Mitt", category=cat, price="20", stock=5)

    def test_items_carry_their_photo(self):
        lines = [{"product": p.id, "quantity": 1} for p in (self.cut, self.plain, self.bare)]
        r = self.client.post("/api/orders/", {**SHIP, "lines": lines}, content_type="application/json")
        self.assertEqual(r.status_code, 201, r.content)
        photos = {i["name"]: i["image"] for i in r.json()["items"]}
        self.assertRegex(photos["Kit"], r"^http://testserver/media/products/cutouts/kit-cut.*\.png$")
        self.assertRegex(photos["Wax"], r"^http://testserver/media/products/wax.*\.png$")
        self.assertIsNone(photos["Mitt"])
        # A product deleted after the order: the item stays, without a photo
        self.plain.delete()
        from .serializers import OrderSerializer
        items = OrderSerializer(Order.objects.get()).data["items"]
        self.assertIsNone(next(i for i in items if i["name"] == "Wax")["image"])
