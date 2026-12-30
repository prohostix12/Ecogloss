from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from orders.models import Order, OrderItem

from .models import Category, Product, Review

User = get_user_model()


class ReviewTests(TestCase):
    """Customer reviews and star ratings: who can write them, the badge for buyers, and what staff can do."""

    def setUp(self):
        cache.clear()  # request limits
        self.addCleanup(cache.clear)
        cat = Category.objects.create(name="Car shampoo")
        self.product = Product.objects.create(name="Premium Wash", category=cat, price="249", stock=10)
        self.other = Product.objects.create(name="Foam Cannon", category=cat, price="349", stock=10)
        self.anu = User.objects.create_user("anu@example.com", "anu@example.com", "pw-Shine-2026!", first_name="Anu", last_name="Chacko")
        self.ravi = User.objects.create_user("ravi@example.com", "ravi@example.com", "pw-Shine-2026!", first_name="Ravi")
        self.staff = User.objects.create_user("staff@example.com", "staff@example.com", "pw-Shine-2026!", is_staff=True)
        self.client = APIClient()
        self.url = f"/api/products/{self.product.slug}/reviews/"

    def buy(self, user, product=None, status=Order.Status.DELIVERED):
        order = Order.objects.create(user=user, email=user.email, full_name="A Customer", address="1 Road", city="Kochi",
                                     postal_code="682024", subtotal="249", shipping="0", total="249", status=status)
        OrderItem.objects.create(order=order, product=product or self.product, name="x", price="249", quantity=1)
        return order

    def write(self, user, **data):
        self.client.force_authenticate(user)
        return self.client.post(self.url, data, format="json")

    def test_signed_out_can_read_but_not_write(self):
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["results"]["summary"], {"average": None, "count": 0, "counts": {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}})
        self.assertEqual(self.client.post(self.url, {"rating": 5}, format="json").status_code, 401)

    def test_only_buyers_can_write(self):
        r = self.write(self.ravi, rating=5, body="Never bought it")
        self.assertEqual(r.status_code, 403)
        self.assertIn("bought this product", r.json()["detail"])
        self.assertFalse(self.client.get(self.url).json()["results"]["can_review"])

        # Orders that were cancelled, never paid for, or for something else don't count
        self.buy(self.ravi, status=Order.Status.CANCELLED)
        self.buy(self.ravi, status=Order.Status.AWAITING)
        self.buy(self.ravi, product=self.other)
        self.assertEqual(self.write(self.ravi, rating=5).status_code, 403)

        self.buy(self.ravi, status=Order.Status.PENDING)  # a cash-on-delivery order that's been placed
        self.assertTrue(self.client.get(self.url).json()["results"]["can_review"])
        r = self.write(self.ravi, rating=5)
        self.assertEqual(r.status_code, 201)
        self.assertTrue(r.json()["verified"])
        self.assertEqual(Review.objects.count(), 1)

    def test_write_then_change_your_review(self):
        self.buy(self.anu)
        r = self.write(self.anu, rating=4, title="  Great foam  ", body="Thick lather.")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["author"], "Anu C.")
        self.assertEqual(r.json()["title"], "Great foam")
        r = self.write(self.anu, rating=5, title="Even better", body="")
        self.assertEqual(r.status_code, 200)  # one review each: the second post changes the first
        self.assertEqual(Review.objects.count(), 1)
        self.assertEqual(Review.objects.get().rating, 5)

        page = self.client.get(self.url).json()["results"]
        self.assertEqual(page["mine"]["title"], "Even better")
        self.client.delete(self.url)
        self.assertEqual(Review.objects.count(), 0)

    def test_bad_ratings_are_refused(self):
        self.buy(self.anu)
        for bad in (0, 6, "five", None):
            self.assertEqual(self.write(self.anu, rating=bad).status_code, 400)
        self.assertEqual(self.write(self.anu, rating=3, body="x" * 2001).status_code, 400)

    def test_summary_and_ratings_on_products(self):
        self.buy(self.anu)
        self.buy(self.ravi)
        self.write(self.anu, rating=5)
        self.write(self.ravi, rating=4)
        summary = self.client.get(self.url).json()["results"]["summary"]
        self.assertEqual((summary["average"], summary["count"], summary["counts"]["5"], summary["counts"]["4"]), (4.5, 2, 1, 1))

        products = {p["slug"]: p for p in self.client.get("/api/products/").json()["results"]}
        self.assertEqual((products[self.product.slug]["rating"], products[self.product.slug]["review_count"]), (4.5, 2))
        self.assertEqual((products[self.other.slug]["rating"], products[self.other.slug]["review_count"]), (None, 0))
        self.assertEqual(self.client.get(f"/api/products/{self.product.slug}/").json()["review_count"], 2)

    def test_staff_hide_and_delete(self):
        self.buy(self.anu)
        self.write(self.anu, rating=1, body="spam spam")
        review = Review.objects.get()
        self.client.force_authenticate(self.ravi)
        self.assertEqual(self.client.patch(f"/api/admin/reviews/{review.id}/", {"is_visible": False}, format="json").status_code, 403)

        self.client.force_authenticate(self.staff)
        r = self.client.patch(f"/api/admin/reviews/{review.id}/", {"is_visible": False, "rating": 5}, format="json")
        self.assertEqual(r.status_code, 200)
        review.refresh_from_db()
        self.assertEqual((review.is_visible, review.rating), (False, 1))  # staff can hide a review, not rewrite it
        self.assertEqual(self.client.get(self.url).json()["results"]["summary"]["count"], 0)
        self.assertEqual(self.client.get("/api/admin/reviews/?is_visible=false").json()["count"], 1)
        self.assertEqual(self.client.delete(f"/api/admin/reviews/{review.id}/").status_code, 204)

    def admin_add(self, user=None, **data):
        self.client.force_authenticate(user or self.staff)
        return self.client.post("/api/admin/reviews/", {"product": self.product.id, **data}, format="json")

    def test_staff_add_a_review_under_a_name(self):
        self.assertEqual(self.admin_add(self.anu, author_name="Priya", rating=5).status_code, 403)  # customers can't
        self.assertEqual(self.admin_add(rating=5).status_code, 400)  # needs a name or an account
        r = self.admin_add(author_name="Priya S.", rating=4, title="Sent on WhatsApp", body="Lovely foam.")
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.json()["author"], r.json()["verified"], r.json()["added_by_staff"]), ("Priya S.", False, True))

        # Everyone sees it, signed out too
        self.client.force_authenticate(None)
        page = self.client.get(self.url).json()["results"]
        self.assertEqual(page["summary"]["count"], 1)
        self.assertEqual(page["reviews"][0]["author"], "Priya S.")
        self.assertFalse(page["reviews"][0]["verified"])  # typed in by staff: no badge
        counts = {p["slug"]: p["review_count"] for p in self.client.get("/api/products/").json()["results"]}
        self.assertEqual(counts[self.product.slug], 1)

        # Staff can change a review they added
        rid = r.json()["id"]
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.patch(f"/api/admin/reviews/{rid}/", {"rating": 5, "body": "Lovely thick foam."}, format="json").status_code, 200)
        self.assertEqual((Review.objects.get().rating, Review.objects.get().body), (5, "Lovely thick foam."))

    def test_staff_link_a_review_to_a_customer(self):
        self.assertEqual(self.admin_add(customer_email="nobody@example.com", rating=5).status_code, 400)
        r = self.admin_add(customer_email="RAVI@example.com", rating=4)  # an account that hasn't bought it
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.json()["author"], r.json()["verified"]), ("Ravi", False))

        self.buy(self.anu)
        r = self.admin_add(customer_email="anu@example.com", rating=5)  # a real buyer: verified
        self.assertTrue(r.json()["verified"])
        self.assertEqual(self.admin_add(customer_email="anu@example.com", rating=3).status_code, 400)  # one each
        # …and the customer sees it as their own review, which they can change
        self.client.force_authenticate(self.anu)
        self.assertEqual(self.client.get(self.url).json()["results"]["mine"]["rating"], 5)
