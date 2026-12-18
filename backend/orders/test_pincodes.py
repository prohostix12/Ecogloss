from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from store.models import Category, Product

from .india import STATES
from .locate import PINS
from .models import PincodeRule
from .pincodes import _all, fits, lookup, search, set_refused


class ListTests(TestCase):
    def test_list(self):
        self.assertGreater(len(_all()), 19700)
        self.assertEqual({s for _, states in _all().values() for s in states}, set(STATES))
        for pin, state in {"110001": "Delhi", "560001": "Karnataka", "400001": "Maharashtra", "682001": "Kerala", "194101": "Ladakh", "605001": "Puducherry", "500081": "Telangana", "744101": "Andaman and Nicobar Islands", "403001": "Goa", "737101": "Sikkim", "123304": "Haryana", "122999": "Haryana"}.items():
            self.assertEqual(lookup(pin)["states"][0], state, pin)
        for pin in ("111111", "123456", "999999", "000000", "11000", "abcdef", "", "374455"):
            self.assertIsNone(lookup(pin), pin)

    def test_every_pin_fits_its_own_state(self):
        self.assertEqual([p for p, (_, states) in _all().items() for s in states if not fits(p, s)], [])
        odd = [(p, states[0]) for p, (_, states) in _all().items() if p[:2] not in PINS[states[0]]]
        self.assertLess(len(odd), 60, odd[:20])  # the rough ranges used along borders agree with the list

    def test_state_must_match(self):
        self.assertFalse(fits("560001", "Kerala"))
        self.assertTrue(fits("194101", "Jammu and Kashmir"))


class DeliveryTests(TestCase):
    def setUp(self):
        cache.clear()
        self.admin = APIClient()
        self.admin.force_authenticate(get_user_model().objects.create_superuser("a", "a@example.com", "x"))
        self.p = Product.objects.create(name="Foam", category=Category.objects.create(name="Wash"), price="499", stock=9)

    def call(self, action, **data):
        return self.admin.post(f"/api/admin/pincodes/{action}/", data, format="json")

    def order(self, pin, state="Karnataka"):
        return self.client.post("/api/orders/", {"email": "a@example.com", "full_name": "Asha Rao", "phone": "9812345670", "address": "12 MG Road", "city": "X", "state": state, "postal_code": pin, "lines": [{"product": self.p.id, "quantity": 1}]}, content_type="application/json")

    def test_refuse_and_allow(self):
        self.assertEqual(self.call("set", pins=["560001"], refused=True).json(), {"changed": 1})
        self.assertFalse(self.client.get("/api/orders/pincode/560001/").json()["deliverable"])
        r = self.order("560001")
        self.assertEqual((r.status_code, r.json()), (400, {"postal_code": ["Sorry, we don't deliver to this PIN code yet."]}))
        self.assertEqual(self.order("560002").status_code, 201)
        self.assertEqual(self.call("set", pins=["560001", "560002"], refused=False).json(), {"changed": 1})
        self.assertEqual((self.order("560001").status_code, PincodeRule.objects.count()), (201, 0))

    def test_whole_state(self):
        n = self.call("search", state="Goa").json()["count"]
        self.assertGreater(n, 50)
        self.assertEqual(self.call("set", state="Goa", expect=n - 1, refused=True).status_code, 400)
        self.assertEqual(self.call("set", state="Goa", expect=n, refused=True).json()["changed"], n)
        self.assertEqual(self.order("403001", "Goa").status_code, 400)
        r = self.call("search", status="refused").json()
        self.assertEqual((r["count"], r["refused"], r["total"]), (n, n, len(_all())))
        self.assertEqual(self.call("set", status="refused", expect=n, refused=False).json()["changed"], n)

    def test_searches(self):
        pins = lambda q: [r["pin"] for r in search(q)[0]]
        self.assertEqual(pins("560001"), ["560001"])
        self.assertTrue(all(p.startswith("5600") for p in pins("5600")))
        self.assertEqual(pins("560003 - 560001"), ["560001", "560002", "560003"])
        self.assertEqual(search("560001, 111111\n110001"), (search("560001 110001 111111")[0], ["111111"]))
        self.assertEqual(pins("560001, 110001"), ["110001", "560001"])
        self.assertIn("682001", pins("ernakulam"))
        self.assertEqual(pins("no such place"), [])

    def test_everything_at_once(self):
        self.assertEqual(set_refused(_all(), True), len(_all()))
        self.assertEqual(set_refused(_all(), False), len(_all()))

    def test_added_codes(self):
        self.assertEqual(self.call("add", pin="560001", city="X", state="Karnataka").status_code, 400)
        self.assertEqual(self.call("add", pin="12", city="X", state="Karnataka").status_code, 400)
        self.assertEqual(self.call("add", pin="560999", city="Newtown", state="Karnataka").status_code, 201)
        self.assertEqual(self.client.get("/api/orders/pincode/560999/").json(), {"city": "Newtown", "states": ["Karnataka"], "deliverable": True})
        self.assertEqual(self.order("560999").status_code, 201)
        set_refused(["560999"], True)
        set_refused(["560999"], False)
        self.assertIsNotNone(lookup("560999"))
        self.assertEqual(self.call("remove", pin="560001").status_code, 400)
        self.assertEqual(self.call("remove", pin="560999").status_code, 200)
        self.assertIsNone(lookup("560999"))

    def test_bad_requests_and_access(self):
        for data in ({"pins": ["111111"], "refused": True}, {"pins": "560001", "refused": True}, {"pins": ["560001"]}, {"pins": [1], "refused": True}, {"refused": True}):
            self.assertEqual(self.call("set", **data).status_code, 400, data)
        self.assertEqual(self.client.post("/api/admin/pincodes/set/", {"pins": ["560001"], "refused": True}, content_type="application/json").status_code, 401)
        self.assertFalse(PincodeRule.objects.exists())
