import re
from decimal import Decimal

from django.db import transaction
from django.db.models import F
from rest_framework import serializers

from accounts.phones import clean_phone
from core.models import SiteSettings
from store.models import Product

from .india import STATES
from .models import Order, OrderItem
from .payments import gateway
from .pincodes import fits, lookup


class OrderItemInputSerializer(serializers.Serializer):
    product = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=20)


class PointSerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-90, max_value=90)
    lng = serializers.FloatField(min_value=-180, max_value=180)


class CartLineSerializer(serializers.Serializer):
    product = serializers.IntegerField()
    slug = serializers.CharField(max_length=160)


class CartCheckSerializer(serializers.Serializer):
    lines = CartLineSerializer(many=True, max_length=50)


class OrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    image = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ("name", "price", "quantity", "line_total", "image")

    def get_image(self, item):
        """The product's main photo, without its background when there's a cut-out. None if the product is gone."""
        first = next(iter(item.product.images.all()), None) if item.product else None
        file = first and (first.cutout or first.image)
        if not file:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(file.url) if request else file.url


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    lines = OrderItemInputSerializer(many=True, write_only=True, allow_empty=False)
    phone = serializers.CharField(max_length=20)
    state = serializers.ChoiceField(choices=STATES)

    class Meta:
        model = Order
        fields = (
            "id", "email", "full_name", "phone", "address", "city", "state", "postal_code", "country",
            "payment_method", "paid_at", "status", "subtotal", "shipping", "total", "created_at", "items", "lines",
        )
        read_only_fields = ("id", "country", "paid_at", "status", "subtotal", "shipping", "total", "created_at")

    def validate_payment_method(self, value):
        if value == Order.Method.ONLINE and not gateway():
            raise serializers.ValidationError("Online payment isn't available right now. Please choose cash on delivery.")
        return value

    def validate_phone(self, value):
        return clean_phone(value)

    def validate_postal_code(self, value):
        pin = re.sub(r"\s", "", value)
        if not re.fullmatch(r"[1-9][0-9]{5}", pin):
            raise serializers.ValidationError("Enter a valid 6-digit PIN code.")
        found = lookup(pin)
        if not found:
            raise serializers.ValidationError("This PIN code doesn't exist. Please check it.")
        if not found["deliverable"]:
            raise serializers.ValidationError("Sorry, we don't deliver to this PIN code yet.")
        return pin

    def validate(self, data):
        if not fits(data["postal_code"], data["state"]):
            raise serializers.ValidationError({"postal_code": f"This PIN code isn't in {data['state']}. Please check both."})
        return data

    @transaction.atomic
    def create(self, validated):
        lines = validated.pop("lines")
        # Prices and stock always come from the database, never from the client.
        ids = [l["product"] for l in lines]
        products = {p.id: p for p in Product.objects.select_for_update().filter(id__in=ids, is_active=True)}

        quantities = {}
        for line in lines:
            quantities[line["product"]] = quantities.get(line["product"], 0) + line["quantity"]

        for pid, qty in quantities.items():
            product = products.get(pid)
            if not product:
                raise serializers.ValidationError({"lines": f"Product {pid} is not available."})
            if product.stock < qty:
                raise serializers.ValidationError({"lines": f"Only {product.stock} of {product.name} left in stock."})

        subtotal = sum((products[pid].price * qty for pid, qty in quantities.items()), Decimal("0"))
        cfg = SiteSettings.load()
        shipping = cfg.shipping_for(subtotal)

        user = self.context["request"].user
        order = Order.objects.create(
            user=user if user.is_authenticated else None,
            subtotal=subtotal, shipping=shipping, total=subtotal + shipping,
            status=Order.Status.AWAITING if validated.get("payment_method") == Order.Method.ONLINE else Order.Status.PENDING, **validated,
        )
        for pid, qty in quantities.items():
            p = products[pid]
            OrderItem.objects.create(order=order, product=p, name=p.name, price=p.price, quantity=qty)
            Product.objects.filter(pk=pid).update(stock=F("stock") - qty)
        return order
