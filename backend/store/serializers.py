from rest_framework import serializers

from .models import Category, Product, ProductImage, Review


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug")


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt")


class ProductListSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category.name")
    image = serializers.SerializerMethodField()
    hover_image = serializers.SerializerMethodField()
    cutout = serializers.SerializerMethodField()
    hover_cutout = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()  # average of the reviews shown, e.g. 4.5, or None
    review_count = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "category", "tagline", "size",
            "price", "compare_at_price", "image", "hover_image", "cutout", "hover_cutout", "in_stock", "is_featured",
            "rating", "review_count",
        )

    def _photo(self, obj, n, field):
        """Address of `field` on the product's nth photo, or None."""
        photos = obj.images.all()  # prefetched, so no extra query
        file = getattr(photos[n], field) if len(photos) > n else None
        return self.context["request"].build_absolute_uri(file.url) if file else None

    def get_image(self, obj):
        return self._photo(obj, 0, "image")

    def get_hover_image(self, obj):
        return self._photo(obj, 1, "image")

    def get_cutout(self, obj):
        return self._photo(obj, 0, "cutout")

    def get_hover_cutout(self, obj):
        return self._photo(obj, 1, "cutout")

    def get_in_stock(self, obj):
        return obj.stock > 0

    # Counted by the view's query (ProductViewSet.get_queryset), so a list of products costs no extra queries
    def get_rating(self, obj):
        avg = getattr(obj, "rating_avg", None)
        return round(float(avg), 1) if avg is not None else None

    def get_review_count(self, obj):
        return getattr(obj, "rating_count", 0)


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + (
            "description", "features", "sections", "stock", "images",
        )


class ReviewSerializer(serializers.ModelSerializer):
    """A review as the store shows it, and what a customer sends to write or change theirs."""

    author = serializers.CharField(read_only=True)
    rating = serializers.IntegerField(min_value=1, max_value=5)
    title = serializers.CharField(max_length=120, required=False, allow_blank=True, trim_whitespace=True)
    body = serializers.CharField(max_length=2000, required=False, allow_blank=True, trim_whitespace=True)
    edited = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ("id", "rating", "title", "body", "author", "verified", "created_at", "edited")
        read_only_fields = ("id", "verified", "created_at")

    def get_edited(self, obj):
        return (obj.updated_at - obj.created_at).total_seconds() > 60
