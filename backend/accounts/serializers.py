from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Profile
from .phones import clean_phone

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(source="profile.phone", read_only=True, default=None)

    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name", "phone", "is_staff")
        read_only_fields = ("id", "email", "is_staff")


class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    phone = serializers.CharField(write_only=True, max_length=20)

    class Meta:
        model = User
        fields = ("email", "phone", "password", "first_name", "last_name")

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone(self, value):
        phone = clean_phone(value)
        if Profile.objects.filter(phone=phone).exists():
            raise serializers.ValidationError("This mobile number already has an account. Please sign in.")
        return phone

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated):
        user = User.objects.create_user(
            username=validated["email"], email=validated["email"],
            password=validated["password"],
            first_name=validated.get("first_name", ""), last_name=validated.get("last_name", ""),
        )
        Profile.objects.create(user=user, phone=validated["phone"])
        return user


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password isn't right.")
        return value

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)  # too common, too short, like their email…
        return value


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
