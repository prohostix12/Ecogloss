from django.contrib.auth import get_user_model
from rest_framework import serializers

from core.models import FAQ, ContactMessage, SiteSettings
from orders import pincodes
from orders.india import STATES
from orders.models import Order, OrderItem
from store.models import Category, Product, ProductImage, Review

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


class ProductSectionSerializer(serializers.Serializer):
    """One folding section on the product page: a heading and its text (the site's light formatting)."""

    title = serializers.CharField(max_length=120)
    body = serializers.CharField(max_length=5000, allow_blank=True, trim_whitespace=False)

    def validate_body(self, value):
        return value.strip("\n ")


class AdminProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    images = AdminProductImageSerializer(many=True, read_only=True)
    features = serializers.ListField(child=serializers.CharField(max_length=200), required=False)
    sections = serializers.ListField(child=ProductSectionSerializer(), max_length=20, required=False)
    position = serializers.IntegerField(min_value=1, required=False)

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "category", "category_name", "tagline", "description", "features", "sections",
            "size", "price", "compare_at_price", "stock", "is_featured", "is_active", "position", "created_at", "images",
        )
        read_only_fields = ("slug", "created_at")

    def validate_sections(self, value):
        # A PATCH skips missing nested fields (DRF's partial mode reaches into the list), so check them here.
        for i, s in enumerate(value):
            if not s.get("title"):
                raise serializers.ValidationError(f"Section {i + 1} needs a title.")
        return [{"title": s["title"], "body": s.get("body", "")} for s in value]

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


class AdminReviewSerializer(serializers.ModelSerializer):
    """Reviews for staff. Staff can show or hide any review. They can add one a customer sent another way, and change
    the ones they added, but never change what a customer wrote themselves."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    customer = serializers.EmailField(source="user.email", read_only=True, default=None)
    customer_email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    author = serializers.CharField(read_only=True)
    author_name = serializers.CharField(max_length=80, required=False, allow_blank=True)
    rating = serializers.IntegerField(min_value=1, max_value=5)
    title = serializers.CharField(max_length=120, required=False, allow_blank=True)
    body = serializers.CharField(max_length=2000, required=False, allow_blank=True)

    class Meta:
        model = Review
        fields = (
            "id", "product", "product_name", "product_slug", "customer", "customer_email", "author", "author_name",
            "rating", "title", "body", "verified", "added_by_staff", "is_visible", "created_at",
        )
        read_only_fields = ("id", "verified", "added_by_staff", "created_at")

    def to_internal_value(self, data):
        # A customer's own review: staff may only show or hide it
        if self.instance is not None and not self.instance.added_by_staff:
            data = {k: v for k, v in data.items() if k == "is_visible"}
        return super().to_internal_value(data)

    def validate(self, data):
        if self.instance is not None and not self.instance.added_by_staff:
            return data
        email = (data.pop("customer_email", "") or "").strip().lower()
        product = data.get("product") or (self.instance and self.instance.product)
        user = self.instance.user if self.instance else None
        if email:
            user = User.objects.filter(email__iexact=email).first()
            if not user:
                raise serializers.ValidationError({"customer_email": "There's no customer account with this email."})
            taken = Review.objects.filter(product=product, user=user).exclude(pk=getattr(self.instance, "pk", None))
            if taken.exists():
                raise serializers.ValidationError({"customer_email": "This customer has already reviewed this product."})
        elif self.instance is None and not (data.get("author_name") or "").strip():
            raise serializers.ValidationError({"author_name": "Give the reviewer's name, or the email of their account."})
        from store.reviews import has_bought

        data["user"] = user
        # Only a linked account that really bought the product makes it a verified review
        data["verified"] = has_bought(user, product)
        data["added_by_staff"] = True
        return data
