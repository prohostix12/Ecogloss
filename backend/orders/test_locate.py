from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase, override_settings

from . import locate
from .india import STATES

MG_ROAD = {"road": "Mahatma Gandhi Road", "quarter": "Ashok Nagar", "suburb": "Ashokanagar", "city": "Bengaluru", "state": "Karnataka", "ISO3166-2-lvl4": "IN-KA", "postcode": "560001", "country_code": "in"}


def google(status="OK", country="IN"):
    c = lambda name, *types, short="": {"long_name": name, "short_name": short or name, "types": list(types)}
    return {"status": status, "results": [
        {"address_components": [c("Unnamed Road", "route"), c("Connaught Place", "sublocality_level_1", "sublocality", "political"), c("New Delhi", "locality", "political"), c("Delhi", "administrative_area_level_1", "political"), c("India", "country", "political", short=country)]},
        {"address_components": [c("110001", "postal_code")]},
    ]}


class LocateTests(TestCase):
    def setUp(self):
        cache.clear()
        locate._last = -10

    def ask(self, answer, lat=12.9752, lng=77.6069):
        with patch("orders.locate._fetch", side_effect=answer if isinstance(answer, Exception) else None, return_value=answer) as f:
            r = self.client.post("/api/orders/locate/", {"lat": lat, "lng": lng}, content_type="application/json")
        self.calls = f.call_count
        return r

    def osm(self, **change):
        cache.clear()
        locate._last = -10
        return self.ask({"address": {**MG_ROAD, **change}}).json()

    def test_every_state_is_known(self):
        self.assertEqual(set(locate.PINS), set(STATES))

    def test_openstreetmap(self):
        r = self.ask({"address": MG_ROAD})
        self.assertEqual(r.json(), {"area": "Mahatma Gandhi Road, Ashok Nagar", "city": "Bengaluru", "state": "Karnataka", "postal_code": "560001", "source": "OpenStreetMap"})
        self.ask({"address": MG_ROAD})
        self.assertEqual(self.calls, 0)  # remembered

    def test_untidy_answers(self):
        self.assertEqual(self.osm(postcode="110001")["postal_code"], "")  # a Delhi PIN in Karnataka
        self.assertEqual(self.osm(postcode="56000")["postal_code"], "")
        self.assertEqual(self.osm(postcode="560 001")["postal_code"], "560001")
        self.assertEqual(self.osm(postcode=None)["postal_code"], "")
        self.assertEqual(self.osm(suburb="A Ward", quarter="mahatma gandhi road")["area"], "Mahatma Gandhi Road")
        self.assertEqual(self.osm(city=None, town="Hampi")["city"], "Hampi")
        self.assertEqual(self.osm(**{"ISO3166-2-lvl4": "", "state": "NCT of Delhi", "postcode": "110001"})["state"], "Delhi")
        self.assertEqual(self.osm(**{"ISO3166-2-lvl4": "", "state": "Somewhere"})["state"], "")

    def test_similar_names(self):
        self.assertEqual(locate._area("Sector 21", "Sector 22"), "Sector 21, Sector 22")
        self.assertEqual(locate._area("Fort Nagar", "Fort Kochi"), "Fort Nagar, Fort Kochi")
        self.assertEqual(locate._area("Anna Nagar East", "Anna Nagar West"), "Anna Nagar East, Anna Nagar West")

    def test_outside_india(self):
        self.assertEqual(self.ask({"address": {"country_code": "lk"}}, 6.93, 79.86).status_code, 400)
        self.assertEqual(self.ask({"error": "Unable to geocode"}, 15, 72).status_code, 400)
        self.assertEqual((self.ask({}, 51.5, -0.12).status_code, self.calls), (400, 0))

    def test_bad_input(self):
        for lat in ("abc", None, 91, "nan"):
            self.assertEqual(self.ask({}, lat).status_code, 400, lat)

    def test_service_down(self):
        self.assertEqual(self.ask(locate.LocateError("down")).status_code, 503)

    @override_settings(GOOGLE_MAPS_KEY="k")
    def test_google(self):
        self.assertEqual(self.ask(google(), 28.63, 77.21).json(), {"area": "Connaught Place", "city": "New Delhi", "state": "Delhi", "postal_code": "110001", "source": "Google"})
        cache.clear()
        self.assertEqual(self.ask(google("REQUEST_DENIED")).status_code, 503)
        self.assertEqual(self.ask(google(country="NP")).status_code, 400)
