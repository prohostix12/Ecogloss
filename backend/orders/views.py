import json
import logging

from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from store.models import Product
from store.serializers import ProductListSerializer

from . import locate, payments, pincodes
from .models import Order
from .serializers import CartCheckSerializer, OrderSerializer, PointSerializer

log = logging.getLogger(__name__)


class LookupDown(APIException):
    status_code = 503
    default_detail = "We couldn't look up your address right now. Please try again, or type it in."


class GatewayDown(APIException):
    status_code = 503
    default_detail = "Online payment isn't responding right now. Please try again, or choose cash on delivery."


class LocateView(APIView):
    """Address details for the customer's current position. POST keeps the coordinates out of access logs."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "locate"

    def post(self, request):
        ser = PointSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            return Response(locate.address_at(**ser.validated_data))
        except locate.NotFound:
            raise ValidationError({"detail": "We couldn't find an address in India at your location. Please type it in."}) from None
        except locate.LocateError as e:
            log.warning("Address lookup failed: %s", e)
            raise LookupDown() from None


class PincodeView(APIView):
    """Where a PIN code is, or 404 if there is no such code."""

    def get(self, request, pin):
        found = pincodes.lookup(pin)
        if not found:
            raise NotFound("This PIN code doesn't exist. Please check it.")
        return Response(found)


class CartCheckView(APIView):
    """Current price and stock for a saved cart. Products that have gone, or whose id now belongs to another, come back unavailable."""

    def post(self, request):
        ser = CartCheckSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        lines = ser.validated_data["lines"]
        found = {p.id: p for p in Product.objects.filter(id__in=[l["product"] for l in lines], is_active=True).select_related("category").prefetch_related("images")}
        out = []
        for line in lines:
            p = found.get(line["product"])
            ok = bool(p and p.slug == line["slug"] and p.stock > 0)
            out.append({"product": line["product"], "available": ok, **({"stock": p.stock, "item": ProductListSerializer(p, context={"request": request}).data} if ok else {})})
        return Response({"lines": out})


class OrderListCreateView(generics.ListCreateAPIView):
    """POST: guest or signed-in checkout. GET: the signed-in user's order history."""

    serializer_class = OrderSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items__product__images")

    def create(self, request, *args, **kwargs):
        payments.release_stale()  # frees stock held by abandoned payments
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        order = ser.save()
        data = dict(ser.data)
        if order.payment_method == Order.Method.ONLINE:
            try:
                data["payment"] = payments.start(order)
            except payments.PaymentError as e:
                log.error("Payment not started for order %s: %s", order.pk, e)
                payments.cancel_unpaid(order)
                raise GatewayDown() from e
        return Response(data, status=201)


class PaymentView(APIView):
    """What the browser does with an online order after creating it. Needs the token it was given then."""

    def order(self, request, pk):
        if not payments.token_ok(pk, request.data.get("token", "")):
            raise PermissionDenied("This payment link has expired.")
        return get_object_or_404(Order, pk=pk, payment_method=Order.Method.ONLINE)

    def reply(self, order):
        return Response(OrderSerializer(order, context={"request": self.request}).data)


class PayView(PaymentView):
    """Confirm a payment. Without payment details, just look up where it stands."""

    def post(self, request, pk):
        order = self.order(request, pk)
        payment_id = str(request.data.get("payment_id", ""))
        if order.payment_ref.startswith("demo_"):
            if payment_id and payments.gateway() == "demo":
                order = payments.mark_paid(order, payment_id[:60])
            return self.reply(order)
        if payment_id and not payments.reply_is_genuine(order, payment_id, request.data.get("signature", "")):
            raise ValidationError({"detail": "This payment could not be verified."})
        try:
            return self.reply(payments.check(order))
        except payments.PaymentError as e:
            log.error("Payment check failed for order %s: %s", order.pk, e)
            raise GatewayDown("We're still confirming your payment. If money was taken your order will go through by itself, so please don't pay again.") from e


class AbandonView(PaymentView):
    """The customer changed their mind: free the stock, unless they did pay."""

    def post(self, request, pk):
        try:
            return self.reply(payments.release(self.order(request, pk)))
        except payments.PaymentError as e:
            raise GatewayDown() from e


class RazorpayWebhookView(APIView):
    """Razorpay calls this itself, so a payment counts even if the customer closed the page."""

    authentication_classes = []
    throttle_classes = []

    def post(self, request):
        body = request._request.body
        if not payments.webhook_is_genuine(body, request.headers.get("X-Razorpay-Signature", "")):
            raise PermissionDenied("Bad signature.")
        try:
            event = json.loads(body)
            payment = event["payload"]["payment"]["entity"]
            ref = payment["order_id"]
        except (ValueError, KeyError, TypeError):
            return Response({"ok": True})  # some other kind of event
        order = Order.objects.filter(payment_ref=ref).first() if ref else None
        if order and event.get("event") in ("payment.captured", "order.paid") and payment.get("status") == "captured" and payments.covers(order, payment):
            payments.mark_paid(order, payment["id"])
        return Response({"ok": True})


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items__product__images")
