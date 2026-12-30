from django.urls import path

from .views import ContactCreateView, ContentView, FAQListView, PublicSettingsView

urlpatterns = [
    path("settings/", PublicSettingsView.as_view()),
    path("contact/", ContactCreateView.as_view()),
    path("faqs/", FAQListView.as_view()),
    path("content/", ContentView.as_view()),
]
