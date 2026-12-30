from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import mixins, parsers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from core import content
from core.models import FAQ, ContactMessage, ContentFile, SiteContent, SiteSettings
from orders import payments, pincodes
from orders.models import Order, PincodeRule
from store.models import Category, Product, ProductImage, Review

from .serializers import (
    AdminCategorySerializer, AdminFAQSerializer, AdminMessageSerializer, AdminOrderSerializer, AdminPincodeAddSerializer, AdminProductImageSerializer,
    AdminProductSerializer, AdminReviewSerializer, AdminSettingsSerializer, AdminUserSerializer,
)

User = get_user_model()
LOW_STOCK = 10


class StaffOnly:
    permission_classes = [IsAdminUser]
    throttle_classes = []


class AdminCategoryViewSet(StaffOnly, viewsets.ModelViewSet):
    serializer_class = AdminCategorySerializer
    pagination_class = None
    queryset = Category.objects.annotate(product_count=Count("products"))

    def destroy(self, request, *args, **kwargs):
        cat = self.get_object()
        if cat.products.exists():
            raise ValidationError({"detail": f"'{cat.name}' still has products. Move or delete them first."})
        return super().destroy(request, *args, **kwargs)


class AdminProductViewSet(StaffOnly, viewsets.ModelViewSet):
    serializer_class = AdminProductSerializer
    search_fields = ["name", "tagline", "category__name"]
    filterset_fields = ["category", "is_active", "is_featured"]
    ordering_fields = ["name", "price", "stock", "created_at", "position"]
    queryset = Product.objects.select_related("category").prefetch_related("images")
    parser_classes = [parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser]

    def _save(self, serializer):
        position = serializer.validated_data.pop("position", None)
        with transaction.atomic():
            product = serializer.save()
            if position is not None:
                Product.arrange(product, position)  # the others shift to make room

    perform_create = perform_update = _save

    def perform_destroy(self, instance):
        super().perform_destroy(instance)
        Product.arrange()

    @action(detail=True, methods=["post"], url_path="images/order")
    def order_images(self, request, pk=None):
        product = self.get_object()
        ids = request.data.get("ids")
        images = {i.pk: i for i in product.images.all()}
        if not isinstance(ids, list) or len(ids) != len(images) or set(ids) != set(images):
            raise ValidationError({"detail": "The images have changed. Reopen the product and try again."})
        for n, image_id in enumerate(ids):
            images[image_id].position = n
        ProductImage.objects.bulk_update(images.values(), ["position"])
        fresh = self.get_queryset().get(pk=product.pk)
        return Response(AdminProductSerializer(fresh, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="images")
    def add_image(self, request, pk=None):
        product = self.get_object()
        files = request.FILES.getlist("image")
        if not files:
            raise ValidationError({"image": "No file uploaded."})
        start = product.images.count()
        for i, f in enumerate(files):
            if not (f.content_type or "").startswith("image/"):
                raise ValidationError({"image": f"{f.name} is not an image."})
            if f.size > 8 * 1024 * 1024:
                raise ValidationError({"image": f"{f.name} is larger than 8 MB."})
            ProductImage.objects.create(product=product, image=f, alt=product.name, position=start + i)
        fresh = self.get_queryset().get(pk=product.pk)  # re-read: images were prefetched before the upload
        return Response(AdminProductSerializer(fresh, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path=r"images/(?P<image_id>\d+)")
    def remove_image(self, request, pk=None, image_id=None):
        product = self.get_object()
        img = product.images.filter(pk=image_id).first()
        if not img:
            raise ValidationError({"detail": "Image not found."})
        img.image.delete(save=False)
        img.cutout.delete(save=False)
        img.delete()
        fresh = self.get_queryset().get(pk=product.pk)
        return Response(AdminProductSerializer(fresh, context={"request": request}).data)


class AdminOrderViewSet(StaffOnly, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminOrderSerializer
    filterset_fields = ["status"]
    search_fields = ["email", "full_name", "id"]
    ordering_fields = ["created_at", "total"]
    queryset = Order.objects.select_related("user").prefetch_related("items")
    http_method_names = ["get", "patch", "head", "options"]

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        order = self.get_object()
        new = request.data.get("status")
        if new not in Order.Status.values:
            raise ValidationError({"status": "Invalid status."})
        if order.status == Order.Status.AWAITING and new != order.status:
            if new != Order.Status.CANCELLED:
                raise ValidationError({"status": "This order hasn't been paid for yet. It updates by itself when the payment arrives."})
            try:
                order = payments.release(order)
            except payments.PaymentError:
                raise ValidationError({"status": "Couldn't check the payment with Razorpay. Please try again in a moment."}) from None
            if order.status != new:
                # returned, not raised: raising would roll back the payment we just recorded
                return Response({"status": ["The customer has just paid for this order. Reopen it to see the payment."]}, status=status.HTTP_400_BAD_REQUEST)
            return Response(self.get_serializer(order).data)
        if new == Order.Status.AWAITING and new != order.status:
            raise ValidationError({"status": "Only a new online order can be awaiting payment."})
        if order.status == Order.Status.CANCELLED and new != order.status:
            raise ValidationError({"status": "A cancelled order can't be re-opened."})
        if new == Order.Status.CANCELLED and order.status != new:
            for item in order.items.all():  # put stock back
                if item.product_id:
                    Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)
        order.status = new
        order.save(update_fields=["status"])
        return Response(self.get_serializer(order).data)


class AdminUserViewSet(StaffOnly, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminUserSerializer
    search_fields = ["email", "first_name", "last_name", "profile__phone"]
    filterset_fields = ["is_active", "is_staff"]
    ordering_fields = ["date_joined", "email"]
    http_method_names = ["get", "patch", "head", "options"]
    queryset = User.objects.select_related("profile").annotate(
        orders_count=Count("orders", distinct=True),
        total_spent=Sum("orders__total", filter=~Q(orders__status__in=["cancelled", "awaiting"]), default=Decimal("0")),
    ).order_by("-date_joined")

    def partial_update(self, request, *args, **kwargs):
        target = self.get_object()
        data = {k: v for k, v in request.data.items() if k in ("is_active", "is_staff", "first_name", "last_name")}
        if target == request.user and (data.get("is_active") is False or data.get("is_staff") is False):
            raise ValidationError({"detail": "You can't remove your own access."})
        if "is_staff" in data and not request.user.is_superuser:
            raise PermissionDenied("Only a superuser can change admin access.")
        ser = self.get_serializer(target, data=data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(self.get_serializer(self.get_queryset().get(pk=target.pk)).data)


class AdminMessageViewSet(StaffOnly, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminMessageSerializer
    queryset = ContactMessage.objects.all()
    filterset_fields = ["is_read"]
    search_fields = ["name", "email", "message"]
    http_method_names = ["get", "patch", "delete", "head", "options"]


class AdminReviewViewSet(StaffOnly, viewsets.ModelViewSet):
    """Every review, hidden ones too, newest first. Staff can hide or show any (PATCH is_visible), delete any, add one a
    customer sent another way (POST), and change the ones staff added."""

    serializer_class = AdminReviewSerializer
    queryset = Review.objects.select_related("product", "user")
    filterset_fields = ["is_visible", "rating", "product"]
    search_fields = ["title", "body", "author_name", "user__email", "user__first_name", "product__name"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]


class AdminFAQViewSet(StaffOnly, viewsets.ModelViewSet):
    serializer_class = AdminFAQSerializer
    pagination_class = None
    queryset = FAQ.objects.all()

    @action(detail=False, methods=["post"])
    @transaction.atomic
    def order(self, request):
        """Puts every question in the order given: {"ids": [...]}, first to last."""
        ids = request.data.get("ids")
        faqs = {f.pk: f for f in FAQ.objects.select_for_update()}
        if not isinstance(ids, list) or len(ids) != len(faqs) or set(ids) != set(faqs):
            raise ValidationError({"detail": "The questions have changed. Reload the page and try again."})
        for n, pk in enumerate(ids, start=1):
            faqs[pk].position = n
        FAQ.objects.bulk_update(faqs.values(), ["position"])
        return Response(self.get_serializer(FAQ.objects.all(), many=True).data)


class AdminPincodesView(StaffOnly, APIView):
    """Which PIN codes the store delivers to. POST because a pasted list of codes can be too long for a web address."""

    PAGE = 50

    def post(self, request, action):
        return getattr(self, f"do_{action}")(request.data)

    def _search(self, data):
        return pincodes.search(*(str(data.get(k) or "")[:200_000] for k in ("q", "state", "status")))

    def do_search(self, data):
        rows, missing = self._search(data)
        try:
            start = (max(1, int(data.get("page") or 1)) - 1) * self.PAGE
        except (TypeError, ValueError):
            raise ValidationError({"page": "Invalid page."}) from None
        total = len(pincodes._all()) + PincodeRule.objects.filter(added=True).count()
        return Response({
            "count": len(rows), "results": rows[start:start + self.PAGE], "missing": missing[:20], "missing_count": len(missing),
            "total": total, "refused": PincodeRule.objects.filter(refused=True).count(),
        })

    def do_set(self, data):
        """Change the ticked `pins`, or everything matching a search. `expect` is the number the admin was shown."""
        if not isinstance(data.get("refused"), bool):
            raise ValidationError({"refused": "Say whether to refuse or allow."})
        pins = data.get("pins")
        if pins is None:
            pins = [r["pin"] for r in self._search(data)[0]]
            if data.get("expect") != len(pins):
                raise ValidationError({"detail": "The results have changed since you looked. Please check them and try again."})
        elif not isinstance(pins, list) or not all(isinstance(p, str) and pincodes.lookup(p) for p in pins[:500]) or len(pins) > 500:
            raise ValidationError({"pins": "Choose up to 500 PIN codes from the list."})
        with transaction.atomic():
            return Response({"changed": pincodes.set_refused(pins, data["refused"])})

    def do_add(self, data):
        ser = AdminPincodeAddSerializer(data=data)
        ser.is_valid(raise_exception=True)
        PincodeRule.objects.update_or_create(pin=ser.validated_data["pin"], defaults={**ser.validated_data, "added": True})
        return Response({"added": ser.validated_data["pin"]}, status=status.HTTP_201_CREATED)

    def do_remove(self, data):
        if not PincodeRule.objects.filter(pin=str(data.get("pin", "")), added=True).delete()[0]:
            raise ValidationError({"detail": "Only PIN codes you added can be removed. You can block the others."})
        return Response({"removed": data["pin"]})


class AdminSettingsView(StaffOnly, APIView):
    def get(self, request):
        return Response(AdminSettingsSerializer(SiteSettings.load()).data)

    def put(self, request):
        ser = AdminSettingsSerializer(SiteSettings.load(), data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class AdminContentView(StaffOnly, APIView):
    """The website's editable text and pictures, one section at a time.

    GET lists every saved section. PUT /<key>/ replaces that section with the fields sent; DELETE /<key>/ forgets
    them, so the section goes back to the site's built-in content.
    """

    def get(self, request, key=None):
        if key:
            row = SiteContent.objects.filter(key=key).first()
            return Response({"key": key, "data": row.data if row else {}, "updated_at": row and row.updated_at})
        return Response({c.key: c.data for c in SiteContent.objects.all()})

    def put(self, request, key=None):
        data = content.clean_section(request.data.get("data"))
        row, _ = SiteContent.objects.update_or_create(key=key, defaults={"data": data})
        return Response({"key": key, "data": row.data, "updated_at": row.updated_at})

    def delete(self, request, key=None):
        SiteContent.objects.filter(key=key).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminUploadView(StaffOnly, APIView):
    """Takes a picture or video for the website's pages and answers with the address to use it at."""

    parser_classes = [parsers.MultiPartParser, parsers.FormParser]

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            raise ValidationError({"file": "Choose a file to upload."})
        kind = content.check_upload(file)
        row = ContentFile.objects.create(file=file, name=file.name[:200])
        return Response({"url": row.file.url, "kind": kind, "name": row.name}, status=status.HTTP_201_CREATED)


class AdminStatsView(StaffOnly, APIView):
    def get(self, request):
        valid = Order.objects.exclude(status__in=[Order.Status.CANCELLED, Order.Status.AWAITING])
        today = timezone.localdate()
        since = today - timedelta(days=13)
        daily = {r["d"]: r for r in valid.filter(created_at__date__gte=since)
                 .annotate(d=TruncDate("created_at")).values("d").annotate(revenue=Sum("total"), orders=Count("id"))}
        series = []
        for i in range(14):
            d = since + timedelta(days=i)
            row = daily.get(d)
            series.append({"date": d.isoformat(), "revenue": row["revenue"] if row else 0, "orders": row["orders"] if row else 0})

        ctx = {"request": request}
        by_status = {s: 0 for s in Order.Status.values}
        for r in Order.objects.values("status").annotate(n=Count("id")):
            by_status[r["status"]] = r["n"]
        low = Product.objects.filter(is_active=True, stock__lte=LOW_STOCK).order_by("stock")[:6]
        return Response({
            "revenue": valid.aggregate(t=Sum("total"))["t"] or 0,
            "revenue_30d": valid.filter(created_at__gte=timezone.now() - timedelta(days=30)).aggregate(t=Sum("total"))["t"] or 0,
            "orders": Order.objects.count(),
            "orders_by_status": by_status,
            "customers": User.objects.filter(is_staff=False).count(),
            "products": Product.objects.count(),
            "unread_messages": ContactMessage.objects.filter(is_read=False).count(),
            "series": series,
            "recent_orders": AdminOrderSerializer(Order.objects.select_related("user").prefetch_related("items")[:6], many=True, context=ctx).data,
            "low_stock": [{"id": p.id, "name": p.name, "stock": p.stock} for p in low],
            "low_stock_threshold": LOW_STOCK,
        })
