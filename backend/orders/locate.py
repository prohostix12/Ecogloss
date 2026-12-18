"""Turn a customer's coordinates into the parts of a delivery address.

Uses Google when GOOGLE_MAPS_KEY is set, otherwise OpenStreetMap's free service, which allows about one lookup a second
for the whole site: fine to start with, not for a busy shop. The coordinates are never stored or logged.
"""
import json
import logging
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.cache import cache

from .india import STATES
from .pincodes import lookup

log = logging.getLogger(__name__)


class LocateError(Exception):
    """The address service failed; worth trying again."""


class NotFound(Exception):
    """There is no Indian address at this point."""


# ISO codes, as OpenStreetMap reports them, and the PIN codes each state uses (first two digits).
# The PIN ranges only catch clear mistakes near borders, so neighbours that share a range are both listed.
REGIONS = {
    "AN": ("Andaman and Nicobar Islands", "74"), "AP": ("Andhra Pradesh", "50 51 52 53"), "AR": ("Arunachal Pradesh", "78 79"),
    "AS": ("Assam", "78 79"), "BR": ("Bihar", "80 81 82 84 85"), "CH": ("Chandigarh", "14 16"), "CT": ("Chhattisgarh", "46 48 49"),
    "CG": ("Chhattisgarh", "46 48 49"), "DH": ("Dadra and Nagar Haveli and Daman and Diu", "36 39"), "DN": ("Dadra and Nagar Haveli and Daman and Diu", "36 39"),
    "DD": ("Dadra and Nagar Haveli and Daman and Diu", "36 39"), "DL": ("Delhi", "11"), "GA": ("Goa", "40"), "GJ": ("Gujarat", "36 37 38 39"),
    "HR": ("Haryana", "12 13"), "HP": ("Himachal Pradesh", "17"), "JK": ("Jammu and Kashmir", "18 19"), "JH": ("Jharkhand", "81 82 83"),
    "KA": ("Karnataka", "56 57 58 59"), "KL": ("Kerala", "67 68 69"), "LA": ("Ladakh", "19"), "LD": ("Lakshadweep", "68"),
    "MP": ("Madhya Pradesh", "45 46 47 48"), "MH": ("Maharashtra", "40 41 42 43 44"), "MN": ("Manipur", "79"), "ML": ("Meghalaya", "78 79"),
    "MZ": ("Mizoram", "79"), "NL": ("Nagaland", "79"), "OR": ("Odisha", "75 76 77"), "OD": ("Odisha", "75 76 77"),
    "PY": ("Puducherry", "53 60 67"), "PB": ("Punjab", "14 15 16"), "RJ": ("Rajasthan", "30 31 32 33 34"), "SK": ("Sikkim", "73"),
    "TN": ("Tamil Nadu", "60 61 62 63 64"), "TG": ("Telangana", "50"), "TS": ("Telangana", "50"), "TR": ("Tripura", "79"),
    "UP": ("Uttar Pradesh", "20 21 22 23 24 25 26 27 28"), "UT": ("Uttarakhand", "24 26"), "UK": ("Uttarakhand", "24 26"), "WB": ("West Bengal", "70 71 72 73 74"),
}
PINS = {name: set(pins.split()) for name, pins in REGIONS.values()}


def _state(name, iso=""):
    if iso.startswith("IN-") and iso[3:] in REGIONS:
        return REGIONS[iso[3:]][0]
    plain = re.sub(r"^(the )?((national capital territory|nct|union territory|state) of )", "", name.strip().lower().replace("&", "and"))
    plain = {"orissa": "odisha", "pondicherry": "puducherry", "uttaranchal": "uttarakhand", "new delhi": "delhi"}.get(plain, plain)
    return next((s for s in STATES if s.lower() == plain), "")


def _pin(value, state):
    pin = re.sub(r"\D", "", value or "")
    return pin if lookup(pin) and (not state or pin[:2] in PINS[state]) else ""


def _same(a, b):
    """The same place spelled two ways, such as Ashok Nagar and Ashokanagar."""
    a, b = (re.sub(r"[^b-df-hj-np-tv-z0-9]", "", x.lower()) or x for x in (a, b))  # spellings differ in the vowels
    return a == b


def _area(*parts):
    """Street and neighbourhood, without repeats or municipal ward names."""
    out = []
    for p in parts:
        if p and not re.search(r"\b(ward|zone)\b", p, re.I) and not any(_same(p, x) for x in out):
            out.append(p)
    return ", ".join(out[:3])[:100]


def _fetch(url, headers=None):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers or {}), timeout=8) as r:
            return json.load(r)
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        raise LocateError(type(e).__name__) from e  # not the message: the address contains the coordinates


_turn = threading.Lock()
_last = 0.0


def _openstreetmap(lat, lng):
    global _last
    if not _turn.acquire(timeout=6):
        raise LocateError("busy")
    try:
        time.sleep(max(0, _last + 1.1 - time.monotonic()))  # their limit: one request a second
        query = urllib.parse.urlencode({"format": "jsonv2", "addressdetails": 1, "zoom": 18, "accept-language": "en", "lat": lat, "lon": lng})
        data = _fetch(f"https://nominatim.openstreetmap.org/reverse?{query}", {"User-Agent": settings.GEOCODER_USER_AGENT})
        _last = time.monotonic()
    finally:
        _turn.release()
    a = data.get("address") or {}
    if a.get("country_code") != "in":
        raise NotFound
    return {
        "area": _area(a.get("road"), a.get("neighbourhood") or a.get("quarter"), a.get("suburb") or a.get("village")),
        "city": a.get("city") or a.get("town") or a.get("municipality") or a.get("village") or a.get("county") or a.get("state_district") or "",
        "state": _state(a.get("state", ""), a.get("ISO3166-2-lvl4", "")), "postal_code": a.get("postcode"), "source": "OpenStreetMap",
    }


def _google(lat, lng):
    query = urllib.parse.urlencode({"latlng": f"{lat},{lng}", "language": "en", "key": settings.GOOGLE_MAPS_KEY})
    data = _fetch(f"https://maps.googleapis.com/maps/api/geocode/json?{query}")
    if data.get("status") == "ZERO_RESULTS":
        raise NotFound
    if data.get("status") != "OK":
        raise LocateError(f"Google: {data.get('status')}")
    got, country = {}, ""
    for result in data["results"]:  # most exact first; later ones only fill gaps
        for c in result["address_components"]:
            for kind in c["types"]:
                got.setdefault(kind, c["long_name"])
                if kind == "country":
                    country = country or c["short_name"]
    if country != "IN":
        raise NotFound
    return {
        "area": _area(got.get("route") if got.get("route") != "Unnamed Road" else "", got.get("sublocality_level_2"), got.get("sublocality_level_1")),
        "city": got.get("locality") or got.get("administrative_area_level_3") or got.get("administrative_area_level_2") or "",
        "state": _state(got.get("administrative_area_level_1", "")), "postal_code": got.get("postal_code"), "source": "Google",
    }


def address_at(lat, lng):
    lat, lng = round(lat, 4), round(lng, 4)  # about 11 m: enough for a street, and lets neighbours share an answer
    if not (6 <= lat <= 38 and 68 <= lng <= 98):
        raise NotFound
    key = f"locate:{lat}:{lng}"
    if found := cache.get(key):
        return found
    found = (_google if settings.GOOGLE_MAPS_KEY else _openstreetmap)(lat, lng)
    found["postal_code"] = _pin(found["postal_code"], found["state"])
    cache.set(key, found, 60 * 60)
    return found
