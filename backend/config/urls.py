from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/admin/", include("dashboard.urls")),
    path("api/", include("core.urls")),
    path("api/", include("store.urls")),
    path("api/auth/", include("accounts.urls")),
    path("api/orders/", include("orders.urls")),
]

# Uploaded images kept on this server's own disk (no Cloudinary) are served by Django, in development and live.
# Live, the catalogue's images are put back on every start (load_catalogue); set CLOUDINARY_URL to keep admin uploads.
if settings.STORAGES["default"]["BACKEND"].endswith("FileSystemStorage"):
    urlpatterns.append(
        re_path(rf"^{settings.MEDIA_URL.strip('/')}/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})
    )
