from django.db import models, transaction
from django.utils.text import slugify


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True, blank=True)

    class Meta:
        verbose_name_plural = "categories"
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Product(models.Model):
    name = models.CharField(max_length=140)
    slug = models.SlugField(max_length=160, unique=True, blank=True)
    category = models.ForeignKey(Category, related_name="products", on_delete=models.PROTECT)
    tagline = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    features = models.JSONField(default=list, blank=True, help_text="List of short bullet points")
    size = models.CharField(max_length=40, blank=True, help_text="e.g. 500 ml")
    price = models.DecimalField(max_digits=8, decimal_places=2)
    compare_at_price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    stock = models.PositiveIntegerField(default=0)
    is_featured = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    position = models.PositiveIntegerField(default=0, db_default=0, db_index=True, help_text="Order in the store, 1 shows first")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["position", "-created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = self._free_slug()
        if self._state.adding and not self.position:  # new products go last
            self.position = (Product.objects.aggregate(m=models.Max("position"))["m"] or 0) + 1
        super().save(*args, **kwargs)

    def _free_slug(self):
        """Web address from the name, numbered if another product already uses it."""
        base = slugify(self.name)[:150] or "product"
        slug, n = base, 2
        while Product.objects.filter(slug=slug).exclude(pk=self.pk).exists():
            slug, n = f"{base}-{n}", n + 1
        return slug

    @classmethod
    @transaction.atomic
    def arrange(cls, product=None, position=None):
        """Number every product 1, 2, 3… in store order, first moving `product` to `position` if given."""
        items = list(cls.objects.only("id", "position"))
        if product is not None:
            items = [p for p in items if p.pk != product.pk]
            items.insert(max(0, min(position - 1, len(items))), product)
        moved = []
        for i, p in enumerate(items, start=1):
            if p.position != i:
                p.position = i
                moved.append(p)
        cls.objects.bulk_update(moved, ["position"])

    def __str__(self):
        return self.name


class ProductImage(models.Model):
    product = models.ForeignKey(Product, related_name="images", on_delete=models.CASCADE)
    image = models.ImageField(upload_to="products/")
    cutout = models.ImageField(
        upload_to="products/cutouts/", blank=True, default="", db_default="",
        help_text="The same photo with its background removed (square, transparent). Product cards show it if there is one.",
    )
    alt = models.CharField(max_length=160, blank=True)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return f"{self.product.name} #{self.position}"
