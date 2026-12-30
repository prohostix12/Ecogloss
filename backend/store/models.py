from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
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
    sections = models.JSONField(
        default=list, blank=True,
        help_text='Folding sections on the product page, such as How to use: a list of {"title": …, "body": …}',
    )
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


class Review(models.Model):
    """A star rating and comments on a product. Customers who bought it write their own, one each, and can change it.
    Staff can also add one a customer sent another way (WhatsApp, phone…): under a name, or linked to the customer's
    account, which is the only way such a review shows as from a verified buyer."""

    product = models.ForeignKey(Product, related_name="reviews", on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="reviews", on_delete=models.CASCADE, null=True, blank=True)
    author_name = models.CharField(max_length=80, blank=True, help_text="Name shown for a review staff added")
    added_by_staff = models.BooleanField(default=False)
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    title = models.CharField(max_length=120, blank=True)
    body = models.TextField(max_length=2000, blank=True)
    verified = models.BooleanField(default=False, help_text="They had ordered this product when they wrote the review")
    is_visible = models.BooleanField(default=True, help_text="Shown in the store; staff can hide a review")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [models.UniqueConstraint(fields=["product", "user"], name="one_review_per_customer")]

    @property
    def author(self):
        """How the reviewer is named in the store: first name and last initial, e.g. "Anu C." """
        if self.author_name:
            return self.author_name
        if not self.user:
            return "EcoGloss customer"
        first, last = self.user.first_name.strip(), self.user.last_name.strip()
        return f"{first} {last[0]}." if first and last else first or "EcoGloss customer"

    def __str__(self):
        return f"{self.product} – {self.rating}★ by {self.author}"
