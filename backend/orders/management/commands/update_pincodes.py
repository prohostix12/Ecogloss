import csv
import re
import zipfile
from collections import Counter, defaultdict

from django.core.management.base import BaseCommand, CommandError

from orders.india import STATES
from orders.pincodes import FILE

NAMES = {s.lower(): s for s in STATES} | {
    "andaman & nicobar islands": "Andaman and Nicobar Islands", "jammu & kashmir": "Jammu and Kashmir", "pondicherry": "Puducherry",
    "the dadra and nagar haveli and daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
}


class Command(BaseCommand):
    help = (
        "Rebuild the PIN code list from two downloads: the All India Pincode Directory CSV from data.gov.in (India Post), "
        "and https://download.geonames.org/export/zip/IN.zip. A PIN code in either one is accepted."
    )

    def add_arguments(self, parser):
        parser.add_argument("directory_csv")
        parser.add_argument("geonames_zip")

    def handle(self, *args, **options):
        # Each: {pin: Counter(state)}, {pin: Counter(district)}
        official, other = (defaultdict(Counter), defaultdict(Counter)), (defaultdict(Counter), defaultdict(Counter))

        def add(source, pin, state, district):
            if not re.fullmatch(r"[1-9]\d{5}", pin):
                raise CommandError(f"Not a PIN code: {pin[:20]!r}")
            known = NAMES.get(state.strip().lower())
            if not known and state.strip() not in ("NA", ""):
                raise CommandError(f"Unknown state: {state[:60]!r}")
            source[0][pin][known or ""] += 1
            district = re.sub(r"[^\w .()&'-]", "", district).strip()
            source[1][pin]["" if district == "NA" else district] += 1

        with open(options["directory_csv"], encoding="utf-8-sig", errors="replace", newline="") as f:
            for row in csv.DictReader(f):
                add(official, row["pincode"].strip(), row["statename"], row["district"].title())
        with zipfile.ZipFile(options["geonames_zip"]) as z:
            for line in z.read("IN.txt").decode("utf-8").splitlines():
                cells = line.split("\t")
                add(other, cells[1], cells[3], cells[5])

        from_post = len(official[0])
        pins = sorted(set(official[0]) | set(other[0]))
        if len(pins) < 19500 or from_post < 19000:
            raise CommandError(f"Only {len(pins)} PIN codes found; keeping the current list.")
        states = {p: [s for src in (official, other) for s, _ in src[0][p].most_common() if s] for p in pins}
        # A few new delivery centres come without a state: use the one their neighbours are in
        near = defaultdict(Counter)
        for p in pins:
            for s in states[p][:1]:
                near[p[:3]][s] += 1
                near[p[:2]][s] += 1
        groups = defaultdict(list)
        for p in pins:
            found = list(dict.fromkeys(states[p])) or [(near[p[:3]] or near[p[:2]]).most_common(1)[0][0]]
            names = [d for src in (other, official) for d, _ in src[1][p].most_common() if d]
            groups[";".join(found), names[0] if names else ""].append(p)
        with FILE.open("w", encoding="utf-8", newline="\n") as f:
            f.write("# Indian PIN codes. Sources: All India Pincode Directory, India Post, via data.gov.in (Government Open Data License - India),\n")
            f.write("# and GeoNames, https://www.geonames.org (CC BY 4.0). Built by manage.py update_pincodes.\n")
            for (state, district), group in sorted(groups.items()):
                f.write(f"{state}\t{district}\t{' '.join(group)}\n")
        self.stdout.write(self.style.SUCCESS(f"{len(pins)} PIN codes saved ({from_post} of them from India Post's directory)."))
