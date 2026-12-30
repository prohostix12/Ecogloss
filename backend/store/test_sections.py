from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from django.test import TestCase

from .models import Category, Product

User = get_user_model()


class ProductSectionTests(TestCase):
    """Staff add folding sections (How to use, What's included…) that show on the product page."""

    def setUp(self):
        self.client = APIClient()
        cat = Category.objects.create(name="Car shampoo")
        self.product = Product.objects.create(name="Premium Wash", category=cat, price="249", stock=10)
        self.staff = User.objects.create_user("staff@example.com", "staff@example.com", "pw-Shine-2026!", is_staff=True)
        self.url = f"/api/admin/products/{self.product.id}/"

    def test_staff_save_sections_and_everyone_sees_them(self):
        self.client.force_authenticate(self.staff)
        sections = [
            {"title": "How to use", "body": "1. Rinse the car\n2. Apply the foam"},
            {"title": "What's included", "body": "- 500 ml bottle"},
        ]
        r = self.client.patch(self.url, {"sections": sections}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["sections"], sections)

        self.client.force_authenticate(None)
        r = self.client.get(f"/api/products/{self.product.slug}/")
        self.assertEqual(r.data["sections"], sections)

    def test_a_section_needs_a_title(self):
        self.client.force_authenticate(self.staff)
        r = self.client.patch(self.url, {"sections": [{"title": "", "body": "text"}]}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client.patch(self.url, {"sections": [{"body": "text"}]}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_extra_keys_are_dropped(self):
        self.client.force_authenticate(self.staff)
        r = self.client.patch(self.url, {"sections": [{"title": "Shipping", "body": "", "onclick": "x"}]}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.sections, [{"title": "Shipping", "body": ""}])

    def test_customers_cannot_edit_sections(self):
        customer = User.objects.create_user("anu@example.com", "anu@example.com", "pw-Shine-2026!")
        self.client.force_authenticate(customer)
        r = self.client.patch(self.url, {"sections": [{"title": "Hi", "body": ""}]}, format="json")
        self.assertIn(r.status_code, (401, 403))
