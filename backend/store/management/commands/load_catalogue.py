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
            self.restore_missing_images()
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

    def restore_missing_images(self):
        """Upload again any catalogue image the file storage no longer has, e.g. after switching it to Cloudinary.

        Images added later in the admin aren't in initial_data, so they're left as they are.
        """
        restored = 0
        for img in ProductImage.objects.all():
            changed = False
            for field in (img.image, img.cutout):
                source = DATA / "media" / field.name if field.name else None
                if source and source.is_file() and not field.storage.exists(field.name):
                    with open(source, "rb") as fh:
                        field.save(source.name, File(fh), save=False)
                    changed = True
                    restored += 1
            if changed:
                img.save()
        self.stdout.write(f"Catalogue already loaded; restored {restored} missing image(s).")
