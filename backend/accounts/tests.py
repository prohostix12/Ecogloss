import re
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import PhoneCode, Profile
from .phones import clean_phone

User = get_user_model()
FORM = {"first_name": "Asha", "last_name": "Rao", "email": "asha@example.com", "phone": "98123 45670", "password": "Shine-2026!"}
REAL = "+919812345670"


@override_settings(PHONE_VERIFICATION=True)
class SignUpTests(TestCase):
    def setUp(self):
        cache.clear()  # request limits
        self.sent = []
        p = patch("accounts.phones.send_sms", lambda phone, text: self.sent.append((phone, re.match(r"\d{6}", text).group())))
        p.start()
        self.addCleanup(p.stop)

    def post(self, path, **extra):
        return self.client.post(f"/api/auth/{path}", {**FORM, **extra}, content_type="application/json")

    def age(self, **kw):
        PhoneCode.objects.update(created_at=timezone.now() - timedelta(**kw))

    def wrong(self, code):
        return "000000" if code != "000000" else "111111"

    def test_numbers(self):
        for ok in ("9812345670", "+91 98123 45670", "09812345670", "91-98123-45670"):
            self.assertEqual(clean_phone(ok), REAL)
        for bad in ("", "12345", "5812345670", "1234567890", "9999999999", "9876543210", "98123456701", "+1 415 555 0100", "98123abcde", "٩٨١٢٣٤٥٦٧٠"):
            with self.assertRaises(ValidationError, msg=bad):
                clean_phone(bad)

    def test_account_needs_the_code(self):
        self.assertEqual(self.post("register/").status_code, 400)
        self.assertEqual(self.post("register/code/").status_code, 200)
        self.assertFalse(User.objects.exists())
        phone, code = self.sent[0]
        self.assertEqual(phone, REAL)
        self.assertNotIn(code, PhoneCode.objects.get().code_hash)
        self.assertEqual(self.post("register/", code=self.wrong(code)).status_code, 400)
        r = self.post("register/", code=code)
        self.assertEqual((r.status_code, r.json()["user"]["phone"]), (201, REAL))
        self.assertEqual(self.client.post("/api/auth/login/", {"email": FORM["email"], "password": FORM["password"]}).status_code, 200)

    def test_code_is_tied_to_its_phone_and_single_use(self):
        self.post("register/code/")
        code = self.sent[0][1]
        self.assertEqual(self.post("register/", code=code, phone="9812345671").status_code, 400)
        self.assertEqual(self.post("register/", code=code).status_code, 201)
        self.assertEqual(self.post("register/", code=code, email="b@example.com").status_code, 400)
        User.objects.all().delete()
        self.assertEqual(self.post("register/", code=code).status_code, 400)

    def test_five_guesses_then_dead(self):
        self.post("register/code/")
        code = self.sent[0][1]
        for _ in range(5):
            self.assertEqual(self.post("register/", code=self.wrong(code)).status_code, 400)
        self.assertEqual(self.post("register/", code=code).status_code, 400)

    def test_expiry(self):
        self.post("register/code/")
        PhoneCode.objects.update(expires_at=timezone.now())
        self.assertEqual(self.post("register/", code=self.sent[0][1]).status_code, 400)

    def test_resend_limits(self):
        self.post("register/code/")
        self.assertEqual(self.post("register/code/").status_code, 429)
        for _ in range(3):
            self.age(minutes=2)
            self.assertEqual(self.post("register/code/").status_code, 200)
        self.age(minutes=2)
        self.assertEqual(self.post("register/code/").status_code, 429)
        self.assertEqual(self.post("register/", code=self.sent[0][1]).status_code, 400 if self.sent[0][1] != self.sent[-1][1] else 201)

    def test_one_account_per_phone(self):
        Profile.objects.create(user=User.objects.create_user("x"), phone=REAL)
        self.assertEqual(self.post("register/code/").status_code, 400)
        self.assertEqual(self.sent, [])

    def test_faked_ip_header_does_not_dodge_the_limit(self):
        codes = [self.client.post("/api/auth/register/code/", {**FORM, "phone": f"98123456{i:02d}"}, content_type="application/json", HTTP_X_FORWARDED_FOR=f"10.0.0.{i}").status_code for i in range(22)]
        self.assertEqual(codes.count(429), 2)

    @override_settings(SMS_DAILY_LIMIT=1)
    def test_daily_cap(self):
        self.post("register/code/")
        self.assertEqual(self.post("register/code/", phone="9812345671").status_code, 503)

    def test_older_accounts_without_a_phone_still_work(self):
        u = User.objects.create_user("old@example.com", "old@example.com", "Shine-2026!")
        r = self.client.post("/api/auth/login/", {"email": u.email, "password": "Shine-2026!"})
        self.assertEqual((r.status_code, r.json()["user"]["phone"]), (200, None))


@override_settings(PHONE_VERIFICATION=True)
class ProductionSmsTests(TestCase):
    @override_settings(DEBUG=False, SMS_PROVIDER="console")
    def test_codes_are_never_printed_in_production(self):
        cache.clear()
        r = self.client.post("/api/auth/register/code/", FORM, content_type="application/json")
        self.assertEqual((r.status_code, PhoneCode.objects.count()), (503, 0))


@override_settings(PHONE_VERIFICATION=False)
class NoCodeSignUpTests(TestCase):
    """With SMS codes switched off, sign-up is one step, but the number is still checked."""

    def setUp(self):
        cache.clear()
        p = patch("accounts.phones.send_sms", lambda phone, text: self.fail("no SMS should be sent"))
        p.start()
        self.addCleanup(p.stop)

    def post(self, path, **extra):
        return self.client.post(f"/api/auth/{path}", {**FORM, **extra}, content_type="application/json")

    def test_account_without_a_code(self):
        r = self.post("register/")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(Profile.objects.get(user__email="asha@example.com").phone, REAL)
        self.assertFalse(self.client.get("/api/settings/").json()["phone_verification"])

    def test_numbers_are_still_checked(self):
        self.assertEqual(self.post("register/", phone="12345").status_code, 400)
        self.assertEqual(self.post("register/").status_code, 201)
        r = self.post("register/", email="other@example.com")  # the same mobile again
        self.assertEqual(r.status_code, 400)
        self.assertEqual(User.objects.count(), 1)

    def test_no_code_is_sent(self):
        self.assertEqual(self.post("register/code/").status_code, 400)
        self.assertFalse(PhoneCode.objects.exists())


class AccountDetailsTests(TestCase):
    """What a signed-in customer can change on their account page."""

    def setUp(self):
        from rest_framework.test import APIClient

        cache.clear()
        self.user = User.objects.create_user("anu@example.com", "anu@example.com", "Old-pass-2026!", first_name="Anu")
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_change_name_but_not_email(self):
        r = self.client.patch("/api/auth/me/", {"first_name": "Anupama", "last_name": "C", "email": "x@example.com"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual((self.user.first_name, self.user.last_name, self.user.email), ("Anupama", "C", "anu@example.com"))

    def test_change_password(self):
        r = self.client.post("/api/auth/password/", {"current_password": "wrong", "new_password": "New-pass-2026!"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("current_password", r.json())
        r = self.client.post("/api/auth/password/", {"current_password": "Old-pass-2026!", "new_password": "short"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client.post("/api/auth/password/", {"current_password": "Old-pass-2026!", "new_password": "New-pass-2026!"}, format="json")
        self.assertEqual(r.status_code, 204)
        login = self.client.post("/api/auth/login/", {"email": "anu@example.com", "password": "New-pass-2026!"}, format="json")
        self.assertEqual(login.status_code, 200)

    def test_signed_out_cannot_change_password(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/auth/password/", {}, format="json").status_code, 401)

    def test_weak_new_password_is_explained(self):
        for weak in ("password123", "12345678901", "anu@example.com"):
            r = self.client.post("/api/auth/password/", {"current_password": "Old-pass-2026!", "new_password": weak}, format="json")
            self.assertEqual(r.status_code, 400)
            self.assertTrue(r.json()["new_password"], weak)  # the reason, under the field it's about
