from rest_framework.routers import DefaultRouter
from django.urls import path

from . import views

router = DefaultRouter()
router.register("products", views.AdminProductViewSet, basename="admin-product")
router.register("categories", views.AdminCategoryViewSet, basename="admin-category")
router.register("orders", views.AdminOrderViewSet, basename="admin-order")
router.register("users", views.AdminUserViewSet, basename="admin-user")
router.register("messages", views.AdminMessageViewSet, basename="admin-message")
router.register("faqs", views.AdminFAQViewSet, basename="admin-faq")
router.register("reviews", views.AdminReviewViewSet, basename="admin-review")

urlpatterns = [
    path("stats/", views.AdminStatsView.as_view()),
    *(path(f"pincodes/{a}/", views.AdminPincodesView.as_view(), {"action": a}) for a in ("search", "set", "add", "remove")),
    path("settings/", views.AdminSettingsView.as_view()),
    path("content/", views.AdminContentView.as_view()),
    path("content/<slug:key>/", views.AdminContentView.as_view()),
    path("uploads/", views.AdminUploadView.as_view()),
] + router.urls
