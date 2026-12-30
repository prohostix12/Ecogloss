"""Load the shop's catalogue from backend/initial_data into an empty database, such as a newly hosted one.

Runs on every start of the hosted server and does nothing once products exist, so changes made in the admin are kept.
Images are saved through the site's file storage (Cloudinary when CLOUDINARY_URL is set).
To refresh the export from your local database, see initial_data/README.md.
"""
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from store.models import Product, ProductImage

DATA = Path(settings.BASE_DIR) / "initial_data"


class Command(BaseCommand):
    help = "Load initial_data/catalogue.json and its images if the database has no products yet"

    def handle(self, *args, **options):
        if Product.objects.exists():
            self.stdout.write("Catalogue already loaded; nothing to do.")
            return
        with transaction.atomic():
            call_command("loaddata", str(DATA / "catalogue.json"), verbosity=0)
            for img in ProductImage.objects.all():
                for field in (img.image, img.cutout):
                    if field.name:
                        with open(DATA / "media" / field.name, "rb") as fh:
                            field.save(Path(field.name).name, File(fh), save=False)
                img.save()
        self.stdout.write(self.style.SUCCESS(f"Loaded {Product.objects.count()} products."))
