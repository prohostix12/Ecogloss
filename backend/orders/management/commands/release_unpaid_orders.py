from django.core.management.base import BaseCommand

from orders.payments import release_stale


class Command(BaseCommand):
    help = "Cancel online orders that were never paid for and return their stock. Run every few minutes."

    def handle(self, *args, **options):
        release_stale(limit=200)
