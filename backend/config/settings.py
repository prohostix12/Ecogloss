"""Django settings for the EcoGloss store API."""
import mimetypes
import os
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# Private keys can live in backend/.env, one NAME=value per line (see .env.example). Real environment variables win.
if (BASE_DIR / ".env").exists():
    for _line in (BASE_DIR / ".env").read_text(encoding="utf-8-sig").splitlines():
        _name, _eq, _value = _line.partition("=")
        if _eq and _name.strip() and not _name.lstrip().startswith("#"):
            os.environ.setdefault(_name.strip(), _value.strip().strip("\"'"))

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-only-insecure-key-change-me")
DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
# Render gives every service its own address and passes it in; allow it without listing it by hand.
if os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(os.environ["RENDER_EXTERNAL_HOSTNAME"])
# Sites allowed to post forms to Django itself (the /admin login), e.g. https://your-api.onrender.com
CSRF_TRUSTED_ORIGINS = [o for o in os.environ.get("CSRF_TRUSTED_ORIGINS", "").split(",") if o]
if os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
    CSRF_TRUSTED_ORIGINS.append(f"https://{os.environ['RENDER_EXTERNAL_HOSTNAME']}")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "django_filters",
    "store",
    "accounts",
    "orders",
    "core",
    "dashboard",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",  # serves the admin's CSS/JS in production
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

# A hosted database (Postgres) when DATABASE_URL is set, as on Render; the local SQLite file otherwise.
if os.environ.get("DATABASE_URL"):
    import dj_database_url

    DATABASES = {"default": dj_database_url.parse(os.environ["DATABASE_URL"], conn_max_age=600)}
else:
    DATABASES = {
        "default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# Windows does not know this type, and product cut-outs use it
mimetypes.add_type("image/webp", ".webp")
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Uploaded images. Hosted servers lose files written to their own disk when they restart, so when CLOUDINARY_URL is
# set (Cloudinary dashboard > API keys) uploads are kept at Cloudinary instead. Locally they stay in backend/media.
STORAGES = {
    "default": {
        "BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage"
        if os.environ.get("CLOUDINARY_URL")
        else "django.core.files.storage.FileSystemStorage"
    },
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
        if DEBUG
        else "whitenoise.storage.CompressedManifestStaticFilesStorage"
    },
}

if not DEBUG:
    # Render ends HTTPS at its proxy and tells Django the request was secure with this header.
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.AllowAny",),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 24,
    "DEFAULT_THROTTLE_CLASSES": ("rest_framework.throttling.AnonRateThrottle",),
    # "anon": every request from someone not signed in. One page of the store makes about a dozen (twice that while
    # developing), and visitors on one network can share an address, so it only stops floods. The forms that send
    # email or SMS, or look up an address, have tighter limits of their own.
    "DEFAULT_THROTTLE_RATES": {"anon": os.environ.get("ANON_RATE", "120/minute"), "contact": "10/hour", "review": "30/hour", "sms": "20/hour", "sms_check": "30/hour", "locate": "120/hour"},
    # Proxies in front of the site. 0 ignores the X-Forwarded-For header, which visitors can fake to dodge limits.
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "0")),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}

# Origins allowed to call the API (the React dev server by default).
# Spaces and a trailing slash are trimmed, and a blank value is ignored, since either would stop Django starting.
CORS_ALLOWED_ORIGINS = [
    o.strip().rstrip("/")
    for o in os.environ.get("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

# Text messages for verifying mobile numbers (see accounts/sms.py). Off until an SMS provider is set up: sign-up then
# still checks that the number looks like a real Indian mobile and isn't used by another account, but sends no code.
PHONE_VERIFICATION = os.environ.get("PHONE_VERIFICATION", "0") == "1"
SMS_PROVIDER = os.environ.get("SMS_PROVIDER", "console")
SMS_DAILY_LIMIT = int(os.environ.get("SMS_DAILY_LIMIT", "300"))  # stops a flood of sign-ups running up the bill
TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "")
TWILIO_FROM = os.environ.get("TWILIO_FROM", "")

# Online payments (see orders/payments.py). Keys from the Razorpay dashboard; rzp_test_ keys take no real money.
RAZORPAY_KEY_ID = os.environ.get("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.environ.get("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "")

# "Use my current location" at checkout (see orders/locate.py). Without a Google key it uses OpenStreetMap, whose rules
# ask each site to name itself here, e.g. "YourShop/1.0 (you@example.com)".
GOOGLE_MAPS_KEY = os.environ.get("GOOGLE_MAPS_KEY", "")
GEOCODER_USER_AGENT = os.environ.get("GEOCODER_USER_AGENT", "store-checkout/1.0")
