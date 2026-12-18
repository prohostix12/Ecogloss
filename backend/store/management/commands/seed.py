"""Load the demo catalogue. Safe to run repeatedly.

Product names/prices are placeholders until the client supplies the real catalogue;
images are the client's product photography in backend/seed_assets.
"""
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand

from store.models import Category, Product, ProductImage

ASSETS = Path(settings.BASE_DIR) / "seed_assets"

FEATURES = [
    "pH-balanced, safe for ceramic coatings, wax and clear coat",
    "Plant-based, biodegradable surfactants",
    "Thick, rich foam that lifts dirt without scratching",
    "Concentrated: more washes per bottle",
]

PRODUCTS = [
    dict(name="EcoGloss Pro Car Shampoo", category="Car Shampoo", size="500 ml", price="14.99",
         tagline="Showroom glow with every wash.", featured=True, images=["1.jpg", "2.jpg"],
         description="Our flagship pH-balanced car shampoo delivers professional-grade cleaning that is gentle on every paint type. Works with foam cannons, wash mitts or the traditional two-bucket method."),
    dict(name="EcoGloss Pro Citrus Foam", category="Car Shampoo", size="500 ml", price="15.99",
         tagline="Thick, luxurious lather.", featured=True, images=["2.jpg", "1.jpg"],
         description="A fresh citrus-scented foaming formula that clings to the surface to lift dirt and grime safely before you touch the paint."),
    dict(name="EcoGloss Pro Wash & Wax", category="Car Shampoo", size="500 ml", price="16.99",
         tagline="Clean and protect in one step.", featured=False, images=["1.jpg"],
         description="Cleans while leaving a light layer of protection that boosts gloss and water beading between detailing sessions."),
    dict(name="EcoGloss Pro Ceramic-Safe Wash", category="Car Shampoo", size="500 ml", price="17.99",
         tagline="Maintenance wash for coated cars.", featured=False, images=["2.jpg"],
         description="Specially balanced to preserve ceramic coatings and sealants while removing road film and contaminants."),
    dict(name="EcoGloss Pro Concentrate", category="Concentrates", size="1 L", price="24.99",
         tagline="More washes per bottle.", featured=True, images=["1.jpg", "2.jpg"],
         description="Highly concentrated 1 L refill that makes up to 40 washes, cutting plastic waste without cutting performance."),
    dict(name="EcoGloss Pro Duo Pack", category="Bundles", size="2 x 500 ml", price="26.99",
         compare_at="31.98", tagline="Both formulas, one saving.", featured=True, images=["1.jpg", "2.jpg"],
         description="Our two best-selling shampoos together, so you always have the right wash for the job."),
]


class Command(BaseCommand):
    help = "Seed demo categories and products"

    def handle(self, *args, **options):
        for p in PRODUCTS:
            cat, _ = Category.objects.get_or_create(name=p["category"])
            product, created = Product.objects.get_or_create(
                name=p["name"],
                defaults=dict(
                    category=cat, tagline=p["tagline"], description=p["description"],
                    features=FEATURES, size=p["size"], price=Decimal(p["price"]),
                    compare_at_price=Decimal(p["compare_at"]) if p.get("compare_at") else None,
                    stock=100, is_featured=p["featured"],
                ),
            )
            if created:
                for i, fname in enumerate(p["images"]):
                    with open(ASSETS / fname, "rb") as fh:
                        img = ProductImage(product=product, alt=product.name, position=i)
                        img.image.save(f"{product.slug}-{i + 1}.jpg", File(fh), save=True)
        self.stdout.write(self.style.SUCCESS(f"Catalogue ready: {Product.objects.count()} products"))
