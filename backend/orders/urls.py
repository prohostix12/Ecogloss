from django.urls import path

from .views import AbandonView, CartCheckView, LocateView, OrderDetailView, OrderListCreateView, PayView, PincodeView, RazorpayWebhookView

urlpatterns = [
    path("pincode/<str:pin>/", PincodeView.as_view()),
    path("locate/", LocateView.as_view()),
    path("check-cart/", CartCheckView.as_view()),
    path("", OrderListCreateView.as_view()),
    path("razorpay-webhook/", RazorpayWebhookView.as_view()),
    path("<int:pk>/pay/", PayView.as_view()),
    path("<int:pk>/abandon/", AbandonView.as_view()),
    path("<int:pk>/", OrderDetailView.as_view()),
]
