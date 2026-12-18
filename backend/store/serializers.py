from rest_framework import serializers

from .models import Category, Product, ProductImage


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

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "category", "tagline", "size",
            "price", "compare_at_price", "image", "hover_image", "cutout", "hover_cutout", "in_stock", "is_featured",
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


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + (
            "description", "features", "stock", "images",
        )
