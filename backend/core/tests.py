from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import FAQ

User = get_user_model()


class FAQTests(TestCase):
    """The store's FAQs: the starting questions, what visitors see, and what only staff can change."""

    def setUp(self):
        self.client = APIClient()  # the API signs in with tokens, not sessions
        self.staff = User.objects.create_user("staff@example.com", "staff@example.com", "pw-123456!", is_staff=True)
        self.shopper = User.objects.create_user("shop@example.com", "shop@example.com", "pw-123456!")

    def admin(self, method, path="", user=None, **body):
        self.client.force_authenticate(user or self.staff)
        return getattr(self.client, method)(f"/api/admin/faqs/{path}", body, format="json")

    def public(self):
        return [f["question"] for f in self.client.get("/api/faqs/").json()]

    def test_starts_with_the_questions_the_site_had(self):
        qs = self.public()
        self.assertEqual(len(qs), 5)
        self.assertEqual(qs[0], "What makes EcoGloss different?")

    def test_add_edit_hide_delete(self):
        r = self.admin("post", question="  Do you ship to Kerala?  ", answer="Yes, across India.")
        self.assertEqual(r.status_code, 201)
        faq = r.json()
        self.assertEqual(faq["question"], "Do you ship to Kerala?")  # spaces trimmed
        self.assertEqual(faq["position"], 6)  # new questions go last
        self.assertEqual(self.public()[-1], "Do you ship to Kerala?")

        self.admin("patch", f"{faq['id']}/", answer="Yes, to every PIN code we deliver to.")
        self.assertEqual(self.client.get("/api/faqs/").json()[-1]["answer"], "Yes, to every PIN code we deliver to.")

        self.admin("patch", f"{faq['id']}/", is_active=False)
        self.assertNotIn("Do you ship to Kerala?", self.public())
        self.assertEqual(len(self.admin("get").json()), 6)  # staff still see hidden ones

        self.assertEqual(self.admin("delete", f"{faq['id']}/").status_code, 204)
        self.assertFalse(FAQ.objects.filter(pk=faq["id"]).exists())

    def test_empty_text_is_refused(self):
        r = self.admin("post", question="   ", answer="")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(set(r.json()), {"question", "answer"})

    def test_reorder(self):
        ids = list(FAQ.objects.values_list("pk", flat=True))
        r = self.admin("post", "order/", ids=ids[::-1])
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.public()[0], "Can it be used with foam cannons?")
        # A stale list (a question added or removed meanwhile) is refused, not half applied
        self.assertEqual(self.admin("post", "order/", ids=ids[:3]).status_code, 400)
        self.assertEqual(self.admin("post", "order/", ids="nope").status_code, 400)

    def test_only_staff(self):
        self.assertEqual(self.admin("get", user=self.shopper).status_code, 403)
        self.assertEqual(self.admin("post", user=self.shopper, question="x", answer="y").status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/admin/faqs/").status_code, 401)
        self.assertEqual(self.client.post("/api/faqs/", {"question": "x"}).status_code, 405)  # the public list is read-only


class ShippingTests(TestCase):
    """The flat rate, and the free-shipping range the admin can switch on."""

    def setUp(self):
        from .models import SiteSettings
        self.cfg = SiteSettings.load()
        self.client = APIClient()
        self.client.force_authenticate(User.objects.create_user("boss@example.com", "boss@example.com", "pw-123456!", is_staff=True))

    def cost(self, subtotal):
        from decimal import Decimal
        return self.cfg.shipping_for(Decimal(subtotal))

    def test_no_free_shipping_until_switched_on(self):
        self.cfg.flat_shipping = 50
        self.cfg.save()
        for amount in ("10", "50", "100000"):
            self.assertEqual(self.cost(amount), 50)

    def test_from_a_minimum(self):
        self.cfg.flat_shipping, self.cfg.free_shipping, self.cfg.free_shipping_over = 50, True, 499
        self.cfg.save()
        self.assertEqual(self.cost("498.99"), 50)
        self.assertEqual(self.cost("499"), 0)
        self.assertEqual(self.cost("5000"), 0)

    def test_within_a_range(self):
        self.cfg.flat_shipping, self.cfg.free_shipping, self.cfg.free_shipping_over, self.cfg.free_shipping_upto = 50, True, 499, 1999
        self.cfg.save()
        self.assertEqual(self.cost("498"), 50)
        self.assertEqual(self.cost("1999"), 0)  # both ends count
        self.assertEqual(self.cost("2000"), 50)

    def test_admin_sets_it_and_the_store_sees_it(self):
        body = {"flat_shipping": "50", "free_shipping": True, "free_shipping_over": "499", "free_shipping_upto": "1999",
                "contact_email": "jkandjkgroup@gmail.com", "contact_phone": "+91 73067 52719", "business_hours": "Mon – Sat"}
        self.assertEqual(self.client.put("/api/admin/settings/", body, format="json").status_code, 200)
        public = self.client.get("/api/settings/").json()
        self.assertEqual((public["free_shipping"], public["free_shipping_over"], public["free_shipping_upto"]), (True, "499.00", "1999.00"))
        # No upper limit
        self.assertEqual(self.client.put("/api/admin/settings/", {**body, "free_shipping_upto": None}, format="json").status_code, 200)
        self.assertIsNone(self.client.get("/api/settings/").json()["free_shipping_upto"])
        # A range that ends below where it starts, or a negative price, is refused
        r = self.client.put("/api/admin/settings/", {**body, "free_shipping_upto": "100"}, format="json")
        self.assertEqual((r.status_code, list(r.json())), (400, ["free_shipping_upto"]))
        self.assertEqual(self.client.put("/api/admin/settings/", {**body, "flat_shipping": "-1"}, format="json").status_code, 400)


class SiteContentTests(TestCase):
    """The website's editable text and pictures: who can change them, what's refused, and uploads."""

    def setUp(self):
        self.client = APIClient()
        self.staff = User.objects.create_user("staff@example.com", "staff@example.com", "pw-123456!", is_staff=True)
        self.shopper = User.objects.create_user("shop@example.com", "shop@example.com", "pw-123456!")

    def put(self, key, data, user=None):
        self.client.force_authenticate(user or self.staff)
        return self.client.put(f"/api/admin/content/{key}/", {"data": data}, format="json")

    def test_nothing_saved_means_the_built_in_content(self):
        self.assertEqual(self.client.get("/api/content/").json(), {})

    def test_save_shows_on_the_store_and_reset_removes_it(self):
        r = self.put("home", {"range_title": "Our bestsellers", "marquee": [{"text": "Rich foam"}]})
        self.assertEqual(r.status_code, 200)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/content/").json()["home"]["range_title"], "Our bestsellers")

        self.put("home", {"range_title": "Shop all"})  # a save replaces the section
        self.assertEqual(self.client.get("/api/content/").json()["home"], {"range_title": "Shop all"})

        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.delete("/api/admin/content/home/").status_code, 204)
        self.assertNotIn("home", self.client.get("/api/content/").json())

    def test_only_staff_can_change_it(self):
        self.assertEqual(self.put("home", {"a": "b"}, user=self.shopper).status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.put("/api/admin/content/home/", {"data": {}}, format="json").status_code, 401)

    def test_unsafe_links_and_bad_data_are_refused(self):
        self.assertEqual(self.put("footer", {"columns": [{"links": [{"label": "x", "to": "javascript:alert(1)"}]}]}).status_code, 400)
        self.assertEqual(self.put("footer", {"columns": [{"links": [{"label": "x", "to": "/terms"}]}]}).status_code, 200)
        self.assertEqual(self.put("footer", ["not", "an", "object"]).status_code, 400)
        self.assertEqual(self.put("footer", {"text": "x" * 300_000}).status_code, 400)


class ContentUploadTests(TestCase):
    def setUp(self):
        import tempfile
        from django.test import override_settings

        self.client = APIClient()
        self.client.force_authenticate(User.objects.create_user("staff@example.com", "staff@example.com", "pw-123456!", is_staff=True))
        self.media = tempfile.TemporaryDirectory()
        self.addCleanup(self.media.cleanup)
        override = override_settings(MEDIA_ROOT=self.media.name)
        override.enable()
        self.addCleanup(override.disable)

    def upload(self, name, data=b"x" * 10):
        from django.core.files.uploadedfile import SimpleUploadedFile

        return self.client.post("/api/admin/uploads/", {"file": SimpleUploadedFile(name, data)}, format="multipart")

    def test_pictures_and_videos_are_stored(self):
        r = self.upload("hero.webp")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(r.json()["url"].startswith("/media/content/hero"))
        self.assertEqual(r.json()["kind"], "image")
        self.assertEqual(self.upload("band.mp4").json()["kind"], "video")

    def test_other_files_are_refused(self):
        self.assertEqual(self.upload("script.html").status_code, 400)
        self.assertEqual(self.upload("notes.exe").status_code, 400)
        self.assertEqual(self.client.post("/api/admin/uploads/", {}, format="multipart").status_code, 400)

    def test_shoppers_cannot_upload(self):
        self.client.force_authenticate(User.objects.create_user("s@example.com", "s@example.com", "pw-123456!"))
        self.assertEqual(self.upload("hero.webp").status_code, 403)


class BrowsingLimitTests(TestCase):
    def test_a_visitor_can_browse_without_being_refused(self):
        from django.core.cache import cache

        cache.clear()
        self.addCleanup(cache.clear)  # don't leave this address's count for the tests after
        client = APIClient()
        # Several pages' worth of requests (about a dozen each) within a minute, like a shopper clicking around
        for _ in range(35):
            for path in ("/api/settings/", "/api/content/", "/api/faqs/"):
                self.assertEqual(client.get(path).status_code, 200)
