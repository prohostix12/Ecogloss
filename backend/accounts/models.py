from django.conf import settings
from django.db import models


class Profile(models.Model):
    """Extra details for a customer. `phone` is only ever saved after it has been verified by SMS."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, related_name="profile", on_delete=models.CASCADE)
    phone = models.CharField(max_length=16, unique=True, help_text="Verified mobile number, e.g. +919812345670")
    phone_verified_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user} {self.phone}"


class PhoneCode(models.Model):
    """A one-time code sent to a phone. Only a keyed hash is stored, never the code itself."""

    phone = models.CharField(max_length=16, db_index=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.phone} {self.created_at:%Y-%m-%d %H:%M}"
