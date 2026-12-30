from django.db.models import Avg, Count, Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from .models import Category, Product, Review
from .reviews import has_bought
from .serializers import CategorySerializer, ProductDetailSerializer, ProductListSerializer, ReviewSerializer

SHOWN = Q(reviews__is_visible=True)
ONLY_BUYERS = "Only customers who have bought this product can review it."



class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    pagination_class = None
    lookup_field = "slug"


class ReviewPages(PageNumberPagination):
    page_size = 10


class ReviewThrottle(ScopedRateThrottle):
    """Limits writing reviews, not reading them."""

    scope_attr = "throttle_scope"

    def allow_request(self, request, view):
        if request.method == "GET":
            return True
        view.throttle_scope = "review"
        return super().allow_request(request, view)


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """List (filter by ?category=slug, ?featured=1, ?search=, ?ordering=price|-price) and detail by slug."""

    lookup_field = "slug"
    filterset_fields = {"category__slug": ["exact"], "is_featured": ["exact"]}
    search_fields = ["name", "tagline", "description"]
    ordering_fields = ["price", "created_at", "name"]
    pagination_class = PageNumberPagination

    def get_queryset(self):
        return (
            Product.objects.filter(is_active=True)
            .select_related("category")
            .prefetch_related("images")
            .annotate(rating_avg=Avg("reviews__rating", filter=SHOWN), rating_count=Count("reviews", filter=SHOWN))
        )

    def get_serializer_class(self):
        return ProductDetailSerializer if self.action == "retrieve" else ProductListSerializer

    def get_permissions(self):
        if self.action == "reviews" and self.request.method != "GET":
            return [permissions.IsAuthenticated()]
        return super().get_permissions()

    def get_throttles(self):
        return [*super().get_throttles(), ReviewThrottle()] if self.action == "reviews" else super().get_throttles()

    @action(detail=True, methods=["get", "post", "delete"])
    def reviews(self, request, slug=None):
        """GET: the product's reviews, newest first, with the rating summary, the signed-in customer's own review, and
        whether they may write one. POST {rating, title, body}: write or change your review; only customers who have
        bought the product may. DELETE: remove your review."""
        product = self.get_object()
        mine = Review.objects.filter(product=product, user=request.user).first() if request.user.is_authenticated else None

        if request.method == "DELETE":
            if mine:
                mine.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        bought = has_bought(request.user, product)
        if request.method == "POST":
            if not bought:
                raise PermissionDenied(ONLY_BUYERS)
            ser = ReviewSerializer(mine, data=request.data)
            ser.is_valid(raise_exception=True)
            review = ser.save(product=product, user=request.user, verified=True)
            return Response(ReviewSerializer(review).data, status=status.HTTP_200_OK if mine else status.HTTP_201_CREATED)

        shown = product.reviews.filter(is_visible=True).select_related("user")
        counts = {n: 0 for n in range(5, 0, -1)}
        for row in shown.values("rating").annotate(n=Count("id")):
            counts[row["rating"]] = row["n"]
        total = sum(counts.values())
        pages = ReviewPages()
        page = pages.paginate_queryset(shown, request, view=self)
        return pages.get_paginated_response({
            "summary": {
                "average": round(sum(r * n for r, n in counts.items()) / total, 1) if total else None,
                "count": total,
                "counts": counts,
            },
            "mine": ReviewSerializer(mine).data if mine else None,
            "can_review": bought,
            "reviews": ReviewSerializer(page, many=True).data,
        })
