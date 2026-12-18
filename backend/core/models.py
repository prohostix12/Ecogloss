from decimal import Decimal

from django.db import models


class ContactMessage(models.Model):
    name = models.CharField(max_length=140)
    email = models.EmailField()
    topic = models.CharField(max_length=60, blank=True)
    message = models.TextField(max_length=5000)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} – {self.topic or 'message'}"


class SiteSettings(models.Model):
    """Single-row store configuration editable from the admin panel."""

    flat_shipping = models.DecimalField(max_digits=8, decimal_places=2, default="50.00")
    # Free shipping is off until the admin turns it on. Then it applies to orders whose subtotal is at least
    # `free_shipping_over`, and no more than `free_shipping_upto` when that is set.
    free_shipping = models.BooleanField(default=False)
    free_shipping_over = models.DecimalField(max_digits=8, decimal_places=2, default="50.00")
    free_shipping_upto = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    contact_email = models.EmailField(default="hello@ecogloss.com")
    contact_phone = models.CharField(max_length=40, default="+1 (555) 000-0000")
    business_hours = models.CharField(max_length=80, default="Mon – Fri, 9:00 – 17:00")

    class Meta:
        verbose_name_plural = "site settings"

    @classmethod
    def load(cls):
        obj, created = cls.objects.get_or_create(pk=1)
        if created:
            obj.refresh_from_db()  # the defaults above are text until they come back from the database
        return obj

    def shipping_for(self, subtotal):
        """What shipping costs on an order of this subtotal: the flat rate, or nothing if it's in the free range."""
        free = (
            self.free_shipping
            and subtotal >= self.free_shipping_over
            and (self.free_shipping_upto is None or subtotal <= self.free_shipping_upto)
        )
        return Decimal("0") if free else self.flat_shipping

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def __str__(self):
        return "Site settings"


class FAQ(models.Model):
    """A question and answer shown in the store's FAQ sections, in `position` order."""

    question = models.CharField(max_length=200)
    answer = models.TextField(max_length=3000)
    is_active = models.BooleanField(default=True, help_text="Shown in the store")
    position = models.PositiveIntegerField(default=0, db_index=True)

    class Meta:
        ordering = ["position", "id"]
        verbose_name = "FAQ"
        verbose_name_plural = "FAQs"

    def save(self, *args, **kwargs):
        if self._state.adding and not self.position:  # new questions go last
            self.position = (FAQ.objects.aggregate(m=models.Max("position"))["m"] or 0) + 1
        super().save(*args, **kwargs)

    def __str__(self):
        return self.question
