from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from orders import payments


class Command(BaseCommand):
    help = "Check that the Razorpay keys in backend/.env work. Takes no money and creates nothing."

    def handle(self, *args, **options):
        if payments.gateway() != "razorpay":
            raise CommandError("No keys found. Put RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env, then run this again.")
        try:
            payments._call("GET", "orders?count=1")
        except payments.PaymentError as e:
            if "401" in str(e):
                raise CommandError("Razorpay refused the keys. Copy the key id and secret again; both must come from the same mode (test or live).") from None
            raise CommandError(f"Couldn't reach Razorpay: {e}") from None
        live = settings.RAZORPAY_KEY_ID.startswith("rzp_live_")
        self.stdout.write(self.style.SUCCESS(f"Keys work. Mode: {'LIVE, real money' if live else 'TEST, no real money'}."))
        if not settings.RAZORPAY_WEBHOOK_SECRET:
            self.stdout.write(self.style.WARNING("RAZORPAY_WEBHOOK_SECRET is not set. Add it before launch, so payments count even if the customer closes the page."))
