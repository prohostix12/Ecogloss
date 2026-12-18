"""Indian PIN codes: which exist, and which of them the store delivers to.

The list is built from India Post's directory and GeoNames (see data/pincodes.txt, and `manage.py update_pincodes`).
PincodeRule rows hold what the admin changed: codes refused, and real codes added because the list lacked them.
"""
import re
from functools import lru_cache
from pathlib import Path

from .models import PincodeRule

FILE = Path(__file__).parent / "data" / "pincodes.txt"
PIN = re.compile(r"[1-9]\d{5}")


@lru_cache(maxsize=1)
def _all():
    """{pin: (district, (state, ...))}"""
    out = {}
    for line in FILE.read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            states, district, pins = line.split("\t")
            for pin in pins.split():
                out[pin] = (district, tuple(states.split(";")))
    return out


def lookup(pin):
    """{"city", "states", "deliverable"} for a real PIN code, or None if there is no such code."""
    if not PIN.fullmatch(pin):
        return None
    rule = PincodeRule.objects.filter(pin=pin).first()
    if pin in _all():
        city, states = _all()[pin]
    elif rule and rule.added:
        city, states = rule.city, tuple(filter(None, [rule.state]))
    else:
        return None
    return {"city": city, "states": list(states), "deliverable": not (rule and rule.refused)}


def fits(pin, state):
    """Could this PIN code be in this state? Lenient along borders, where the list isn't always right."""
    from .locate import PINS

    found = lookup(pin)
    return bool(found) and (not found["states"] or state in found["states"] or pin[:2] in PINS.get(state, ()))


# ---------- for the admin ----------

def search(q="", state="", status=""):
    """(matching rows in order, PIN codes asked for by number that don't exist).

    `q` is the start of a PIN code, a range (560001-560050), several codes, or part of a district or state name.
    """
    rules = {r.pin: r for r in PincodeRule.objects.all()}
    q = q.strip()
    listed, low, high, text, missing = None, "", "", "", []
    if m := re.fullmatch(r"(\d{6})\s*(?:-|–|to)\s*(\d{6})", q, re.I):
        low, high = sorted(m.groups())
    elif re.fullmatch(r"\d{1,6}", q):
        low, high = q.ljust(6, "0"), q.ljust(6, "9")
    elif re.fullmatch(r"[\d\s,;]+", q):
        listed = set(re.findall(r"\d+", q))
    else:
        text = q.lower()

    rows = []
    everything = {**_all(), **{r.pin: (r.city, (r.state,)) for r in rules.values() if r.added}}
    for pin in sorted(everything):
        city, states = everything[pin]
        rule = rules.get(pin)
        refused, added = bool(rule and rule.refused), bool(rule and rule.added)
        if listed is not None and pin not in listed or low and not low <= pin <= high:
            continue
        if text and text not in city.lower() and not any(text in s.lower() for s in states):
            continue
        if state and states[0] != state or status == "refused" and not refused or status == "open" and refused or status == "added" and not added:
            continue
        rows.append({"pin": pin, "city": city, "state": states[0], "refused": refused, "added": added})
    if listed is not None:
        missing = sorted(listed - set(everything))
    return rows, missing


def set_refused(pins, refused):
    """Stop or resume delivery for these PIN codes. Returns how many changed."""
    pins = set(pins)
    if refused:
        have = PincodeRule.objects.in_bulk(field_name="pin")
        changed = [have[p] for p in pins if p in have and not have[p].refused]
        for rule in changed:
            rule.refused = True
        PincodeRule.objects.bulk_update(changed, ["refused"], batch_size=500)
        new = [PincodeRule(pin=p, refused=True) for p in pins if p not in have]
        PincodeRule.objects.bulk_create(new, batch_size=500)
        return len(changed) + len(new)
    changed = [r.pk for r in PincodeRule.objects.filter(refused=True) if r.pin in pins]
    for i in range(0, len(changed), 500):
        PincodeRule.objects.filter(pk__in=changed[i:i + 500]).update(refused=False)
    PincodeRule.objects.filter(refused=False, added=False).delete()
    return len(changed)
