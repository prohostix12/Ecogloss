"""Sending text messages. Choose the sender with the SMS_PROVIDER environment variable.

  console  prints the message in the backend window. For development only.
  twilio   needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM (a number, or a messaging service id "MG...").

To add another provider, write a function that takes (phone, text) and add it to PROVIDERS.
"""
import base64
import logging
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings

log = logging.getLogger(__name__)


class SmsError(Exception):
    pass


def _console(phone, text):
    if not settings.DEBUG:
        raise SmsError("The console SMS sender is for development only. Set SMS_PROVIDER.")
    print(f"\n{'=' * 58}\n  SMS to {phone}\n  {text}\n{'=' * 58}\n", flush=True)


def _twilio(phone, text):
    sid, token, sender = settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN, settings.TWILIO_FROM
    if not (sid and token and sender):
        raise SmsError("Twilio is not configured.")
    data = {"To": phone, "Body": text, ("MessagingServiceSid" if sender.startswith("MG") else "From"): sender}
    req = urllib.request.Request(
        f"https://api.twilio.com/2010-04-01/Accounts/{urllib.parse.quote(sid)}/Messages.json",
        data=urllib.parse.urlencode(data).encode(),
        headers={"Authorization": "Basic " + base64.b64encode(f"{sid}:{token}".encode()).decode()},
    )
    try:
        urllib.request.urlopen(req, timeout=10).close()
    except (urllib.error.URLError, TimeoutError) as e:
        raise SmsError(f"Twilio refused or could not be reached: {e}") from e


PROVIDERS = {"console": _console, "twilio": _twilio}


def send_sms(phone, text):
    try:
        PROVIDERS[settings.SMS_PROVIDER](phone, text)
    except KeyError:
        raise SmsError(f"Unknown SMS_PROVIDER '{settings.SMS_PROVIDER}'.") from None
