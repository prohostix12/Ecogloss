from rest_framework import serializers

from django.conf import settings

from orders.payments import gateway

from .models import FAQ, ContactMessage, SiteSettings

PUBLIC_FIELDS = ("flat_shipping", "free_shipping", "free_shipping_over", "free_shipping_upto", "contact_email", "contact_phone", "business_hours")


class PublicSettingsSerializer(serializers.ModelSerializer):
    online_payment = serializers.SerializerMethodField()  # "razorpay", "demo" or null
    phone_verification = serializers.SerializerMethodField()  # does sign-up text a code to the mobile number?

    class Meta:
        model = SiteSettings
        fields = PUBLIC_FIELDS + ("online_payment", "phone_verification")

    def get_online_payment(self, obj):
        return gateway()

    def get_phone_verification(self, obj):
        return settings.PHONE_VERIFICATION


class FAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQ
        fields = ("id", "question", "answer")


class ContactCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ("name", "email", "topic", "message")
