from django.conf import settings
from django.db import models

from store.models import Product


class Order(models.Model):
    class Method(models.TextChoices):
        COD = "cod", "Cash on delivery"
        ONLINE = "online", "Online"

    class Status(models.TextChoices):
        AWAITING = "awaiting", "Awaiting payment"
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, related_name="orders", on_delete=models.SET_NULL
    )
    email = models.EmailField()
    full_name = models.CharField(max_length=140)
    phone = models.CharField(max_length=40, blank=True)
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=60, blank=True, default="", db_default="")
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=80, default="India")
    payment_method = models.CharField(max_length=30, choices=Method.choices, default=Method.COD)
    payment_ref = models.CharField(max_length=60, blank=True, default="", db_default="", db_index=True, help_text="Razorpay order id")
    payment_id = models.CharField(max_length=60, blank=True, default="", db_default="", help_text="Razorpay payment id")
    paid_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    shipping = models.DecimalField(max_digits=8, decimal_places=2)
    total = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order #{self.pk} – {self.email}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name="items", on_delete=models.CASCADE)
    product = models.ForeignKey(Product, null=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=140)  # snapshot at purchase time
    price = models.DecimalField(max_digits=8, decimal_places=2)
    quantity = models.PositiveIntegerField()

    @property
    def line_total(self):
        return self.price * self.quantity


class PincodeRule(models.Model):
    """A PIN code the admin has changed: refused for delivery, or added because the built-in list lacks it."""

    pin = models.CharField(max_length=6, unique=True)
    refused = models.BooleanField(default=False)
    added = models.BooleanField(default=False)
    city = models.CharField(max_length=100, blank=True)  # only for added ones
    state = models.CharField(max_length=60, blank=True)

    class Meta:
        ordering = ["pin"]

    def __str__(self):
        return self.pin
