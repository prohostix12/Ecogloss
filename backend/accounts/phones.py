"""Mobile numbers: checking the format, and proving that the person really holds the phone."""
import hashlib
import hmac
import logging
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import APIException, Throttled, ValidationError

from .models import PhoneCode
from .sms import SmsError, send_sms

log = logging.getLogger(__name__)

CODE_LIFE = timedelta(minutes=5)
RESEND_AFTER = 45  # seconds
MAX_TRIES = 5  # wrong guesses allowed per code
MAX_PER_HOUR = 4  # codes per phone
MAX_PER_DAY = 8

INVALID = "Enter a valid 10-digit Indian mobile number."


class SmsUnavailable(APIException):
    status_code = 503
    default_detail = "We couldn't send the code right now. Please try again in a few minutes."


def clean_phone(value):
    """Any common way of writing an Indian mobile number -> +91XXXXXXXXXX, or a validation error."""
    if not re.fullmatch(r"[0-9+\s().-]{10,20}", value.strip()):
        raise ValidationError(INVALID)
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    # Indian mobiles have 10 digits and start 6-9. Made-up ones such as 9999999999 are turned away
    # before spending an SMS; anything else fake fails because the code never arrives.
    if not re.fullmatch(r"[6-9]\d{9}", digits) or len(set(digits[1:])) == 1 or digits in ("9876543210", "6789012345"):
        raise ValidationError(INVALID)
    return f"+91{digits}"


def _hash(phone, code):
    return hmac.new(settings.SECRET_KEY.encode(), f"phone-code:{phone}:{code}".encode(), hashlib.sha256).hexdigest()


def send_code(phone):
    """Send a fresh code; older ones stop working. Returns the seconds until another can be requested."""
    now = timezone.now()
    recent = PhoneCode.objects.filter(phone=phone)
    last = recent.first()
    if last and (wait := RESEND_AFTER - (now - last.created_at).total_seconds()) > 0:
        raise Throttled(wait=wait, detail="A code was just sent.")
    if (recent.filter(created_at__gt=now - timedelta(hours=1)).count() >= MAX_PER_HOUR
            or recent.filter(created_at__gt=now - timedelta(days=1)).count() >= MAX_PER_DAY):
        raise Throttled(detail="Too many codes were requested for this number. Please try again later.")
    if PhoneCode.objects.filter(created_at__gt=now - timedelta(days=1)).count() >= settings.SMS_DAILY_LIMIT:
        log.error("SMS_DAILY_LIMIT reached; no more codes are being sent today.")
        raise SmsUnavailable()

    code = f"{secrets.randbelow(10**6):06d}"
    row = PhoneCode.objects.create(phone=phone, code_hash=_hash(phone, code), expires_at=now + CODE_LIFE)
    try:
        send_sms(phone, f"{code} is your EcoGloss verification code. It expires in 5 minutes. Don't share it with anyone.")
    except SmsError as e:
        row.delete()
        log.error("SMS not sent: %s", e)
        raise SmsUnavailable() from e
    recent.exclude(pk=row.pk).update(used=True)
    PhoneCode.objects.filter(created_at__lt=now - timedelta(days=2)).delete()
    return RESEND_AFTER


def check_code(phone, code):
    """Raise unless `code` is the live code for `phone`. A correct code is used up."""
    row = PhoneCode.objects.filter(phone=phone, used=False, expires_at__gt=timezone.now()).first()
    # Count the try before comparing, in one step, so parallel guesses can't get extra goes
    if not row or not PhoneCode.objects.filter(pk=row.pk, used=False, attempts__lt=MAX_TRIES).update(attempts=F("attempts") + 1):
        raise ValidationError({"code": "This code has expired. Please request a new one."})
    if not hmac.compare_digest(row.code_hash, _hash(phone, code)):
        raise ValidationError({"code": "That code isn't right. Please check it and try again."})
    if not PhoneCode.objects.filter(pk=row.pk, used=False).update(used=True):
        raise ValidationError({"code": "This code has expired. Please request a new one."})
