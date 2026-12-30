from django.conf import settings
from django.contrib.auth import authenticate
from django.db import IntegrityError, transaction
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .phones import check_code, send_code
from .serializers import LoginSerializer, PasswordChangeSerializer, RegisterSerializer, UserSerializer


def auth_payload(user):
    refresh = RefreshToken.for_user(user)
    return {
        "user": UserSerializer(user).data,
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


class RegisterCodeView(APIView):
    """Step 1 of signing up: check the details, then text a code to the phone. Nothing is saved yet."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "sms"

    def post(self, request):
        if not settings.PHONE_VERIFICATION:
            raise ValidationError({"detail": "Mobile numbers aren't verified by SMS at the moment. Create the account directly."})
        ser = RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        phone = ser.validated_data["phone"]
        return Response({"phone": phone, "resend_after": send_code(phone)})


class RegisterView(APIView):
    """Step 2: the same details plus the code. The account only exists once the code is right.
    While PHONE_VERIFICATION is off this is the only step, and no code is needed."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "sms_check"

    def post(self, request):
        ser = RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if settings.PHONE_VERIFICATION:
            check_code(ser.validated_data["phone"], str(request.data.get("code", "")).strip())
        try:
            with transaction.atomic():
                user = ser.save()
        except IntegrityError:  # someone took the email or number a moment ago
            raise ValidationError({"detail": "This email or mobile number already has an account."}) from None
        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = authenticate(
            username=ser.validated_data["email"].lower(), password=ser.validated_data["password"]
        )
        if not user:
            return Response({"detail": "Incorrect email or password."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(auth_payload(user))


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class PasswordChangeView(APIView):
    """A signed-in customer changes their password: {"current_password", "new_password"}."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ser = PasswordChangeSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        request.user.set_password(ser.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)
