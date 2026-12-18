from rest_framework import viewsets
from rest_framework.pagination import PageNumberPagination

from .models import Category, Product
from .serializers import CategorySerializer, ProductDetailSerializer, ProductListSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    pagination_class = None
    lookup_field = "slug"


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
        )

    def get_serializer_class(self):
        return ProductDetailSerializer if self.action == "retrieve" else ProductListSerializer
