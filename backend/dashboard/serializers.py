from django.contrib.auth import get_user_model
from rest_framework import serializers

from core.models import FAQ, ContactMessage, SiteSettings
from orders import pincodes
from orders.india import STATES
from orders.models import Order, OrderItem
from store.models import Category, Product, ProductImage

User = get_user_model()


class AdminFAQSerializer(serializers.ModelSerializer):
    question = serializers.CharField(max_length=200, trim_whitespace=True)
    answer = serializers.CharField(max_length=3000, trim_whitespace=True)

    class Meta:
        model = FAQ
        fields = ("id", "question", "answer", "is_active", "position")
        read_only_fields = ("position",)


class AdminCategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ("id", "name", "slug", "product_count")
        read_only_fields = ("slug",)


class AdminProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt", "position")


class AdminProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    images = AdminProductImageSerializer(many=True, read_only=True)
    features = serializers.ListField(child=serializers.CharField(max_length=200), required=False)
    position = serializers.IntegerField(min_value=1, required=False)

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "category", "category_name", "tagline", "description", "features",
            "size", "price", "compare_at_price", "stock", "is_featured", "is_active", "position", "created_at", "images",
        )
        read_only_fields = ("slug", "created_at")

    def validate(self, data):
        cmp_price, price = data.get("compare_at_price"), data.get("price", getattr(self.instance, "price", None))
        if cmp_price is not None and price is not None and cmp_price <= price:
            raise serializers.ValidationError({"compare_at_price": "Must be higher than the price (or leave empty)."})
        return data


class AdminOrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ("id", "product", "name", "price", "quantity", "line_total")


class AdminOrderSerializer(serializers.ModelSerializer):
    items = AdminOrderItemSerializer(many=True, read_only=True)
    item_count = serializers.SerializerMethodField()
    account_email = serializers.EmailField(source="user.email", read_only=True, default=None)

    class Meta:
        model = Order
        fields = (
            "id", "status", "email", "full_name", "phone", "address", "city", "state", "postal_code", "country",
            "payment_method", "payment_id", "paid_at", "subtotal", "shipping", "total", "created_at", "items", "item_count", "account_email",
        )
        read_only_fields = tuple(f for f in fields if f != "status")

    def get_item_count(self, obj):
        return sum(i.quantity for i in obj.items.all())


class AdminUserSerializer(serializers.ModelSerializer):
    orders_count = serializers.IntegerField(read_only=True)
    phone = serializers.CharField(source="profile.phone", read_only=True, default=None)
    total_spent = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = User
        fields = ("id", "email", "phone", "first_name", "last_name", "is_active", "is_staff", "date_joined", "last_login", "orders_count", "total_spent")
        read_only_fields = ("id", "email", "date_joined", "last_login")


class AdminMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ("id", "name", "email", "topic", "message", "is_read", "created_at")
        read_only_fields = ("id", "name", "email", "topic", "message", "created_at")


class AdminSettingsSerializer(serializers.ModelSerializer):
    flat_shipping = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=0)
    free_shipping_over = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=0)
    free_shipping_upto = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, required=False, allow_null=True)

    class Meta:
        model = SiteSettings
        fields = ("flat_shipping", "free_shipping", "free_shipping_over", "free_shipping_upto", "contact_email", "contact_phone", "business_hours")

    def validate(self, data):
        low = data.get("free_shipping_over", self.instance and self.instance.free_shipping_over)
        high = data.get("free_shipping_upto", self.instance and self.instance.free_shipping_upto)
        if high is not None and low is not None and high < low:
            raise serializers.ValidationError({"free_shipping_upto": "The highest amount can't be less than the lowest."})
        return data


class AdminPincodeAddSerializer(serializers.Serializer):
    pin = serializers.RegexField(r"^[1-9][0-9]{5}$", error_messages={"invalid": "Enter a 6-digit PIN code."})
    city = serializers.CharField(max_length=100)
    state = serializers.ChoiceField(choices=STATES)

    def validate_pin(self, value):
        if pincodes.lookup(value):
            raise serializers.ValidationError("This PIN code is already in the list.")
        return value
