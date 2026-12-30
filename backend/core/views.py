from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import FAQ, SiteContent, SiteSettings
from .serializers import ContactCreateSerializer, FAQSerializer, PublicSettingsSerializer


class PublicSettingsView(APIView):
    def get(self, request):
        return Response(PublicSettingsSerializer(SiteSettings.load()).data)


class ContentView(APIView):
    """Every section of website content the admin has edited: {"home": {...}, "footer": {...}}."""

    def get(self, request):
        return Response({c.key: c.data for c in SiteContent.objects.all()})


class FAQListView(generics.ListAPIView):
    """The questions the admin has made visible, in their order."""

    serializer_class = FAQSerializer
    pagination_class = None
    queryset = FAQ.objects.filter(is_active=True)


class ContactCreateView(generics.CreateAPIView):
    serializer_class = ContactCreateSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def create(self, request, *args, **kwargs):
        super().create(request, *args, **kwargs)
        return Response({"detail": "Message received."}, status=status.HTTP_201_CREATED)
